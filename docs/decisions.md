# Design decisions

Why the shop is built the way it is. Each entry covers the problem, what we chose, and what it costs.

---

## 1. The cart lives in the browser, and the order lives on the server

**Problem.** Every piece is one of one. If adding to the bag reserved the item, people
browsing would lock pieces they never buy.

**Decision.** The bag is kept in `localStorage` (`frontend/src/cart/`), so anyone can fill it
without an account. Stock is reserved only when the shopper places the order:
`OrderService.create_order` creates a `PENDING` order and lowers stock in the same transaction.

**Trade-off.** Two people can have the same piece in their bags. The first one to place the
order gets it; the second gets "Not enough stock" at checkout. For one-of-one items that is
the honest outcome.

---

## 2. Row locks stop two buyers from getting the same piece

**Problem.** Two checkouts at the same moment can both read `stock = 1` and both sell it.

**Decision.** `create_order` runs `SELECT ... FOR UPDATE` on the products (`select_for_update()`)
before it checks stock. The second transaction waits until the first commits, then sees
`stock = 0`. Products are always locked in ID order so two orders can't deadlock each other.
The `stock >= 0` CHECK constraint in the database is a last line of defence.
`orders/tests/test_concurrency.py` fires real parallel threads at one product to prove it.

**Trade-off.** Buyers of the same product wait for each other for a few milliseconds. That is
fine at this scale.

---

## 3. Unpaid orders expire after 30 minutes

**Problem.** A shopper who places an order and never pays would hold the piece forever.

**Decision.** Each order has `expires_at` (`ORDER_EXPIRATION_MINUTES = 30`). The `scheduler`
container runs `expire_orders` every minute, which cancels expired `PENDING` orders and puts
stock back. Before cancelling, it checks with Stripe that no payment is in flight, so we never
cancel an order the customer is paying for right now.

**Trade-off.** A piece can stay reserved up to about a minute past its expiry. The scheduler is
a shell loop, not Celery beat (see 8).

---

## 4. Stripe webhooks are verified and idempotent

**Problem.** Anyone can POST to the webhook URL, and Stripe may deliver the same event more
than once, or out of order.

**Decision.**
- `stripe.Webhook.construct_event` checks the `Stripe-Signature` header with our webhook
  secret. A forged request gets a 400.
- `_assert_session_matches` checks that the session's amount, currency, order ID and payment ID
  match our `Payment` row, so a real session for a different order can't mark this one paid.
- `handle_successful_checkout` locks the order and payment, then returns early if they are
  already `PAID`/`SUCCEEDED`. A duplicate event changes nothing and sends no second email.
- A partial unique constraint allows only one active or succeeded `Payment` per order.

**Trade-off.** More code than "on webhook, set paid". Payments are where bugs cost real money.

---

## 5. Creating a Stripe session is crash-safe

**Problem.** We call Stripe, then save the session ID. If the process dies between the two,
Stripe has a session we don't know about. A naive retry would create a second one, and the
customer could pay twice.

**Decision.** The payment moves through `NOT_STARTED → CREATING → READY`. We "claim" the
`CREATING` step under a row lock before calling Stripe, and send an idempotency key
(`checkout-payment-<payment id>`), so a retry within Stripe's 24-hour window returns the same
session. `reconcile_payments` finds payments stuck in `CREATING` and recovers the session from
Stripe.

**Trade-off.** One extra state and a management command. A stuck payment can be fixed by hand
with `reconcile_payments --minutes 1`.

---

## 6. Login and register are rate limited, and the limits are shared through Redis

**Problem.** Without limits, anyone can guess passwords or create accounts as fast as they like.
DRF throttles keep their counters in Django's cache. The default cache is per process, so with 3
gunicorn workers the limit was effectively 3× looser than configured.

**Decision.** `ScopedRateThrottle` on login (5/min), register (3/hour), checkout (10/min) and
password reset (5/hour). Django's cache now points at Redis, so all workers share one counter.
Nginx also limits `/admin/login/`.

**Trade-off.** Throttling needs Redis to be up. Without `REDIS_URL` the app falls back to the
per-process cache instead of failing.

---

## 7. Emails are sent by a Celery worker, never inside the request

**Problem.** Sending email over SMTP takes 100 ms to several seconds and sometimes fails.
Done inside the request, it slows the response. Inside the Stripe webhook, it could make Stripe
time out and resend the event. On the reset endpoint, the slower response would also reveal
which emails have accounts.

**Decision.** The web process only puts a small message (a task name and an ID) into Redis.
A separate `worker` container picks it up and sends the email, retrying network errors with
backoff. Tasks are queued with `transaction.on_commit`, so the worker never reads data that
hasn't been committed yet. `acks_late` means a task is removed from the queue only after it
finishes, so a worker crash re-runs it instead of losing it.

**Trade-off.** Two more containers (Redis and the worker). Because of `acks_late`, a crash at the
wrong moment can send an email twice. A duplicate email is better than a missing one.

---

## 8. The scheduler stays a shell loop for now

**Problem.** `expire_orders` and `reconcile_payments` need to run every minute.

**Decision.** A `scheduler` container runs both commands in a `while true; sleep 60` loop. It is
simple, and both commands are safe to run twice.

**Next step.** Now that Celery exists, Celery beat could run them as periodic tasks with
per-task schedules and retries. Not done yet, because the loop works.

---

## 9. Password reset uses Django's signed tokens

**Problem.** Users forget passwords. A reset link must not be guessable, must expire, and must
stop working once it is used.

**Decision.** `default_token_generator` builds an HMAC (signed with `SECRET_KEY`) over the
user's ID, password hash, last login and a timestamp. Nothing is stored in the database. The
token is invalid after 1 hour (`PASSWORD_RESET_TIMEOUT`) or as soon as the password changes,
which makes it single-use. The request endpoint answers 204 whether or not the email exists.
Setting the new password also revokes all existing JWTs (`CHECK_REVOKE_TOKEN`).

**Trade-off.** We can't list or revoke individual reset links. Changing the password is the only
way to kill one, which is what you'd want anyway.

---

## 10. JWTs are kept in sessionStorage

**Problem.** The React app needs to keep the user signed in between requests.

**Decision.** Access token (30 min) and refresh token (1 day) are kept in `sessionStorage`, so
they are cleared when the tab closes. The client refreshes once on a 401 and shares a single
refresh between concurrent requests. A strict Content Security Policy in Nginx (`script-src
'self'`) limits the XSS risk that comes with tokens readable by JavaScript.

**Trade-off.** HttpOnly cookies would hide the tokens from JavaScript completely, but they need
CSRF handling. That is a possible future change.

---

## 11. Admin rights come from a role on the profile, and hidden things return 404

**Problem.** Shoppers and the shop owner use the same API. Shoppers must only see their own
orders and only active products.

**Decision.** `UserProfile.role` is `CUSTOMER` or `ADMIN` (`accounts/permissions.py`).
`IsAdminOrReadOnly` lets anyone read the catalog but only admins change it. Querysets are
filtered per user: non-admins get only active products and categories, and only their own
orders. Asking for someone else's order returns **404, not 403**, so the API doesn't even
confirm that order exists.

**Trade-off.** Each admin check costs one database query. That is fine at this traffic.
Django's built-in `is_staff` flag would avoid it, but it also gives access to `/admin/`.

---

## 12. Order writes retry when Postgres aborts a clashing transaction

**Problem.** When two transactions clash, Postgres can abort one of them with a
serialization failure (SQLSTATE `40001`). The right response is to run it again, not to show
the user an error.

**Decision.** `orders/utils/retry_on_serialization_failure` wraps order creation and
cancellation. On `40001` it retries up to 3 times with a short, growing pause (0.1 s, 0.2 s).
Any other database error is raised immediately.

**Trade-off.** The whole operation must be safe to run again. It is, because it runs in one
transaction that Postgres rolled back completely.

---

## 13. The API is versioned and documents itself

**Decision.** Every endpoint lives under `/api/v1/`. drf-spectacular generates an OpenAPI
schema from the code, served at `/api/schema/` with Swagger UI at `/api/docs/`. A breaking
change can go to `/api/v2/` without breaking clients that use v1.

**Trade-off.** Views with custom responses need `@extend_schema` hints to document correctly.

---

## 14. Catalog lists are paginated with a hard limit

**Decision.** Products come 10 per page (`products/pagination.py`). Clients can ask for more
with `?page_size=` but never more than 100, so nobody can request the whole table in one call.
When the category field became required, migration `0004` put existing products into an
"Uncategorized" category. The storefront hides that category from shoppers.

---

## 15. Uploaded images can't run code

**Problem.** Product images are files uploaded by admins. A file that is really HTML or SVG,
served from our own domain, could run JavaScript as if it were part of the shop.

**Decision.** Nginx serves `/media/` straight from a shared volume, never through Django, with
`Content-Security-Policy: sandbox` and `X-Content-Type-Options: nosniff`. The browser treats
those files as untrusted, even if one is a disguised page.

---

## 16. Releases are images tagged by commit, deployed automatically with rollback

**Problem.** Deploying by hand is slow and error-prone, and a bad release needs a fast undo.

**Decision.**
- CI (`.github/workflows/tests.yml`) runs the tests, then builds the backend and storefront
  images and pushes them to GitHub's registry (GHCR) tagged with the **commit SHA**. Images
  are published only from `main`, and only after the tests pass.
- On the server, a systemd timer runs `deploy/auto-deploy.sh` every 5 minutes. When `main` has
  a new commit whose images exist, `deploy/deploy.sh` pulls them, restarts the containers, and
  polls `/api/health/ready/` for up to 2.5 minutes.
- If the app doesn't become ready, the script starts the previous SHA again (rollback) and
  remembers the failed SHA so it doesn't retry it in a loop.

**Why SHA tags, not `latest`:** a SHA always means exactly the same image, so a rollback brings
back exactly what ran before.

**Trade-off.** A release can take up to 5 minutes to go live. The health check only proves
Django can reach Postgres. It doesn't check the worker.

---

## 17. A readiness endpoint that checks the database

**Decision.** `GET /api/health/ready/` (`config/health.py`) runs `SELECT 1` and returns 200, or
503 if the database is unreachable. It is never cached. The deploy script and monitoring both
use it, so "up" means "can actually serve requests", not just "the process is running".

---

## 18. Monitoring probes the site from inside and outside

**Decision.** `compose.monitoring.yaml` runs Prometheus, the Blackbox exporter, Alertmanager and
Grafana. Every 15 seconds, Blackbox calls the readiness endpoint twice:
1. **internally**, through the Nginx container, which tells us whether the app works, and
2. **publicly**, over `https://13.53.138.122`, which tells us whether real users can reach it.

If the internal check passes and the public one fails, the problem is TLS, the firewall or the
host Nginx, not Django. After 1 minute of failure an alert fires and goes to Alertmanager,
which posts it to a small webhook receiver (`deploy/monitoring/webhook_receiver.py`) that logs
it. That receiver is a placeholder for Slack or email.

**Trade-off.** It only watches whether the site is up, not request rates or errors. A Django
metrics exporter would be the next step.

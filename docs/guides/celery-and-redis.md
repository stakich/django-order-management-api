# Celery and Redis, explained with this shop's code

## 1. The problem they solve

A web request should answer in milliseconds. Some work is slow or unreliable:

- sending an email (talks to an SMTP server over the network, can take seconds, can fail)
- resizing images, generating PDFs, calling a slow third-party API
- anything that should run on a timer ("every minute, expire old orders")

If the web process does this work itself, the user waits, gunicorn workers stay busy, and if
the email server is down the request fails even though the order was fine.

The fix is a **task queue**: the web process writes a short note ("send the confirmation for
order 42") and answers right away. Another process reads the note and does the work.

```
 Browser ──HTTP──▶  web (Django/gunicorn)
                       │ send_order_confirmation_email.delay(42)
                       ▼
                 ┌───────────┐
                 │   Redis   │   the queue ("broker"): a list of messages
                 └───────────┘
                       │ worker pops the message
                       ▼
                 worker (Celery) ──SMTP──▶ email server
```

## 2. The vocabulary interviewers use

| Word | Meaning here |
|---|---|
| **Task** | A Python function marked `@shared_task`. It can run in another process. |
| **Producer** | Whoever queues a task. Here: the Django web process. |
| **Broker** | Where queued messages wait. Here: Redis database 0. (RabbitMQ is the other common one.) |
| **Worker** | A long-running process (`celery worker`) that takes messages and runs the tasks. |
| **Result backend** | Optional storage for return values. Not used here, because nobody waits for an email's return value. |
| **Beat** | Celery's scheduler for periodic tasks ("every 60 s"). Not used yet, see `docs/decisions.md` #8. |
| **Ack (acknowledge)** | The worker telling the broker "done, delete the message". |
| **Idempotent** | Running it twice has the same effect as running it once. Tasks should aim for this, because queues can deliver twice. |

## 3. What Redis is

Redis is an in-memory key-value database: very fast, data kept in RAM, optionally saved to
disk. Values can be strings, lists, hashes, sets and more. Two common uses, and this project
uses both:

1. **Message broker.** Celery stores each queue as a Redis *list*. Queuing a task is basically
   `LPUSH celery <message>`, and the worker does a blocking pop on that list.
2. **Cache.** Django stores short-lived values in it. Here those are the rate-limit counters
   (`throttle_login_<ip>`), each with an expiry time.

Redis has 16 numbered databases (0–15) in one server. We use **db 0 for the queue** and
**db 1 for the cache**. They must be separate because `cache.clear()` runs `FLUSHDB`, which
would also wipe queued tasks if they shared a database.

You can look inside it yourself:

```bash
docker compose exec redis redis-cli           # opens the Redis shell
127.0.0.1:6379> SELECT 1                       # switch to the cache database
127.0.0.1:6379[1]> KEYS *throttle*             # see the rate-limit counters
127.0.0.1:6379[1]> TTL ":1:throttle_login_172.18.0.1"   # seconds until it expires
127.0.0.1:6379[1]> SELECT 0
127.0.0.1:6379> LLEN celery                    # how many tasks are waiting (0 if the worker keeps up)
```

## 4. The code, line by line

### 4.1 `config/celery.py`: creating the Celery app

```python
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
```
The worker is started with `celery -A config worker`, not `manage.py`, so nothing has told
Django where its settings are yet. This line does what `manage.py` normally does.
`setdefault` keeps the value if one is already set.

```python
app = Celery("config")
```
Creates the Celery application. `"config"` is just a name, used as a prefix in task names
and logs.

```python
app.config_from_object("django.conf:settings", namespace="CELERY")
```
Reads Celery's settings from Django's `settings.py`. With `namespace="CELERY"`, only settings
whose names start with `CELERY_` are used, and the prefix is removed: `CELERY_BROKER_URL`
becomes Celery's `broker_url`. All configuration stays in one file.

```python
app.autodiscover_tasks()
```
Looks in every app in `INSTALLED_APPS` for a `tasks.py` module and imports it. That is how
the worker finds `accounts/tasks.py` and `orders/tasks.py`. You can see the result in the
worker's startup log:

```
[tasks]
  . accounts.tasks.send_password_reset_email
  . orders.tasks.send_order_confirmation_email
```

### 4.2 `config/__init__.py`: loading the app with Django

```python
from .celery import app as celery_app

__all__ = ("celery_app",)
```
When Django starts (gunicorn, `manage.py`), it imports the `config` package, and this runs.
That matters because `@shared_task` creates tasks that are not tied to any particular app;
they attach to whichever Celery app is loaded. Without this import, `.delay()` in the web
process would use Celery's default settings and look for RabbitMQ on localhost.

### 4.3 `config/settings.py`: the settings

```python
TESTING = sys.argv[1:2] == ["test"]
```
True when the command is `manage.py test` (also `coverage run manage.py test`). Used below to
keep tests independent of Redis.

```python
REDIS_URL = os.getenv("REDIS_URL", "")  # e.g. redis://redis:6379
```
In Docker Compose, `REDIS_URL: redis://redis:6379` is set for `web` and `worker`. `redis` is
the service name, and Docker's internal DNS resolves it to the Redis container.

```python
if REDIS_URL and not TESTING:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": f"{REDIS_URL}/1",
        },
    }
```
Django has a built-in Redis cache backend (it needs the `redis` package). `/1` selects Redis
database 1. Without this block Django uses `LocMemCache`, which lives inside each gunicorn
process. With 3 workers, the "5 logins per minute" limit really allowed 15. A shared cache
fixes that.

```python
CELERY_BROKER_URL = f"{REDIS_URL}/0" if REDIS_URL else "memory://"
```
Where tasks get queued: Redis database 0. `memory://` is a placeholder for runs without Redis;
it is never used in practice because of the next line.

```python
CELERY_TASK_ALWAYS_EAGER = TESTING or not REDIS_URL
```
**Eager mode**: `.delay()` runs the task immediately, in the same process, instead of queuing
it. Tests and CI don't need a running Redis or worker, and `mail.outbox` captures the emails.
Don't use eager mode in production; it defeats the purpose.

```python
CELERY_TASK_EAGER_PROPAGATES = True
```
In eager mode, re-raise exceptions from the task so a broken task fails the test loudly
instead of quietly.

```python
CELERY_TASK_ACKS_LATE = True
```
By default a worker acks a message *as soon as it takes it*. If the worker then crashes
(out of memory, container restarted during a deploy), the task is lost. With `acks_late` it
acks *after* the task finishes; if it dies halfway, Redis gives the message to a worker again.
The cost: a task can run twice, which is why tasks should be idempotent. Interviewers ask
about this exact trade-off: "at-least-once" versus "at-most-once" delivery.

```python
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
```
Each worker process reserves only one message at a time instead of the default 4. With
`acks_late`, reserved messages that haven't run yet would otherwise wait behind a slow task.

### 4.4 `orders/tasks.py`: a task

```python
@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=5)
def send_order_confirmation_email(order_id):
```
- `@shared_task` makes the function a Celery task. You can still call it normally
  (`send_order_confirmation_email(42)` runs it right here), or queue it with
  `send_order_confirmation_email.delay(42)`.
- `autoretry_for=(OSError,)`: if the task raises an `OSError`, retry automatically. SMTP
  errors (`smtplib.SMTPException`), refused connections and timeouts are all subclasses of
  `OSError`. A bug like `KeyError` is *not* retried, because retrying a bug won't fix it.
- `retry_backoff=True`: wait 1 s, 2 s, 4 s, 8 s… between tries (exponential backoff), so a
  struggling mail server isn't hammered.
- `max_retries=5`: then give up and log the failure.

**Rule: pass IDs, not objects.** The argument is `order_id` (an int), not an `Order`. The
message is stored in Redis as JSON. A model instance can't be turned into JSON, and even if it
could, it would be stale by the time the worker runs. The task loads fresh data:

```python
    order = (
        Order.objects.select_related("user")
        .prefetch_related("items__product")
        .get(pk=order_id)
    )
```
`select_related("user")` fetches the user in the same SQL query using a JOIN.
`prefetch_related("items__product")` fetches all items and their products in two more
queries, instead of one query per item (the "N+1 queries" problem, another interview classic).

The rest builds a plain-text message and calls `send_mail`. `from_email=None` means "use
`DEFAULT_FROM_EMAIL`". Which mail backend is used comes from settings: SMTP when
`DJANGO_SMTP_HOST` is set, otherwise the console backend, which prints the email to the
worker's log.

### 4.5 `accounts/tasks.py`: the reset email task

Same pattern, with one detail worth pointing out:

```python
    user = get_user_model().objects.filter(pk=user_id, is_active=True).first()
    if user is None:
        return
```
The user may have been deleted or deactivated between queuing and running. `.first()`
returns `None` instead of raising, and the task quietly does nothing. Tasks must expect that
the world changed while they waited in the queue.

```python
    token = default_token_generator.make_token(user)
```
The secret token is made *inside the worker*, not in the view. The queue message is just
`{"args": [3]}`, so the token is never stored in Redis.

### 4.6 Queuing the task: `transaction.on_commit`

In `payments/services.py`, inside the `with transaction.atomic():` block that marks the
order paid:

```python
            transaction.on_commit(
                lambda: send_order_confirmation_email.delay(order.id), robust=True
            )
```
This is the most important line in the whole integration. **Why not call `.delay()`
directly?** Because we are still inside a database transaction. The worker is another process
with its own database connection. It can pick up the message within a millisecond, *before*
our transaction commits, and then:

- it doesn't see the order as `PAID` yet, or
- the transaction rolls back after an error, and we've emailed a confirmation for a payment
  that never happened.

`on_commit` holds the callback until the transaction has really committed, and drops it if it
rolls back. `lambda:` is needed because `on_commit` takes a function to call later, not the
result of calling one now.

`robust=True`: if Redis is down, `.delay()` raises. Without `robust`, that error would turn a
successful webhook into a 500, and Stripe would keep retrying it. With `robust=True`, Django
logs the error and carries on.

The reset view uses the same call: `lambda user_id=user.pk: send_password_reset_email.delay(user_id)`.
The `user_id=user.pk` default argument captures the value *now*; a plain `lambda:` inside a
loop would see only the last `user`. That's a classic Python closure trap.

### 4.7 `compose.yaml`: running it

```yaml
  redis:
    image: redis:8-alpine
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    healthcheck:
      test: [ "CMD", "redis-cli", "ping" ]
```
- `--appendonly yes`: Redis writes each change to a log file on disk (AOF). Without it, queued
  tasks would vanish when Redis restarts.
- The volume keeps that file between container restarts.
- The healthcheck (`PING` → `PONG`) lets other services wait until Redis is really ready.
- No `ports:`, so Redis is only reachable from inside the Docker network, never from the
  internet. A Redis open to the internet is a well-known way servers get hacked.

```yaml
  worker:
    image: django-order-management-api:local
    command: celery -A config worker --loglevel=info --concurrency=2
```
- Same image as `web`: the worker needs all the Django code and models.
- `-A config`: load the app from `config/celery.py`.
- `--concurrency=2`: two child processes, so two tasks can run at once. The default is one per
  CPU core, which is more than a small server needs.

## 5. Watch it work

```bash
docker compose up -d --build
docker compose logs -f worker
```
In another terminal, request a reset for a user with an email address:

```bash
curl -X POST localhost:8000/api/v1/auth/password-reset/ \
  -H 'Content-Type: application/json' -d '{"email":"you@example.com"}'
```
This endpoint allows 5 requests per hour. If you get `Request was throttled`, reset the
counter with `docker compose exec redis redis-cli -n 1 FLUSHDB`. That clears only the cache
(db 1), so queued tasks in db 0 are safe.

The worker log shows `Task accounts.tasks.send_password_reset_email[...] received`, then the
email itself, then `succeeded in 0.02s`. Now stop the worker (`docker compose stop worker`)
and send the request again: the API still answers 204 at once, and `LLEN celery` in
`redis-cli` shows 1. Start the worker again and the waiting email is sent. Queuing the work
separately from doing it is the whole point of this setup.

## 6. Interview questions you can now answer

- **Why not send the email in the view?** Latency, failure isolation, retries, and (for
  password reset) not leaking which emails have accounts through response time.
- **Why `on_commit`?** The worker can run before the transaction commits and read stale or
  rolled-back data.
- **What happens if the worker crashes mid-task?** With `acks_late`, the message is delivered
  again (at-least-once). Without it, the task is lost (at-most-once).
- **What makes a task idempotent here?** The order email can be sent twice in a crash window;
  we accept that. For money-moving tasks you would record "done" in the database and check it
  first.
- **Why pass IDs instead of objects?** Messages must be JSON, and the data could change before
  the task runs.
- **Redis vs RabbitMQ?** Redis is simpler and doubles as a cache. RabbitMQ is a dedicated broker
  with stronger delivery guarantees and routing features.
- **What is the N+1 problem?** One query for the list plus one per row. Fixed with
  `select_related` / `prefetch_related`.

## 7. Next exercise: Celery beat

The `scheduler` container is a shell loop. Try replacing it:

1. Add a `celery -A config beat` service.
2. Write `orders/tasks.py: expire_orders_task` that runs the same code as the
   `expire_orders` command.
3. Add to settings:
   ```python
   CELERY_BEAT_SCHEDULE = {
       "expire-orders": {"task": "orders.tasks.expire_orders_task", "schedule": 60.0},
   }
   ```
Run exactly **one** beat process. Two would queue every scheduled task twice.

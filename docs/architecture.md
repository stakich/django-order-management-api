# Architecture

A one-of-one clothing shop: a React storefront, a Django REST API, Postgres, Stripe Checkout
for payments, and a Celery worker for background jobs. It runs as Docker containers on one
server. This page covers the running system: containers, background jobs and releases.
The API itself (endpoints, data model, invariants) is described in the
[README](../README.md#architecture). Why each piece is built the way it is is in
[`decisions.md`](decisions.md).

## The big picture

```mermaid
flowchart LR
    browser([Browser])
    stripe([Stripe])
    smtp([Email server])

    subgraph server [Server]
        host[Host Nginx<br/>HTTPS]
        subgraph docker [Docker Compose]
            nginx[nginx<br/>React build + /media]
            web[web<br/>Django + gunicorn]
            worker[worker<br/>Celery]
            scheduler[scheduler<br/>every 60 s]
            redis[(redis<br/>db0 queue, db1 cache)]
            pg[(postgres)]
        end
    end

    browser -- HTTPS --> host --> nginx
    nginx -- "/api, /admin" --> web
    web --> pg
    web -- queue task, rate limits --> redis
    redis --> worker
    worker --> pg
    worker --> smtp
    scheduler --> pg
    scheduler -- reconcile --> stripe
    web -- create checkout --> stripe
    stripe -- webhook --> host
    browser -- pays on --> stripe
```

| Container | What it does |
|---|---|
| **nginx** | Serves the built React app and uploaded images. Sends `/api/` and `/admin/` to Django. Adds the security headers. |
| **web** | Django REST API run by gunicorn with 3 processes. Runs database migrations on start. |
| **postgres** | All data: users, products, orders, payments. |
| **redis** | Database 0 is the Celery task queue. Database 1 is Django's cache, used for rate limits. |
| **worker** | Celery: sends order confirmation and password reset emails. |
| **scheduler** | Every minute: cancels expired unpaid orders and repairs stuck payments. |

Monitoring (Prometheus, Blackbox exporter, Alertmanager, Grafana) is a separate Compose file,
`compose.monitoring.yaml`.

## Code layout

| Path | Contents |
|---|---|
| `config/` | Settings, URLs, the Celery app, the health check |
| `accounts/` | Register, login (JWT), profile and role, change and reset password |
| `products/` | Products and categories, search, filters, pagination |
| `orders/` | Orders and stock reservation (`OrderService`), expiry, confirmation email task |
| `payments/` | Stripe Checkout, webhooks, recovering stuck payments (`PaymentService`) |
| `frontend/` | React + TypeScript + Tailwind storefront (Vite) |
| `deploy/` | Nginx configs, deploy and rollback scripts, systemd timer, monitoring config |

Each Django app keeps its business rules in a `services.py`. Views only translate HTTP to
service calls and service errors back to HTTP, so the rules can be tested without HTTP.

## What happens when someone buys a piece

```mermaid
sequenceDiagram
    actor U as Shopper
    participant F as React app
    participant A as Django API
    participant DB as Postgres
    participant S as Stripe
    participant Q as Redis + worker

    U->>F: Add to bag (kept in localStorage)
    U->>F: Checkout
    F->>A: POST /api/v1/orders/
    A->>DB: lock products, check stock, stock -= 1, order PENDING (expires in 30 min)
    F->>A: POST /api/v1/orders/{id}/checkout/
    A->>S: create Checkout Session (idempotency key)
    A-->>F: checkout_url
    F->>S: redirect, shopper pays
    S->>A: webhook checkout.session.completed (signed)
    A->>DB: verify, then order PAID and payment SUCCEEDED
    A->>Q: after commit, queue confirmation email
    Q-->>U: "Order #42 confirmed"
    S-->>F: redirect to /checkout/success
```

If the shopper never pays, the scheduler cancels the order after 30 minutes and the piece goes
back on sale.

## Release pipeline

```mermaid
flowchart LR
    pr[Pull request] --> ci[GitHub Actions<br/>lint, tests, build]
    ci -- merge to main --> img[Images pushed to GHCR<br/>tagged with commit SHA]
    img --> timer[Server timer<br/>every 5 min]
    timer --> deploy[deploy.sh<br/>pull, up, health check]
    deploy -- not ready --> rollback[Start previous SHA]
```

## Run it

See [Quick start](../README.md#quick-start) in the README: `docker compose up -d --build` for
the backend, and `npm run dev` in `frontend/` for the storefront.

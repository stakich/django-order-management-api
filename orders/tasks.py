from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from orders.models import Order


@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=5)
def send_order_confirmation_email(order_id):
    order = (
        Order.objects.select_related("user")
        .prefetch_related("items__product")
        .get(pk=order_id)
    )
    items = order.items.all()
    lines = [
        f"- {item.product.name} x {item.quantity}: €{item.unit_price * item.quantity}"
        for item in items
    ]
    total = sum(item.unit_price * item.quantity for item in items)

    send_mail(
        subject=f"Order #{order.id} confirmed",
        message=(
            f"Hi {order.user.username},\n\n"
            "Thanks for your order. Your payment went through and your pieces are reserved.\n\n"
            + "\n".join(lines)
            + f"\n\nTotal: €{total}\n\n"
            f"Track it here: {settings.FRONTEND_URL}/orders/{order.id}\n"
        ),
        from_email=None,
        recipient_list=[order.user.email],
    )

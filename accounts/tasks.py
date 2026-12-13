from celery import shared_task
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode


# SMTP and network errors are subclasses of OSError: retry them with growing delays.
@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=5)
def send_password_reset_email(user_id):
    user = get_user_model().objects.filter(pk=user_id, is_active=True).first()
    if user is None:
        return

    # The token is made here, not in the view, so it never sits in the Redis queue.
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"

    send_mail(
        subject="Reset your password",
        message=(
            f"Hi {user.username},\n\n"
            f"Use this link to choose a new password. It works once and expires in 1 hour:\n"
            f"{link}\n\n"
            "If you did not ask for this, ignore this email. Your password stays the same."
        ),
        from_email=None,
        recipient_list=[user.email],
    )

import re

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()
REQUEST = "/api/v1/auth/password-reset/"
CONFIRM = "/api/v1/auth/password-reset/confirm/"
NEW_PASSWORD = "BrandNewPassword456!"


@override_settings(FRONTEND_URL="https://shop.test")
class PasswordResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username="customer", email="customer@example.com", password="OldPassword123!"
        )

    def request_reset(self, email="customer@example.com"):
        # The task is queued with on_commit, so run those callbacks like a real commit would.
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post(REQUEST, {"email": email}, format="json")

    def link_params(self):
        uid, token = re.search(r"uid=([\w-]+)&token=([\w-]+)", mail.outbox[-1].body).groups()
        return {"uid": uid, "token": token}

    def confirm(self, **changes):
        data = {**self.link_params(), "new_password": NEW_PASSWORD,
                "new_password_confirm": NEW_PASSWORD, **changes}
        return self.client.post(CONFIRM, data, format="json")

    def test_request_emails_a_link_to_the_frontend(self):
        response = self.request_reset("CUSTOMER@example.com")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["customer@example.com"])
        self.assertIn("https://shop.test/reset-password?uid=", mail.outbox[0].body)

    def test_unknown_email_gets_the_same_answer_and_no_email(self):
        response = self.request_reset("nobody@example.com")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(mail.outbox, [])

    def test_confirm_sets_the_new_password(self):
        self.request_reset()

        response = self.confirm()

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(NEW_PASSWORD))

    def test_link_works_only_once(self):
        self.request_reset()
        params = self.link_params()
        self.confirm()

        response = self.confirm(**params, new_password="AnotherPass789!",
                                new_password_confirm="AnotherPass789!")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("token", response.data)

    def test_tampered_token_and_garbage_uid_are_rejected(self):
        self.request_reset()

        for changes in ({"token": "abc-123"}, {"uid": "not-base64!"}, {"uid": "OTk5OTk"}):
            with self.subTest(changes=changes):
                response = self.confirm(**changes)
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("token", response.data)

    def test_weak_or_mismatched_password_is_rejected(self):
        self.request_reset()

        self.assertIn("new_password", self.confirm(new_password="123",
                                                   new_password_confirm="123").data)
        self.assertIn("new_password_confirm", self.confirm(new_password_confirm="Other999!!").data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("OldPassword123!"))

    def test_requests_are_throttled(self):
        for _ in range(5):
            self.request_reset()

        self.assertEqual(self.request_reset().status_code, status.HTTP_429_TOO_MANY_REQUESTS)

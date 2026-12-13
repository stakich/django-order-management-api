from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase

from orders.models import Order, OrderItem
from payments.models import Payment
from payments.services import PaymentService
from products.models import Category, Product


class StripeSession(dict):
    def to_dict(self):
        return dict(self)


class OrderConfirmationEmailTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(
            username="buyer", email="buyer@example.com", password="test-password"
        )
        category = Category.objects.create(name="Hoodies", slug="hoodies")
        product = Product.objects.create(
            name="Vintage hoodie", price=Decimal("19.99"), stock=0, sku="H-1", category=category
        )
        self.order = Order.objects.create(user=user)
        OrderItem.objects.create(
            order=self.order, product=product, quantity=1, unit_price=Decimal("19.99")
        )
        self.payment = Payment.objects.create(
            order=self.order,
            amount=Decimal("19.99"),
            currency="EUR",
            stripe_session_id="cs_test_1",
            checkout_status=Payment.CheckoutStatus.READY,
        )
        self.session = StripeSession(
            id="cs_test_1",
            mode="payment",
            payment_status="paid",
            amount_total=1999,
            currency="eur",
            metadata={"order_id": str(self.order.id), "payment_id": str(self.payment.id)},
        )

    def test_paid_order_sends_one_confirmation(self):
        with self.captureOnCommitCallbacks(execute=True):
            PaymentService.handle_successful_checkout(self.session)

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["buyer@example.com"])
        self.assertIn(f"Order #{self.order.id}", mail.outbox[0].subject)
        self.assertIn("Vintage hoodie x 1: €19.99", mail.outbox[0].body)

    def test_duplicate_webhook_does_not_email_twice(self):
        for _ in range(2):
            with self.captureOnCommitCallbacks(execute=True):
                PaymentService.handle_successful_checkout(self.session)

        self.assertEqual(len(mail.outbox), 1)

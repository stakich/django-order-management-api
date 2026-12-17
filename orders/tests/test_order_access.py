from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from orders.models import Order
from orders.services import OrderService
from products.models import Category, Product

User = get_user_model()
URL = "/api/v1/orders/"


class OrderAccessTests(APITestCase):
    def setUp(self):
        category = Category.objects.create(name="Hardware", slug="hardware")
        self.product = Product.objects.create(
            name="Laptop", sku="LAP-1", price="100.00", stock=10, category=category
        )
        self.customer = User.objects.create_user(username="customer", password="strong-pass123")
        self.other = User.objects.create_user(username="other", password="strong-pass123")
        self.admin = User.objects.create_user(username="adminuser", password="strong-pass123")
        UserProfile.objects.create(user=self.customer)
        UserProfile.objects.create(user=self.other)
        UserProfile.objects.create(user=self.admin, role=UserProfile.Role.ADMIN)

        items = [{"product": self.product.id, "quantity": 1}]
        self.own_order = OrderService.create_order(user=self.customer, items=items)
        self.other_order = OrderService.create_order(user=self.other, items=items)

    def test_customer_lists_only_own_orders(self):
        self.client.force_authenticate(self.customer)
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual([order["id"] for order in response.data], [self.own_order.id])

    def test_admin_lists_all_orders(self):
        self.client.force_authenticate(self.admin)
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {order["id"] for order in response.data},
            {self.own_order.id, self.other_order.id},
        )

    def test_customer_cannot_view_or_cancel_other_order(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(f"{URL}{self.other_order.id}/").status_code, 404)
        self.assertEqual(self.client.post(f"{URL}{self.other_order.id}/cancel/").status_code, 404)
        self.other_order.refresh_from_db()
        self.assertEqual(self.other_order.status, Order.Status.PENDING)

    def test_admin_can_view_and_cancel_other_order(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(f"{URL}{self.other_order.id}/").status_code, 200)
        response = self.client.post(f"{URL}{self.other_order.id}/cancel/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], Order.Status.CANCELLED)

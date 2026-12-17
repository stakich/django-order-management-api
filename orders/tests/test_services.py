from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import DatabaseError, connection, transaction
from django.test import TestCase
from django.test.utils import CaptureQueriesContext

from orders.exceptions import OrderCreationError
from orders.models import Order, OrderItem
from orders.services import OrderService
from products.models import Category, Product

User = get_user_model()


class OrderServiceTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="testcustomer", password="testpassword123")

        self.category = Category.objects.create(name="Electronics", slug="electronics")

        self.product = Product.objects.create(
            name="Laptop",
            description="Test laptop",
            sku="TEST-001",
            price="1200.00",
            stock=10,
            category=self.category,
            is_active=True,
        )

    def test_create_order_rejects_inactive_product(self):
        self.product.is_active = False
        self.product.save(update_fields=["is_active"])

        with self.assertRaisesMessage(OrderCreationError, "Product is not active"):
            OrderService.create_order(
                user=self.user, items=[{"product": self.product.id, "quantity": 1}]
            )

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 10)
        self.assertFalse(Order.objects.exists())

    def test_create_order_successfully(self):
        order = OrderService.create_order(
            user=self.user, items=[{"product": self.product.id, "quantity": 2}]
        )

        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(Order.objects.count(), 1)

        self.assertEqual(order.items.count(), 1)

        order_item = order.items.first()

        self.assertEqual(order_item.product_id, self.product.id)
        self.assertEqual(order_item.quantity, 2)
        self.assertEqual(order_item.unit_price, Decimal("1200.00"))

        self.product.refresh_from_db()

        self.assertEqual(self.product.stock, 8)

    def test_transaction_rollback(self):
        initial_stock = self.product.stock

        with self.assertRaises(ValueError):
            with transaction.atomic():
                order = Order.objects.create(user=self.user)

                OrderItem.objects.create(
                    order=order, product=self.product, quantity=2, unit_price=self.product.price
                )

                self.product.stock -= 2
                self.product.save(update_fields=["stock"])

                raise ValueError("Simulated database failure")

        self.product.refresh_from_db()

        self.assertEqual(self.product.stock, initial_stock)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(OrderItem.objects.count(), 0)

    def test_order_service_rollback(self):
        initial_stock = self.product.stock

        def fail_after_stock_update(execute, sql, params, many, context):
            result = execute(sql, params, many, context)

            if sql.lstrip().startswith('UPDATE "products_product"'):
                raise DatabaseError("Simulated failure after stock update")

            return result

        with self.assertRaisesMessage(DatabaseError, "Simulated failure after stock update"):
            with connection.execute_wrapper(fail_after_stock_update):
                OrderService.create_order(
                    user=self.user,
                    items=[{"product": self.product.pk, "quantity": 2}],
                )

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, initial_stock)
        self.assertFalse(Order.objects.filter(user=self.user).exists())
        self.assertFalse(OrderItem.objects.filter(product=self.product).exists())

    def test_order_query_profile(self):
        products = [
            Product.objects.create(
                name=f"Product {i}",
                sku=f"PERF-{i}",
                category=self.category,
                price=Decimal("12.50"),
                stock=20,
                is_active=True,
            )
            for i in range(10)
        ]
        quantities = {product.pk: i for i, product in enumerate(products, start=1)}
        items = [
            {"product": product_id, "quantity": quantity}
            for product_id, quantity in quantities.items()
        ]

        with CaptureQueriesContext(connection) as create_queries:
            order = OrderService.create_order(user=self.user, items=items)

        self.assertCountEqual(
            order.items.values_list("product_id", "quantity", "unit_price"),
            [
                (product_id, quantity, Decimal("12.50"))
                for product_id, quantity in quantities.items()
            ],
        )
        stocks = Product.objects.filter(pk__in=quantities).values_list("pk", "stock")
        self.assertEqual(
            dict(stocks),
            {pk: 20 - quantity for pk, quantity in quantities.items()},
        )

        with CaptureQueriesContext(connection) as cancel_queries:
            OrderService.cancel_order(user=self.user, order_id=order.pk)

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        restored = Product.objects.filter(pk__in=quantities).values_list("pk", "stock")
        self.assertEqual(dict(restored), {pk: 20 for pk in quantities})

        for label, queries in [("CREATE", create_queries), ("CANCEL", cancel_queries)]:
            print(f"\n{label}")
            for query in queries.captured_queries:
                print(query["sql"])

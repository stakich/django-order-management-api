from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.filters import OrderingFilter, SearchFilter

from accounts.permissions import IsAdminOrReadOnly, is_admin

from .models import Category, Product
from .pagination import CustomPagination
from .serializers import CategorySerializer, ProductSerializer


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related("category").order_by("id")
    serializer_class = ProductSerializer
    pagination_class = CustomPagination
    permission_classes = [IsAdminOrReadOnly]

    filter_backends = [SearchFilter, DjangoFilterBackend, OrderingFilter]
    filterset_fields = ["category", "is_active"]
    search_fields = ["name", "description", "sku"]
    ordering_fields = ["price", "name", "created_at"]

    def get_queryset(self):
        queryset = Product.objects.select_related("category").order_by("id")
        if is_admin(self.request.user):
            return queryset

        return queryset.filter(is_active=True)


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = Category.objects.all()
        if is_admin(self.request.user):
            return queryset

        return queryset.filter(is_active=True)

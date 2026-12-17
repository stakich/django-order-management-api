from rest_framework import permissions

from .models import UserProfile


def is_admin(user):
    return (
        user.is_authenticated
        and UserProfile.objects.filter(user=user, role=UserProfile.Role.ADMIN).exists()
    )


class IsAdminRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_admin(request.user)


class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS or is_admin(request.user)

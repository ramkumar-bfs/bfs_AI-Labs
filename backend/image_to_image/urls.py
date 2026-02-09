from django.urls import path

from .views import (
    generate_image_to_image,
    get_generation_status,
    list_generated_images,
    check_imports,
    check_server,
)

urlpatterns = [
    path('generate/', generate_image_to_image, name='generate_image_to_image'),
    path('status/<str:job_id>/', get_generation_status, name='generation_status'),
    path('list/', list_generated_images, name='list_images'),
    path('check-imports/', check_imports, name='check_imports'),
    path('check-server/', check_server, name='check_server'),
]

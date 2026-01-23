from django.urls import path

from .views import check_imports, check_server, generate_image, get_generation_status, list_generated_images

urlpatterns = [
    path('generate/', generate_image, name='generate_image'),
    path('status/<str:job_id>/', get_generation_status, name='generation_status'),
    path('list/', list_generated_images, name='list_images'),
    path('check-imports/', check_imports, name='check_imports'),
    path('check-server/', check_server, name='check_server'),
]

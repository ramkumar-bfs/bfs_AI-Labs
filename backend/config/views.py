from django.http import JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def root(request):
    """Root endpoint - provides API information"""
    return JsonResponse({
        "message": "Basilicfly AI Lab API",
        "version": "1.0",
        "endpoints": {
            "auth": "/api/auth/",
            "image_generation": "/api/image/",
            "admin": "/admin/",
        },
        "note": "This is the API backend. Access the frontend at http://localhost:5173 (or your configured frontend URL)"
    })

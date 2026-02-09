import base64
import json
import sys
import threading
import time
import os
import tempfile
from pathlib import Path

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_GET

# Project root
project_root = Path(__file__).resolve().parent.parent

# Try to add wrapper package path
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

# Lazy imports
IMPORTS_AVAILABLE = False
import_error = None
_imported_modules = {}


def _ensure_imports():
    global IMPORTS_AVAILABLE, import_error, _imported_modules
    if IMPORTS_AVAILABLE:
        return True
    if import_error is not None:
        return False
    try:
        from bfs_comfyui_wrapper import request_utils
        from bfs_comfyui_wrapper import utils
        from bfs_comfyui_wrapper import websocket_utils

        _imported_modules = {
            'request_utils': request_utils,
            'utils': utils,
            'websocket_utils': websocket_utils,
        }
        IMPORTS_AVAILABLE = True
        import_error = None
        return True
    except Exception as e:
        import_error = str(e)
        return False


# Simple in-memory job tracking (replace with Redis in prod)
job_status = {}
job_results = {}
job_timestamps = {}


def _cleanup_old_jobs():
    current = time.time()
    one_hour = 3600
    to_remove = [jid for jid, ts in job_timestamps.items() if current - ts > one_hour]
    for jid in to_remove:
        job_status.pop(jid, None)
        job_results.pop(jid, None)
        job_timestamps.pop(jid, None)


def generate_image_to_image_async(job_id, image_path, mask_path, positive_prompt, negative_prompt, user):
    try:
        if not _ensure_imports():
            raise ImportError(import_error or 'bfs_comfyui_wrapper import failed')

        request_utils = _imported_modules['request_utils']
        utils = _imported_modules['utils']
        ws_utils = _imported_modules['websocket_utils']

        job_status[job_id] = {"status": "starting", "progress": 0, "error": None}
        job_timestamps[job_id] = time.time()

        # call workflow implementation
        from bfs_comfyui_wrapper.workflow_implementation import image_to_image as impl

        job_status[job_id] = {"status": "generating", "progress": 5, "error": None}

        prompt_id, output_path = impl.execute(
            image_path=image_path,
            mask_path=mask_path,
            positive_prompt=positive_prompt,
            negative_prompt=negative_prompt,
        )

        # Read output file
        image_url = None
        if output_path and os.path.exists(output_path):
            with open(output_path, 'rb') as f:
                data = f.read()
            image_base64 = base64.b64encode(data).decode('utf-8')
            image_url = f"data:image/png;base64,{image_base64}"

        job_results[job_id] = {"prompt_id": prompt_id, "image_url": image_url}
        job_status[job_id] = {"status": "completed", "progress": 100, "error": None}

        # Save to DB if possible
        if user and user.is_authenticated:
            try:
                from .models import InpaintedImage
                base64_data = image_url.split(',', 1)[1] if image_url and ',' in image_url else image_url
                InpaintedImage.objects.create(
                    user=user,
                    prompt=positive_prompt,
                    negative_prompt=negative_prompt,
                    image_data=base64_data,
                    job_id=job_id,
                )
            except Exception:
                pass

    except Exception as e:
        job_status[job_id] = {"status": "error", "progress": 0, "error": str(e)}


@require_POST
@csrf_exempt
def generate_image_to_image(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)

    if not _ensure_imports():
        return JsonResponse({"error": import_error or 'bfs_comfyui_wrapper missing'}, status=503)

    try:
        if 'image' not in request.FILES or 'mask' not in request.FILES:
            return JsonResponse({"error": "Both 'image' and 'mask' files are required"}, status=400)

        image_file = request.FILES['image']
        mask_file = request.FILES['mask']
        positive_prompt = request.POST.get('positive_prompt', '')
        negative_prompt = request.POST.get('negative_prompt', '')

        import uuid
        tmp_dir = Path(tempfile.gettempdir()) / 'bfs_image_to_image'
        tmp_dir.mkdir(parents=True, exist_ok=True)

        image_path = tmp_dir / f"{uuid.uuid4()}_{image_file.name}"
        with image_path.open('wb') as f:
            for chunk in image_file.chunks():
                f.write(chunk)

        mask_path = tmp_dir / f"{uuid.uuid4()}_{mask_file.name}"
        with mask_path.open('wb') as f:
            for chunk in mask_file.chunks():
                f.write(chunk)

        job_id = str(uuid.uuid4())
        thread = threading.Thread(
            target=generate_image_to_image_async,
            args=(job_id, str(image_path), str(mask_path), positive_prompt, negative_prompt, request.user),
            daemon=True,
        )
        thread.start()

        return JsonResponse({"job_id": job_id})
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@require_GET
def get_generation_status(request, job_id):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)

    _cleanup_old_jobs()
    if job_id not in job_status:
        return JsonResponse({"error": "Job not found"}, status=404)

    status = job_status[job_id].copy()
    if status.get('status') == 'completed' and job_id in job_results:
        status['result'] = job_results[job_id]
    return JsonResponse(status)


@require_GET
def list_generated_images(request):
    """List all inpainted images for the authenticated user"""
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)

    try:
        from .models import InpaintedImage
        from django.core.paginator import Paginator

        page = int(request.GET.get('page', 1))
        limit = int(request.GET.get('limit', 20))

        images_qs = InpaintedImage.objects.filter(user=request.user)
        paginator = Paginator(images_qs, limit)
        page_obj = paginator.get_page(page)

        image_list = []
        for img in page_obj:
            image_url = f"data:image/png;base64,{img.image_data}" if not img.image_data.startswith('data:') else img.image_data
            image_list.append({
                "id": img.id,
                "prompt": img.prompt,
                "negative_prompt": img.negative_prompt,
                "image_url": image_url,
                "created_at": img.created_at.isoformat(),
                "job_id": img.job_id,
            })

        return JsonResponse({
            "images": image_list,
            "page": page,
            "total_pages": paginator.num_pages,
            "total_count": paginator.count,
            "has_next": page_obj.has_next(),
            "has_previous": page_obj.has_previous(),
        })
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@require_GET
@csrf_exempt
def check_imports(request):
    diagnostics = {
        'imports_available': IMPORTS_AVAILABLE,
        'import_error': import_error,
    }
    return JsonResponse(diagnostics)


@require_GET
@csrf_exempt
def check_server(request):
    if not _ensure_imports():
        return JsonResponse({'server_reachable': False, 'error': import_error}, status=503)
    try:
        utils = _imported_modules.get('utils')
        server_url = utils.get_comfyui_server_endpoint()
        from urllib.request import urlopen, Request
        from urllib.error import URLError
        try:
            req = Request(server_url, method='GET')
            urlopen(req, timeout=5)
            return JsonResponse({'server_reachable': True, 'server_url': server_url})
        except Exception as e:
            return JsonResponse({'server_reachable': False, 'error': str(e)}, status=503)
    except Exception as e:
        return JsonResponse({'server_reachable': False, 'error': str(e)}, status=500)

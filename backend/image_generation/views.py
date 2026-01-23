import base64
import json
import sys
import threading
import time
from pathlib import Path

from django.http import JsonResponse, StreamingHttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_GET

# Add the project root to Python path to import bfs_comfyui_wrapper
# views.py is at: backend/image_generation/views.py
# Project root is: backend/../ (one level up from backend)
project_root = Path(__file__).resolve().parent.parent.parent

# Try multiple paths to find bfs_comfyui_wrapper
possible_paths = [
    project_root,
    project_root.parent,  # In case we're one level deeper
    Path(__file__).resolve().parent.parent.parent.parent,  # Go up one more level
]

# Add all possible paths
for path in possible_paths:
    path_str = str(path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

# Initialize imports - will be loaded lazily
IMPORTS_AVAILABLE = False
import_error = None
_imported_modules = {}


def _ensure_imports():
    """Lazily load imports when needed"""
    global IMPORTS_AVAILABLE, import_error, _imported_modules
    
    if IMPORTS_AVAILABLE:
        return True
    
    if import_error is not None:
        return False
    
    try:
        # First verify the directory exists
        wrapper_path = project_root / "bfs_comfyui_wrapper"
        if not wrapper_path.exists():
            raise ImportError(
                f"bfs_comfyui_wrapper directory not found at {wrapper_path}. "
                f"Project root: {project_root}"
            )
        
        # Ensure project root is in path
        if str(project_root) not in sys.path:
            sys.path.insert(0, str(project_root))
        
        # Try importing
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
        print(f"✅ Successfully imported bfs_comfyui_wrapper from {project_root}")
        return True
        
    except ImportError as e:
        import traceback
        import_error = str(e)
        error_details = traceback.format_exc()
        print(f"❌ Could not import bfs_comfyui_wrapper: {e}")
        print(f"Project root: {project_root}")
        print(f"Wrapper path: {project_root / 'bfs_comfyui_wrapper'}")
        print(f"Wrapper exists: {(project_root / 'bfs_comfyui_wrapper').exists()}")
        print(f"Python path (first 5): {sys.path[:5]}")
        print(f"Full error:\n{error_details}")
        return False
    except Exception as e:
        import traceback
        import_error = str(e)
        error_details = traceback.format_exc()
        print(f"❌ Unexpected error importing bfs_comfyui_wrapper: {e}")
        print(f"Full error:\n{error_details}")
        return False


# Try to import immediately (for diagnostics)
_ensure_imports()

# In-memory storage for job status (use Redis in production)
job_status = {}
job_results = {}
# Track job timestamps for cleanup
job_timestamps = {}

# Cleanup old jobs (older than 1 hour)
def _cleanup_old_jobs():
    """Remove jobs older than 1 hour"""
    current_time = time.time()
    one_hour = 3600
    
    jobs_to_remove = []
    for job_id, timestamp in job_timestamps.items():
        if current_time - timestamp > one_hour:
            jobs_to_remove.append(job_id)
    
    for job_id in jobs_to_remove:
        job_status.pop(job_id, None)
        job_results.pop(job_id, None)
        job_timestamps.pop(job_id, None)


def generate_image_async(job_id, prompt, negative_prompt="", user=None):
    """Run image generation in background thread and update status"""
    try:
        # Ensure imports are available
        if not _ensure_imports():
            error_msg = (
                f"bfs_comfyui_wrapper not available. {import_error or 'Unknown error'}. "
                "Please ensure the module is installed and accessible."
            )
            raise ImportError(error_msg)

        # Get imported modules
        request_utils = _imported_modules['request_utils']
        utils = _imported_modules['utils']
        websocket_utils = _imported_modules['websocket_utils']

        job_status[job_id] = {
            "status": "starting",
            "progress": 0,
            "error": None,
        }
        job_timestamps[job_id] = time.time()
        
        # Cleanup old jobs periodically
        _cleanup_old_jobs()

        # Generate Client_id
        client_id = utils.generate_client_id()
        # Comfyui server url
        server_url = utils.get_comfyui_server_endpoint()
        workflow_name = "text_to_image"
        # Read Workflow
        workflow = utils.read_workflow(workflow_name)
        
        # Find nodes with prompt inputs dynamically
        prompt_nodes = []
        
        # Look for nodes with "text" or "prompt" inputs
        for node_id, node_data in workflow.items():
            if isinstance(node_data, dict) and "inputs" in node_data:
                inputs = node_data["inputs"]
                # Check for text input (common in CLIPTextEncode nodes)
                if "text" in inputs:
                    prompt_nodes.append((node_id, "text"))
                # Check for prompt input (common in Qwen/other models)
                elif "prompt" in inputs:
                    prompt_nodes.append((node_id, "prompt"))
        
        # Update prompt nodes
        if len(prompt_nodes) >= 1:
            # First node gets the positive prompt
            node_id, input_key = prompt_nodes[0]
            workflow[node_id]["inputs"][input_key] = prompt
            print(f"Updated node {node_id} with prompt: {prompt[:50]}...")
        
        if len(prompt_nodes) >= 2 and negative_prompt:
            # Second node gets the negative prompt
            node_id, input_key = prompt_nodes[1]
            workflow[node_id]["inputs"][input_key] = negative_prompt
            print(f"Updated node {node_id} with negative prompt: {negative_prompt[:50]}...")
        elif len(prompt_nodes) == 1 and negative_prompt:
            # If only one prompt node, we can't set negative prompt separately
            print("Warning: Only one prompt node found, negative prompt will be ignored")
        
        if not prompt_nodes:
            raise ValueError(
                "No prompt input nodes found in workflow. "
                "The workflow must contain nodes with 'text' or 'prompt' inputs."
            )
        
        # Validate workflow structure
        try:
            # Try to serialize to ensure it's valid JSON
            json.dumps(workflow)
        except (TypeError, ValueError) as e:
            raise ValueError(f"Invalid workflow format: {e}")

        # Submit to ComfyUI Server
        try:
            response = request_utils.submit_prompt_to_comfyui_server(workflow, client_id, server_url)
            prompt_id = response["prompt_id"]
        except Exception as e:
            error_msg = str(e)
            # Try to get more details from HTTPError
            if hasattr(e, 'read'):
                try:
                    error_body = e.read().decode('utf-8')
                    error_msg = f"{error_msg}: {error_body}"
                    print(f"ComfyUI server error response: {error_body}")
                except:
                    pass
            
            if "10061" in error_msg or "refused" in error_msg.lower() or "connection" in error_msg.lower():
                raise ConnectionError(
                    f"Could not connect to ComfyUI server at {server_url}. "
                    "Please ensure the ComfyUI server is running and accessible. "
                    "Check the server configuration in bfs_comfyui_wrapper/constants.py"
                )
            elif "400" in error_msg or "Bad Request" in error_msg:
                raise ValueError(
                    f"Invalid workflow format: {error_msg}. "
                    "The workflow may be missing required inputs or have incorrect node connections."
                )
            raise

        job_status[job_id] = {
            "status": "generating",
            "progress": 5,
            "error": None,
        }

        comfyui_websocket_endpoint = utils.get_comfyui_websocket_endpoint(client_id)
        comfyui_monitor = websocket_utils.ComfyUIMonitor(
            comfyui_websocket_endpoint, client_id, workflow_name
        )
        comfyui_monitor.start()

        # Poll for progress updates
        while True:
            status = comfyui_monitor.get_status()
            progress = status.get("total_progress", 0)

            # Update job status with current progress
            job_status[job_id] = {
                "status": "generating",
                "progress": int(progress),
                "error": None,
            }

            if status["finished"]:
                break

            time.sleep(0.5)  # Poll every 500ms

        comfyui_monitor.stop()

        # Get the generated image
        job_response = request_utils.get_history_data_from_server(prompt_id, server_url)
        # Get job output
        generated_images_responses = list(
            job_response[prompt_id]["outputs"].values()
        )[0]["images"]

        for image_response in generated_images_responses:
            image_data = request_utils.get_image_data_from_server(image_response, server_url)

            # Convert image_data to base64 for JSON response
            if isinstance(image_data, bytes):
                image_base64 = base64.b64encode(image_data).decode("utf-8")
                image_url = f"data:image/png;base64,{image_base64}"
            else:
                # If it's already a URL or path, use it directly
                image_url = str(image_data)

            job_results[job_id] = {
                "prompt_id": prompt_id,
                "image_url": image_url,
            }
            job_status[job_id] = {
                "status": "completed",
                "progress": 100,
                "error": None,
            }
            
            # Save to database if user is provided
            if user and user.is_authenticated:
                try:
                    from .models import GeneratedImage
                    # Extract base64 data from data URL if needed
                    if image_url.startswith('data:image'):
                        # Format: data:image/png;base64,<base64_data>
                        base64_data = image_url.split(',', 1)[1] if ',' in image_url else image_url
                    else:
                        base64_data = image_url
                    
                    GeneratedImage.objects.create(
                        user=user,
                        prompt=prompt,
                        negative_prompt=negative_prompt,
                        image_data=base64_data,
                        job_id=job_id,
                    )
                except Exception as e:
                    # Log error but don't fail the job
                    print(f"Error saving image to database: {e}")
            
            return

        # If no image found
        job_status[job_id] = {
            "status": "error",
            "progress": 0,
            "error": "No image generated",
        }
    except ConnectionError as e:
        # Connection errors - server not reachable
        error_msg = str(e)
        print(f"Connection error in generate_image_async: {error_msg}")
        job_status[job_id] = {
            "status": "error",
            "progress": 0,
            "error": error_msg,
        }
    except Exception as e:
        import traceback

        error_msg = str(e)
        print(f"Error in generate_image_async: {error_msg}")
        print(traceback.format_exc())
        
        # Provide user-friendly error messages
        if "10061" in error_msg or "refused" in error_msg.lower():
            error_msg = (
                f"Could not connect to ComfyUI server. "
                "Please ensure the ComfyUI server is running and accessible."
            )
        elif "timeout" in error_msg.lower():
            error_msg = (
                "Connection to ComfyUI server timed out. "
                "The server may be overloaded or unreachable."
            )
        
        job_status[job_id] = {
            "status": "error",
            "progress": 0,
            "error": error_msg,
        }


@require_POST
@csrf_exempt
def generate_image(request):
    """Start image generation and return job ID"""
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)

    # Check if imports are available before proceeding
    if not _ensure_imports():
        return JsonResponse(
            {
                "error": (
                    f"bfs_comfyui_wrapper not available. {import_error or 'Unknown error'}. "
                    "Please ensure the module is installed and accessible. "
                    "Check /api/image/check-imports/ for diagnostics."
                )
            },
            status=503,
        )

    try:
        data = json.loads(request.body)
        prompt = data.get("prompt", "").strip()
        negative_prompt = data.get("negative_prompt", "").strip()

        if not prompt:
            return JsonResponse({"error": "Prompt is required"}, status=400)

        # Generate unique job ID
        import uuid

        job_id = str(uuid.uuid4())

        # Start generation in background thread
        thread = threading.Thread(
            target=generate_image_async,
            args=(job_id, prompt, negative_prompt, request.user),
            daemon=True,
        )
        thread.start()

        return JsonResponse({"job_id": job_id})
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


@require_GET
def get_generation_status(request, job_id):
    """Get current status and progress of image generation"""
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)

    # Cleanup old jobs before checking
    _cleanup_old_jobs()

    if job_id not in job_status:
        return JsonResponse({"error": "Job not found"}, status=404)

    status = job_status[job_id].copy()

    # If completed, include result
    if status["status"] == "completed" and job_id in job_results:
        status["result"] = job_results[job_id]

    return JsonResponse(status)


@require_GET
@csrf_exempt
def check_imports(request):
    """Diagnostic endpoint to check if imports are working"""
    import os
    
    wrapper_path = project_root / "bfs_comfyui_wrapper"
    
    diagnostics = {
        "imports_available": IMPORTS_AVAILABLE,
        "import_error": import_error,
        "project_root": str(project_root),
        "project_root_exists": os.path.exists(project_root),
        "bfs_comfyui_wrapper_path": str(wrapper_path),
        "bfs_comfyui_wrapper_exists": os.path.exists(wrapper_path),
        "python_path": sys.path[:10],  # First 10 entries
        "current_file": __file__,
    }
    
    if os.path.exists(wrapper_path):
        wrapper_dir = Path(wrapper_path)
        diagnostics["wrapper_files"] = [
            f.name for f in wrapper_dir.iterdir() if f.is_file() and f.suffix == ".py"
        ]
        diagnostics["wrapper_dirs"] = [
            f.name for f in wrapper_dir.iterdir() if f.is_dir()
        ]
        # Check for __init__.py
        init_file = wrapper_dir / "__init__.py"
        diagnostics["__init___py_exists"] = init_file.exists()
        diagnostics["__init___py_path"] = str(init_file)
    
    # Try a test import
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location(
            "bfs_comfyui_wrapper.test",
            str(wrapper_path / "__init__.py")
        )
        diagnostics["test_import_spec"] = spec is not None
    except Exception as e:
        diagnostics["test_import_error"] = str(e)
    
    # Check server connectivity if imports are available
    if IMPORTS_AVAILABLE:
        try:
            utils = _imported_modules.get('utils')
            if utils:
                server_url = utils.get_comfyui_server_endpoint()
                diagnostics["comfyui_server_url"] = server_url
                
                # Try to connect
                from urllib.request import urlopen, Request
                from urllib.error import URLError
                try:
                    test_request = Request(server_url, method="GET")
                    urlopen(test_request, timeout=3)
                    diagnostics["server_connectivity"] = "reachable"
                except URLError as e:
                    diagnostics["server_connectivity"] = "unreachable"
                    diagnostics["server_error"] = str(e)
                except Exception as e:
                    diagnostics["server_connectivity"] = "error"
                    diagnostics["server_error"] = str(e)
        except Exception as e:
            diagnostics["server_check_error"] = str(e)
    
    return JsonResponse(diagnostics)


@require_GET
@csrf_exempt
def check_server(request):
    """Check if ComfyUI server is reachable"""
    if not _ensure_imports():
        return JsonResponse(
            {
                "error": "bfs_comfyui_wrapper not available",
                "server_reachable": False,
            },
            status=503,
        )

    try:
        utils = _imported_modules.get('utils')
        server_url = utils.get_comfyui_server_endpoint()
        
        from urllib.request import urlopen, Request
        from urllib.error import URLError
        
        try:
            test_request = Request(server_url, method="GET")
            urlopen(test_request, timeout=5)
            return JsonResponse({
                "server_reachable": True,
                "server_url": server_url,
                "message": "ComfyUI server is reachable",
            })
        except URLError as e:
            return JsonResponse({
                "server_reachable": False,
                "server_url": server_url,
                "error": str(e),
                "message": "Could not connect to ComfyUI server. Please ensure it is running.",
            }, status=503)
    except Exception as e:
        return JsonResponse({
            "server_reachable": False,
            "error": str(e),
            "message": "Error checking server connectivity",
        }, status=500)


@require_GET
def list_generated_images(request):
    """List all generated images for the authenticated user"""
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)
    
    try:
        from .models import GeneratedImage
        from django.core.paginator import Paginator
        
        # Get query parameters
        page = int(request.GET.get('page', 1))
        limit = int(request.GET.get('limit', 20))
        
        # Get user's images, most recent first
        images = GeneratedImage.objects.filter(user=request.user)
        
        # Paginate
        paginator = Paginator(images, limit)
        page_obj = paginator.get_page(page)
        
        # Serialize images
        image_list = []
        for img in page_obj:
            # Reconstruct data URL from base64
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
        import traceback
        print(f"Error listing images: {e}")
        print(traceback.format_exc())
        return JsonResponse({"error": str(e)}, status=500)

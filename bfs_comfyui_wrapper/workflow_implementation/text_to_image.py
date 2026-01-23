import time

from bfs_comfyui_wrapper.request_utils import (
    get_history_data_from_server,
    get_image_data_from_server,
    submit_prompt_to_comfyui_server,
)
from bfs_comfyui_wrapper.utils import (
    generate_client_id,
    get_comfyui_server_endpoint,
    get_comfyui_websocket_endpoint,
    read_workflow,
)
from bfs_comfyui_wrapper.websocket_utils import ComfyUIMonitor


def execute(*args, **kwargs):
    """"""
    # Generate Client_id
    client_id = generate_client_id()
    # Comfyui server url
    server_url = get_comfyui_server_endpoint()
    workflow_name = "text_to_image(close-up)"
    # Read Workflow
    workflow = read_workflow(workflow_name)
    # Gather Inputs
    workflow["6"]["inputs"]["text"] = kwargs.get("prompt", "A beautiful landscape painting")
    workflow["7"]["inputs"]["negative_prompt"] = kwargs.get("negative_prompt", "")
    # Submit to ComfyUI Server
    response = submit_prompt_to_comfyui_server(workflow, client_id, server_url)
    prompt_id = response["prompt_id"]
    comfyui_websocket_endpoint = get_comfyui_websocket_endpoint(client_id)
    comfyui_monitor = ComfyUIMonitor(comfyui_websocket_endpoint, client_id, workflow_name)
    comfyui_monitor.start()
    while True:
        status = comfyui_monitor.get_status()
        print(status)

        if status["finished"]:
            break

        time.sleep(1)
    comfyui_monitor.stop()

    job_response = get_history_data_from_server(prompt_id, server_url)
    # Get job output
    generated_images_responses = list(job_response[prompt_id]["outputs"].values())[0]["images"]
    for image_response in generated_images_responses:
        image_data = get_image_data_from_server(image_response, server_url)
        return (prompt_id, image_data)

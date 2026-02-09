import pathlib
import time

from bfs_comfyui_wrapper.request_utils import (
    get_history_data_from_server,
    get_image_data_from_server,
    submit_prompt_to_comfyui_server,
    upload_image_to_comfyui,
)
from bfs_comfyui_wrapper.utils import (
    generate_client_id,
    get_comfyui_server_endpoint,
    get_comfyui_websocket_endpoint,
    get_temp_output_path,
    read_workflow,
    write_resolved_prompt,
)
from bfs_comfyui_wrapper.websocket_utils import ComfyUIMonitor


def execute(
    *,
    image_path: str,
    mask_path: str,
    positive_prompt: str = "",
    negative_prompt: str = "",
):
    # ------------------------------------------------------------------
    # Setup
    # ------------------------------------------------------------------
    client_id = generate_client_id()
    server_url = get_comfyui_server_endpoint()

    workflow_name = "inpaint_mask"
    workflow = read_workflow(workflow_name)

    # ------------------------------------------------------------------
    # Upload image & mask
    # ------------------------------------------------------------------
    image_info = upload_image_to_comfyui(image_path)
    mask_info = upload_image_to_comfyui(mask_path)

    # LoadImage (109) — image input
    workflow["109"]["inputs"]["image"] = image_info["name"]

    # LoadImageMask (125) — mask input
    workflow["125"]["inputs"]["image"] = mask_info["name"]

    # ------------------------------------------------------------------
    # Inject prompts
    # ------------------------------------------------------------------
    workflow["97"]["inputs"]["prompt"] = positive_prompt
    workflow["98"]["inputs"]["prompt"] = negative_prompt

    # ------------------------------------------------------------------
    # Submit workflow
    # ------------------------------------------------------------------
    response = submit_prompt_to_comfyui_server(
        workflow,
        client_id,
        server_url,
    )

    prompt_id = response["prompt_id"]
    write_resolved_prompt(workflow, prompt_id)

    # ------------------------------------------------------------------
    # Monitor execution via WebSocket
    # ------------------------------------------------------------------
    ws_endpoint = get_comfyui_websocket_endpoint(client_id)
    monitor = ComfyUIMonitor(ws_endpoint, client_id, workflow_name)
    monitor.start()

    while True:
        status = monitor.get_status()
        print(status)

        if status.get("finished"):
            break

        if status.get("error"):
            raise RuntimeError(f"ComfyUI execution error: {status['error']}")

        time.sleep(1)

    monitor.stop()

    # ------------------------------------------------------------------
    # Fetch history results
    # ------------------------------------------------------------------
    # --- Fetch output image ---
    job_response = get_history_data_from_server(prompt_id, server_url)

    images = None
    for node_output in job_response[prompt_id]["outputs"].values():
        if "images" in node_output:
            images = node_output["images"]
            break

    if not images:
        raise RuntimeError("No images found in output")

    output_folder = pathlib.Path(get_temp_output_path())
    output_folder.mkdir(parents=True, exist_ok=True)

    image_data = get_image_data_from_server(images[0], server_url)
    output_path = output_folder / f"{prompt_id}.png"

    with output_path.open("wb") as f:
        f.write(image_data)

    print(f"Saved inpainted image: {output_path}")
    return prompt_id, output_path

# Default Import
from importlib import resources
import json
import os
import pathlib
from urllib.parse import urlencode
import uuid

from bfs_comfyui_wrapper import constants as CONSTANTS


def __read_json(json_path):
    return json.load(json_path.open(encoding="utf-8"))


def __write_json(workflow, workflow_name):
    """"""
    output_dir = pathlib.Path(get_resolved_workflow_dir_path())

    path = output_dir / f"{workflow_name}.json"
    with path.open("w", encoding="utf-8") as f:
        json.dump(workflow, f, indent=4)


def write_resolved_prompt(prompt, prompt_id):
    """"""
    __write_json(prompt, prompt_id)


def generate_client_id():
    """"""
    return str(uuid.uuid4())


# Post Data support functions
def get_prompt_post_data_dict(workflow_json, client_id):
    """"""
    prompt_data = CONSTANTS.PROMPT_POST_DATA_DICT.copy()
    prompt_data["prompt"] = workflow_json
    prompt_data["client_id"] = client_id
    return json.dumps(prompt_data).encode("utf-8")


def get_image_data_dict(filename, subfolder, image_type):
    """"""
    image_data = CONSTANTS.IMAGE_DATA_DICT.copy()
    image_data["filename"] = filename
    image_data["subfolder"] = subfolder
    image_data["type"] = image_type
    return urlencode(image_data)


def read_workflow(workflow_name):
    resource_dir_path = p = resources.files("bfs_comfyui_wrapper")
    workflow_dir_path = resource_dir_path.joinpath("workflows")

    workflow_json_path = workflow_dir_path.joinpath(f"{workflow_name}.json")

    return __read_json(workflow_json_path)


def construct_prompt_endpoint(server_url):
    """"""
    return CONSTANTS.COMFYUI_PROMPT_ENDPOINT.format(COMFYUI_SERVER_ENDPOINT=server_url)


def construct_image_query_url(server_endpoint, query_prams):
    """"""
    return CONSTANTS.COMFYUI_IMAGE_ENDPOINT.format(
        COMFYUI_SERVER_ENDPOINT=server_endpoint,
        URL_PARAMS=query_prams,
    )


def construct_history_query_url(server_endpoint, prompt_id):
    """"""
    return CONSTANTS.COMFYUI_HISTORY_ENDPOINT.format(
        COMFYUI_SERVER_ENDPOINT=server_endpoint,
        PROMPT_ID=prompt_id,
    )


def construct_websocket_url(server_ip, server_port, client_id):
    """"""
    return CONSTANTS.COMFYUI_WEBSOCKET_ENDPOINT.format(
        COMFYUI_SERVER_IP=server_ip,
        COMFYUI_SERVER_PORT=server_port,
        CLIENT_ID=client_id,
    )


def construct_upload_image_url(server_endpoint):
    """"""
    return CONSTANTS.COMFYUI_UPLOAD_IMAGE_ENDPOINT.format(
        COMFYUI_SERVER_ENDPOINT=server_endpoint,
    )


def construct_upload_mask_url(server_endpoint):
    """"""
    return CONSTANTS.COMFYUI_UPLOAD_MASK_IMAGE_ENDPOINT.format(
        COMFYUI_SERVER_ENDPOINT=server_endpoint,
    )


# ENV Support functions
def get_comfyui_server_ip():
    return CONSTANTS.COMFYUI_SERVER_IP


def get_comfyui_server_port():
    """"""
    return CONSTANTS.COMFYUI_SERVER_PORT


def get_comfyui_websocket_endpoint(client_id):
    """"""
    return construct_websocket_url(get_comfyui_server_ip(), get_comfyui_server_port(), client_id)


def get_comfyui_server_endpoint():
    """"""
    return CONSTANTS.COMFYUI_SERVER_ENDPOINT


def get_image_endpoint():
    """"""
    return os.environ[CONSTANTS.COMFYUI_IMAGE_ENDPOINT]


def get_resolved_workflow_dir_path():
    """"""
    return os.environ[CONSTANTS.COMFYUI_RESOLVED_WORKFLOW_DIR]


def get_temp_output_path():
    """"""
    return os.environ[CONSTANTS.COMFYUI_TEMP_OUTPUT_DIR]


def comfyui_image_path(upload_response):
    """Converts ComfyUI upload response into workflow image path."""
    name = upload_response["name"]
    subfolder = upload_response.get("subfolder", "")

    if subfolder:
        return f"{subfolder}/{name}"
    return name

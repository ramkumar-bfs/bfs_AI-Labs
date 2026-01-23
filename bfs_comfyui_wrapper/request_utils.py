import json
from urllib.request import Request, urlopen

from .utils import (
    construct_history_query_url,
    construct_image_query_url,
    construct_prompt_endpoint,
    get_image_data_dict,
    get_prompt_post_data_dict,
)


def _post_data(endpoint, data):
    """"""

    request_obj = Request(endpoint, data=data)
    return json.loads(urlopen(request_obj).read())


def _get_data(endpoint, convert_to_json=False):
    """"""
    with urlopen(endpoint) as response:
        if convert_to_json:
            return json.loads(response.read().decode("utf-8"))
        return response.read()


# Request Exposted Endpoint
def submit_prompt_to_comfyui_server(json_prompt, client_id, comfyui_server_endpoint):
    """"""
    # Construct POST data
    post_data = get_prompt_post_data_dict(json_prompt, client_id)
    # Construct prompt URL
    endpoint = construct_prompt_endpoint(comfyui_server_endpoint)
    # Submit to ComfyUI Server
    return _post_data(endpoint, post_data)


def get_image_data_from_server(image_info_data, comfyui_server_endpoint):
    """"""
    # Construct Image Query Data
    url_query_params = get_image_data_dict(
        image_info_data["filename"],
        image_info_data["subfolder"],
        image_info_data["type"],
    )
    # Construct Endpoint URL
    endpoint = construct_image_query_url(comfyui_server_endpoint, url_query_params)
    # Get Image Data
    return _get_data(endpoint)


def get_history_data_from_server(prompt_id, comfyui_server_endpoint):
    """"""
    # Construct Endpoint URL
    endpoint = construct_history_query_url(comfyui_server_endpoint, prompt_id)
    # Get History Data
    return _get_data(endpoint, convert_to_json=True)

import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError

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
    request_obj.add_header('Content-Type', 'application/json')
    
    try:
        response = urlopen(request_obj)
        return json.loads(response.read())
    except HTTPError as e:
        # Try to get error details from response body
        try:
            error_body = e.read().decode('utf-8')
            error_msg = f"HTTP {e.code}: {e.reason}. Response: {error_body}"
            raise Exception(error_msg) from e
        except:
            raise Exception(f"HTTP {e.code}: {e.reason}") from e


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

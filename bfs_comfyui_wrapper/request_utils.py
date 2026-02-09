import json
import mimetypes
import os
import pathlib
from urllib.request import Request, urlopen
import uuid

from .utils import (
    construct_history_query_url,
    construct_image_query_url,
    construct_prompt_endpoint,
    construct_upload_image_url,
    get_comfyui_server_endpoint,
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


def upload_image_to_comfyui(
    input_path,
    filename=None,
    folder_type="input",
    overwrite=False,
):
    """Uploads an image to the ComfyUI server via API using urllib."""
    if filename is None:
        filename = os.path.basename(input_path)

    boundary = uuid.uuid4().hex
    content_type = f"multipart/form-data; boundary={boundary}"

    def _encode_field(name, value):
        return (
            f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'
        ).encode()

    def _encode_file_field(name, filename, content, mime_type):
        return (
            (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'
                f"Content-Type: {mime_type}\r\n\r\n"
            ).encode()
            + content
            + b"\r\n"
        )

    body = b""

    body += _encode_field("type", folder_type)
    body += _encode_field("overwrite", str(overwrite).lower())

    input_path = pathlib.Path(input_path)
    mime_type = mimetypes.guess_type(input_path)[0] or "application/octet-stream"

    with input_path.open("rb") as f:
        body += _encode_file_field(
            "image",
            filename,
            f.read(),
            mime_type,
        )

    body += f"--{boundary}--\r\n".encode()

    server_endpoint = get_comfyui_server_endpoint()
    upload_url = construct_upload_image_url(server_endpoint)

    request = Request(
        upload_url,
        data=body,
        headers={"Content-Type": content_type},
        method="POST",
    )

    with urlopen(request) as response:
        response = json.loads(response.read().decode("utf-8"))
        return response


def upload_mask_to_comfyui(
    mask_path: str,
    filename: str | None = None,
    folder_type: str = "input",
    overwrite: bool = False,
):
    """
    Upload a mask image to the ComfyUI server.

    Args:
        mask_path (str): Local path to the mask image.
        filename (str, optional): Override filename on server.
        folder_type (str): input/output/temp (default: input)
        overwrite (bool): Overwrite existing file.

    Returns:
        dict: {'name': str, 'subfolder': str, 'type': str}
    """
    if filename is None:
        filename = os.path.basename(mask_path)

    boundary = uuid.uuid4().hex
    mime_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"

    with pathlib.Path(mask_path).open("rb") as f:
        file_bytes = f.read()

    body = (
        (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="image"; filename="{filename}"\r\n'
            f"Content-Type: {mime_type}\r\n\r\n"
        ).encode()
        + file_bytes
        + (
            f"\r\n--{boundary}\r\n"
            f'Content-Disposition: form-data; name="type"\r\n\r\n{folder_type}\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="overwrite"\r\n\r\n{str(overwrite).lower()}\r\n'
            f"--{boundary}--\r\n"
        ).encode()
    )

    server_url = get_comfyui_server_endpoint()
    upload_url = f"{server_url}/api/upload/image"

    request = Request(
        upload_url,
        data=body,
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Content-Length": str(len(body)),
        },
        method="POST",
    )

    with urlopen(request) as response:
        return json.loads(response.read().decode("utf-8"))

import pathlib


def save_image_from_bytes(image_bytes, file_path):
    with pathlib.Path(file_path).open("wb") as f:
        f.write(image_bytes)

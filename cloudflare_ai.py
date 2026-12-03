"""Server-side client for the Workers AI models used by Dalgom."""
import base64
import io
import logging
import os
import re

import requests
from PIL import Image

TEXT_MODEL = "@cf/openai/gpt-oss-120b"
VISION_MODEL = "@cf/google/gemma-4-26b-a4b-it"
IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"


class AgentError(Exception):
    def __init__(self, message, code=400):
        super().__init__(message)
        self.code = code


def configured():
    return bool(
        re.fullmatch(r"[a-fA-F0-9]{32}", os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip())
        and os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    )


def cloudflare_request(path, **options):
    if not configured():
        raise AgentError("Thiếu Account ID hoặc API token của Cloudflare trên máy chủ.", 503)
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"].strip()
    token = os.environ["CLOUDFLARE_API_TOKEN"].strip()
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai{path}"
    try:
        response = requests.post(url, headers={"Authorization": f"Bearer {token}"}, allow_redirects=False, **options)
    except requests.RequestException:
        logging.warning("DALGOM CF network error")
        raise AgentError("Cloudflare chưa phản hồi. Hãy thử lại sau.", 502) from None
    try:
        body = response.json()
    except ValueError:
        body = {}
    if isinstance(body, dict) and response.ok and body and body.get("success") is not False and not body.get("error"):
        return body
    error_list = body.get("errors", []) if isinstance(body, dict) else []
    codes = [item.get("code") for item in error_list if isinstance(item, dict) and isinstance(item.get("code"), int)]
    logging.warning("DALGOM CF API HTTP=%s codes=%s", response.status_code, codes)
    if response.status_code in (401, 403) or 10000 in codes:
        raise AgentError("Cloudflare từ chối quyền. Hãy kiểm tra Account ID và quyền Workers AI của API token.", 503)
    if response.status_code in (402, 429) or any(code in codes for code in (3036, 3040)):
        raise AgentError("Cloudflare đã giới hạn lượt hoặc hạn mức. Hãy thử lại sau.", 429)
    raise AgentError("Cloudflare chưa xử lý được yêu cầu. Hãy thử lại với yêu cầu ngắn hơn.", 502)


def edit_image(original, reference, prompt, size):
    width, height = size
    fields = {"prompt": prompt, "width": str(width), "height": str(height)}
    files = {"input_image_0": ("original.jpg", original, "image/jpeg")} if original else {}
    if reference:
        files[f"input_image_{len(files)}"] = ("reference.jpg", reference, "image/jpeg")
    if not files:
        files = {key: (None, value) for key, value in fields.items()}
        fields = {}
    body = cloudflare_request(
        "/run/" + IMAGE_MODEL,
        files=files,
        data=fields,
        timeout=(5, 75),
    )
    try:
        raw = base64.b64decode(body["result"]["image"], validate=True)
        with Image.open(io.BytesIO(raw)) as image:
            if image.width * image.height > 4_000_000:
                raise ValueError()
            png = io.BytesIO()
            image.convert("RGB").save(png, "PNG")
            png.seek(0)
            return png
    except (KeyError, TypeError, ValueError, OSError):
        raise AgentError("Cloudflare chưa trả ảnh thành phẩm hợp lệ.", 502) from None

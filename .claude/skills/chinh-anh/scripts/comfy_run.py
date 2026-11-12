#!/usr/bin/env python3
"""Gọi ComfyUI để chỉnh ảnh theo một style. Chỉ dùng thư viện chuẩn của Python.

Cách dùng (chạy từ thư mục gốc repo):
    python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py check
    python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py styles
    python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py inspect --style ID
    python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py run --style ID --use poster --input anh.jpg --out output/design/2026-11-12-ten

Cấu hình bằng biến môi trường (không ghi khóa vào file trong repo):
    COMFYUI_URL      địa chỉ ComfyUI, mặc định http://127.0.0.1:8188
    COMFYUI_API_KEY  khóa nếu máy chủ yêu cầu (gửi dạng Authorization: Bearer ...)
    COMFYUI_CHECKPOINT  tên checkpoint mặc định nếu style không ghi
"""
import argparse
import json
import mimetypes
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
STYLES_DIR = SKILL_DIR / "styles"
DEFAULT_WORKFLOW = SKILL_DIR / "workflows" / "img2img-co-ban.api.json"
IMG_EXT = {".png", ".jpg", ".jpeg", ".webp"}

# Node cơ bản của ComfyUI. Node ngoài danh sách này thường là node bổ sung (custom node):
# chạy mã trên máy chủ ComfyUI nên chủ quán cần xem trước khi dùng.
CORE_NODES = {
    "CheckpointLoaderSimple", "LoadImage", "VAEEncode", "VAEDecode", "CLIPTextEncode", "KSampler",
    "KSamplerAdvanced", "SaveImage", "PreviewImage", "LoraLoader", "EmptyLatentImage", "ImageScale",
    "ImageScaleBy", "VAELoader", "CLIPSetLastLayer", "LatentUpscale", "LatentUpscaleBy", "ImageSharpen",
    "ImageBlur", "ImageBlend", "UpscaleModelLoader", "ImageUpscaleWithModel", "VAEEncodeForInpaint",
    "SetLatentNoiseMask", "ControlNetLoader", "ControlNetApplyAdvanced", "CLIPVisionLoader", "UNETLoader",
    "DualCLIPLoader", "FluxGuidance", "BasicGuider", "SamplerCustomAdvanced", "RandomNoise", "KSamplerSelect",
    "BasicScheduler", "EmptySD3LatentImage", "ModelSamplingFlux", "LoadImageMask", "ImageCompositeMasked",
    "ConditioningCombine", "ConditioningSetArea", "StyleModelLoader", "StyleModelApply", "CLIPVisionEncode",
}


def die(msg, code=1):
    print("Lỗi: " + msg, file=sys.stderr)
    sys.exit(code)


class ConnError(Exception):
    pass


def base_url():
    url = os.environ.get("COMFYUI_URL", "http://127.0.0.1:8188").strip().rstrip("/")
    if not re.match(r"^https?://[^\s/]+", url):
        die(f"COMFYUI_URL không hợp lệ: {url!r}. Ví dụ: http://127.0.0.1:8188")
    return url


def request(method, path, body=None, headers=None, timeout=30):
    h = {"User-Agent": "dalgom-chinh-anh/1.0"}
    key = os.environ.get("COMFYUI_API_KEY")
    if key:
        h["Authorization"] = "Bearer " + key
    h.update(headers or {})
    req = urllib.request.Request(base_url() + path, data=body, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:1500]
        raise ConnError(f"ComfyUI trả lỗi {e.code} cho {path}: {detail}")
    except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
        raise ConnError(
            f"Không kết nối được ComfyUI tại {base_url()} ({getattr(e, 'reason', e)}). "
            "Kiểm tra ComfyUI đang chạy, đúng COMFYUI_URL, và phiên làm việc này có đường tới máy đó "
            "(phiên cloud không gọi được vào máy cá nhân)."
        )


def multipart(fields, file_field, filename, content, ctype):
    boundary = "----dalgom" + uuid.uuid4().hex
    parts = []
    for k, v in fields.items():
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    parts.append(
        (f'--{boundary}\r\nContent-Disposition: form-data; name="{file_field}"; filename="{filename}"\r\n'
         f"Content-Type: {ctype}\r\n\r\n").encode() + content + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), {"Content-Type": "multipart/form-data; boundary=" + boundary}


def parse_front_matter(path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?", text, re.S)
    meta = {}
    if m:
        for line in m.group(1).splitlines():
            if ":" in line and not line.lstrip().startswith("#"):
                k, v = line.split(":", 1)
                meta[k.strip().lower()] = v.strip().strip('"').strip("'")
    return meta


def as_list(v):
    return [x.strip().lower() for x in (v or "").split(",") if x.strip()]


def load_style(style_id):
    if not re.fullmatch(r"[A-Za-z0-9_\-]+", style_id or ""):
        die("Mã style chỉ gồm chữ, số, gạch ngang và gạch dưới.")
    d = STYLES_DIR / style_id
    f = d / "style.md"
    if not f.exists():
        die(f"Không thấy style {style_id!r}. Chạy lệnh 'styles' để xem danh sách.")
    meta = parse_front_matter(f)
    meta["_dir"] = d
    return meta


def resolve_workflow(style, override):
    if override:
        p = Path(override)
    else:
        w = (style or {}).get("workflow", "co-ban")
        p = DEFAULT_WORKFLOW if w in ("", "co-ban") else (style["_dir"] / w)
    if not p.exists():
        die(f"Không thấy file workflow: {p}")
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        die(f"Workflow không phải JSON hợp lệ ({p}): {e}")
    if not isinstance(data, dict) or not all(isinstance(v, dict) and "class_type" in v for v in data.values()):
        die("Workflow phải ở dạng API của ComfyUI (menu Save (API Format)): mỗi node có 'class_type'.")
    return p, data


def fill(node, values):
    if isinstance(node, dict):
        return {k: fill(v, values) for k, v in node.items()}
    if isinstance(node, list):
        return [fill(v, values) for v in node]
    if isinstance(node, str):
        m = re.fullmatch(r"\{\{([A-Z_0-9]+)\}\}", node)
        if m and m.group(1) in values:
            return values[m.group(1)]
        return re.sub(r"\{\{([A-Z_0-9]+)\}\}", lambda mm: str(values.get(mm.group(1), mm.group(0))), node)
    return node


def leftover_placeholders(node, found=None):
    found = set() if found is None else found
    if isinstance(node, dict):
        for v in node.values():
            leftover_placeholders(v, found)
    elif isinstance(node, list):
        for v in node:
            leftover_placeholders(v, found)
    elif isinstance(node, str):
        found.update(re.findall(r"\{\{([A-Z_0-9]+)\}\}", node))
    return found


def has_todo(s):
    """True nếu còn chỗ trống dạng [TÊN CHECKPOINT: CẦN XÁC NHẬN] (ngoặc vuông có chữ hoa liên tiếp)."""
    for m in re.finditer(r"\[([^\]\n]{1,120})\]", str(s)):
        run = 0
        for c in m.group(1):
            run = run + 1 if (c.isalpha() and c.isupper()) else 0
            if run >= 2:
                return True
    return False


def auto_type(s):
    try:
        return int(s)
    except ValueError:
        try:
            return float(s)
        except ValueError:
            return s


def apply_set(wf, expr):
    if "=" not in expr:
        die(f"--set cần dạng NODE.inputs.truong=gia_tri, nhận: {expr!r}")
    path, val = expr.split("=", 1)
    keys = path.split(".")
    cur = wf
    for k in keys[:-1]:
        if not isinstance(cur, dict) or k not in cur:
            die(f"--set: không thấy {path!r} trong workflow.")
        cur = cur[k]
    try:
        cur[keys[-1]] = json.loads(val)
    except json.JSONDecodeError:
        cur[keys[-1]] = val


def safe_name(name):
    base = re.sub(r"[^A-Za-z0-9._-]+", "-", Path(name).name).strip("-.") or "anh"
    return base[:80]


# ---------------------------------------------------------------- lệnh
def cmd_check(args):
    try:
        data = json.loads(request("GET", "/system_stats", timeout=10))
    except ConnError as e:
        die(str(e), 2)
    devs = data.get("devices", [])
    print(f"Kết nối được ComfyUI tại {base_url()}")
    if not devs:
        print("Không đọc được thông tin thiết bị.")
    for d in devs:
        vram = d.get("vram_total")
        extra = f", VRAM {vram / 1024 ** 3:.1f} GB" if isinstance(vram, (int, float)) else ""
        print(f"  Thiết bị: {d.get('name', '?')} ({d.get('type', '?')}{extra})")
    if devs and all(str(d.get("type", "")).lower() == "cpu" for d in devs):
        print("Cảnh báo: chỉ có CPU, tạo ảnh sẽ rất chậm.")


def cmd_styles(args):
    rows = []
    for d in sorted(STYLES_DIR.iterdir()) if STYLES_DIR.exists() else []:
        f = d / "style.md"
        if d.is_dir() and f.exists():
            m = parse_front_matter(f)
            wf = m.get("workflow", "co-ban")
            has_wf = wf in ("", "co-ban") or (d / wf).exists()
            rows.append((d.name, m.get("ten", d.name), m.get("dung_cho", "-"), m.get("khong_dung_cho", "-"), "ok" if has_wf else "thiếu workflow"))
    if not rows:
        print("Chưa có style nào.")
        return
    print(f"{'Mã':<22}{'Tên':<30}{'Dùng cho':<28}{'Không dùng cho':<18}Trạng thái")
    for r in rows:
        print(f"{r[0]:<22}{r[1][:28]:<30}{r[2][:26]:<28}{r[3][:16]:<18}{r[4]}")
    print("\nMã bắt đầu bằng _ là mẫu để sao chép, không dùng thật.")


def cmd_inspect(args):
    style = load_style(args.style) if args.style else None
    path, wf = resolve_workflow(style, args.workflow)
    print(f"Workflow: {path}")
    print(f"Số node: {len(wf)}")
    outside = []
    for nid, n in wf.items():
        ct = n["class_type"]
        tag = "" if ct in CORE_NODES else "   <- node ngoài danh sách cơ bản, cần xem trước"
        if tag:
            outside.append(ct)
        print(f"  [{nid}] {ct}{tag}")
    ph = sorted(leftover_placeholders(wf))
    print("Chỗ điền ({{...}}): " + (", ".join(ph) if ph else "không có"))
    if outside:
        print("\nLưu ý: node bổ sung chạy mã trên máy chủ ComfyUI. Chỉ dùng workflow do chủ quán đã xem và tin cậy.")


def cmd_run(args):
    if args.style and args.style.startswith("_"):
        die("Style bắt đầu bằng _ là mẫu để sao chép, không chạy thật. Sao chép sang mã mới rồi điền.", 3)
    style = load_style(args.style) if args.style else None
    use = (args.use or "").strip().lower()
    if not use:
        die("Cần --use để nói rõ ảnh dùng vào việc gì (poster, story, social, google-maps...).")
    allowed = as_list((style or {}).get("dung_cho"))
    banned = as_list((style or {}).get("khong_dung_cho"))
    if use == "google-maps" and "google-maps" not in allowed:
        die("Ảnh hồ sơ Google Maps phải là ảnh thật. Style này không được khai báo là dùng cho google-maps.", 3)
    if use in banned:
        die(f"Style này không dùng cho {use!r} (khong_dung_cho trong style.md).", 3)
    if style and allowed and use not in allowed:
        die(f"Style này chỉ dùng cho: {', '.join(allowed)}. Bạn chọn {use!r}.", 3)

    inp = Path(args.input)
    if not inp.is_file() or inp.suffix.lower() not in IMG_EXT:
        die("--input phải là file ảnh .png, .jpg, .jpeg hoặc .webp có thật.")
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    path, wf = resolve_workflow(style, args.workflow)
    meta = style or {}
    seed = args.seed if args.seed is not None else int(time.time() * 1000) % (2 ** 31)
    strength = args.strength if args.strength is not None else float(meta.get("strength", 0.45))
    values = {
        "PROMPT": args.prompt if args.prompt is not None else meta.get("prompt", ""),
        "NEGATIVE": args.negative if args.negative is not None else meta.get("negative", ""),
        "STRENGTH": strength,
        "SEED": seed,
        "CHECKPOINT": args.checkpoint or meta.get("checkpoint") or os.environ.get("COMFYUI_CHECKPOINT", ""),
    }
    todo = [k for k in ("PROMPT", "NEGATIVE", "CHECKPOINT") if has_todo(values[k])]
    if todo:
        die("Style còn chỗ trống [...] chưa điền ở: " + ", ".join(todo) + ". Điền trong style.md hoặc truyền bằng --prompt, --checkpoint.", 3)
    for kv in args.var or []:
        if "=" not in kv:
            die(f"--var cần dạng TEN=gia_tri, nhận: {kv!r}")
        k, v = kv.split("=", 1)
        values[k.strip().upper()] = auto_type(v)

    # tải ảnh gốc lên ComfyUI
    try:
        ctype = mimetypes.guess_type(inp.name)[0] or "application/octet-stream"
        up_name = f"dalgom-{uuid.uuid4().hex[:8]}-{safe_name(inp.name)}"
        body, hdr = multipart({"type": "input", "overwrite": "true"}, "image", up_name, inp.read_bytes(), ctype)
        up = json.loads(request("POST", "/upload/image", body, hdr, timeout=120))
        values["INPUT_IMAGE"] = up.get("name", up_name)
    except ConnError as e:
        die(str(e), 2)

    wf = fill(wf, values)
    for expr in args.set or []:
        apply_set(wf, expr)
    left = leftover_placeholders(wf)
    if left:
        die("Còn chỗ chưa điền: " + ", ".join(sorted(left)) + ". Điền bằng --var TEN=gia_tri, hoặc ghi vào style.md.")

    try:
        resp = json.loads(request("POST", "/prompt", json.dumps({"prompt": wf, "client_id": uuid.uuid4().hex}).encode(),
                                  {"Content-Type": "application/json"}, timeout=60))
        pid = resp.get("prompt_id")
        if not pid:
            die(f"ComfyUI không trả prompt_id: {str(resp)[:300]}")
        deadline = time.time() + args.timeout
        entry = None
        while time.time() < deadline:
            hist = json.loads(request("GET", "/history/" + urllib.parse.quote(pid), timeout=30))
            if pid in hist and hist[pid].get("outputs") is not None and hist[pid].get("status", {}).get("completed", True):
                entry = hist[pid]
                break
            if pid in hist and hist[pid].get("status", {}).get("status_str") == "error":
                die("ComfyUI báo lỗi khi chạy workflow: " + json.dumps(hist[pid]["status"], ensure_ascii=False)[:600])
            time.sleep(args.poll)
        if entry is None:
            die(f"Quá {args.timeout}s mà chưa xong. Có thể máy chậm hoặc hàng đợi dài; thử tăng --timeout.", 4)

        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        label = safe_name(args.style or "tuy-chinh")
        saved = []
        for node_id, o in entry.get("outputs", {}).items():
            for img in o.get("images", []):
                if img.get("type", "output") != "output":
                    continue
                ext = Path(img.get("filename", "")).suffix.lower()
                if ext not in IMG_EXT:
                    continue
                q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img.get("subfolder", ""), "type": "output"})
                data = request("GET", "/view?" + q, timeout=120)
                dest = out / f"{label}-{stamp}-{len(saved) + 1}{ext}"
                dest.write_bytes(data)
                saved.append(dest.name)
    except ConnError as e:
        die(str(e), 2)

    if not saved:
        die("ComfyUI chạy xong nhưng không có ảnh đầu ra (kiểm tra node SaveImage trong workflow).", 5)

    original = out / ("goc-" + safe_name(inp.name))
    if not original.exists():
        shutil.copyfile(inp, original)
    record = {
        "style": args.style, "use": use, "workflow": str(path), "prompt_id": pid, "seed": seed, "strength": strength,
        "prompt": values["PROMPT"], "negative": values["NEGATIVE"], "checkpoint": values["CHECKPOINT"],
        "comfyui": base_url(), "original": original.name, "results": saved,
        "license_note": meta.get("giay_phep_mo_hinh", ""), "created": datetime.now().isoformat(timespec="seconds"),
    }
    (out / f"{label}-{stamp}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(record, ensure_ascii=False, indent=2))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check", help="kiểm tra kết nối ComfyUI").set_defaults(fn=cmd_check)
    sub.add_parser("styles", help="liệt kê style").set_defaults(fn=cmd_styles)
    pi = sub.add_parser("inspect", help="xem các node và chỗ điền của workflow")
    pi.add_argument("--style")
    pi.add_argument("--workflow")
    pi.set_defaults(fn=cmd_inspect)
    pr = sub.add_parser("run", help="chỉnh một ảnh")
    pr.add_argument("--style")
    pr.add_argument("--workflow", help="dùng file workflow khác thay cho workflow của style")
    pr.add_argument("--use", help="ảnh dùng vào việc gì: poster, story, social, google-maps...")
    pr.add_argument("--input", required=True)
    pr.add_argument("--out", required=True)
    pr.add_argument("--prompt")
    pr.add_argument("--negative")
    pr.add_argument("--strength", type=float)
    pr.add_argument("--seed", type=int)
    pr.add_argument("--checkpoint")
    pr.add_argument("--var", action="append", help="TEN=gia_tri cho chỗ điền {{TEN}}")
    pr.add_argument("--set", action="append", help="NODE.inputs.truong=gia_tri, ghi đè trực tiếp")
    pr.add_argument("--timeout", type=int, default=300)
    pr.add_argument("--poll", type=float, default=1.5)
    pr.set_defaults(fn=cmd_run)
    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Chỉnh ảnh cho dalgom coffee bằng Pillow + OpenCV (+ rembg nếu cần tách nền). Chạy trên CPU, không cần key.

Lệnh:
  kiem-tra   kiểm tra thư viện, phông, mô hình tách nền
  phong      tải phông có dấu tiếng Việt về thư mục fonts/
  style      liệt kê style
  chay       chỉnh một ảnh theo một công thức (recipe JSON) và/hoặc style

Ví dụ:
  python3 .claude/skills/chinh-anh/scripts/chinh_anh.py chay --input anh.jpg \
      --recipe recipe.json --style ca-phe-mang-di --use story --out output/design/2026-11-13-ten

Mã thoát: 0 xong · 1 lỗi dùng · 2 thiếu thư viện · 3 chốt chặn luật (không chạy)
"""
import argparse
import json
import math
import os
import re
import shutil
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
STYLES_DIR = SKILL_DIR / "styles"
FONTS_DIR = SKILL_DIR / "fonts"
MAX_PIXELS = 60_000_000

# --- phông: tên trong công thức -> (thư mục trên google/fonts, {độ đậm: tệp}, trục biến thiên) ---
GF = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
FONT_DEFS = {
    "Be Vietnam Pro": ("bevietnampro", {400: "BeVietnamPro-Regular.ttf", 500: "BeVietnamPro-Medium.ttf", 600: "BeVietnamPro-SemiBold.ttf", 800: "BeVietnamPro-ExtraBold.ttf"}, False),
    "Baloo 2": ("baloo2", {0: "Baloo2[wght].ttf"}, True),
    "Lora": ("lora", {0: "Lora-Italic[wght].ttf"}, True),
    "Jua": ("jua", {0: "Jua-Regular.ttf"}, False),
}
FALLBACK_FONTS = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]

GRADE_LIM = {"brightness": (-0.3, 0.3), "contrast": (-0.3, 0.4), "saturation": (-0.4, 0.3), "warmth": (-0.3, 0.3), "vignette": (0.0, 0.5), "grain": (0.0, 0.15)}
HEX6 = re.compile(r"^#[0-9a-fA-F]{6}$")


def die(msg, code=1):
    print("Lỗi: " + msg, file=sys.stderr)
    sys.exit(code)


def need_libs():
    try:
        import numpy as np
        import cv2
        from PIL import Image
    except ImportError as e:
        die("Thiếu thư viện (%s). Cài bằng:\n  python3 -m pip install pillow numpy opencv-python-headless\nTách nền cần thêm: python3 -m pip install rembg onnxruntime" % e.name, 2)
    return np, cv2, Image


def clamp(v, a, b):
    return max(a, min(b, v))


def num(v, d):
    try:
        v = float(v)
        return v if math.isfinite(v) else d
    except (TypeError, ValueError):
        return d


# ----------------------------------------------------------------- công thức (recipe)
def clean_box(o, min_wh=0.004, max_area=0.35):
    if not isinstance(o, dict):
        return None
    x, y = clamp(num(o.get("x"), 0), 0, 0.995), clamp(num(o.get("y"), 0), 0, 0.995)
    w, h = min(clamp(num(o.get("w"), 0), 0, 1), 1 - x), min(clamp(num(o.get("h"), 0), 0, 1), 1 - y)
    if w < min_wh or h < min_wh or w * h > max_area:
        return None
    return {"x": x, "y": y, "w": w, "h": h}


def clean_recipe(r):
    """Đưa công thức về khoảng cho phép (giống bộ chỉnh trong trang 3D). Dữ liệu từ phiếu là dữ liệu không tin cậy."""
    r = r if isinstance(r, dict) else {}
    gin = r.get("grade") if isinstance(r.get("grade"), dict) else {}
    g = {k: clamp(num(gin.get(k), 0), lo, hi) for k, (lo, hi) in GRADE_LIM.items()}
    remove = []
    for o in (r.get("remove") if isinstance(r.get("remove"), list) else [])[:8]:
        b = clean_box(o)
        if b:
            mode = o.get("mode") if o.get("mode") in ("text", "light", "fill") else "fill"   # không ghi mode (công thức từ trang 3D): tô lại cả khung
            b.update(mode=mode, delta=clamp(num(o.get("delta"), 40), 10, 120), grow=int(clamp(num(o.get("grow"), 5), 1, 25)), radius=int(clamp(num(o.get("radius"), 4), 1, 20)), why=str(o.get("why", ""))[:80])
            remove.append(b)
    text = []
    for t in (r.get("text") if isinstance(r.get("text"), list) else [])[:12]:
        if not isinstance(t, dict) or not isinstance(t.get("text"), str) or not t["text"].strip():
            continue
        item = {
            "text": t["text"][:200], "x": clamp(num(t.get("x"), 0.5), 0, 1), "y": clamp(num(t.get("y"), 0.5), 0, 1),
            "font": t.get("font") if t.get("font") in FONT_DEFS else "Be Vietnam Pro",
            "weight": int(t["weight"]) if t.get("weight") in (400, 500, 600, 700, 800) else 600,
            "color": t["color"] if isinstance(t.get("color"), str) and HEX6.match(t["color"]) else "#302828",
            "rotate": clamp(num(t.get("rotate"), 0), -45, 45), "align": t.get("align") if t.get("align") in ("left", "center") else "left",
            "line_height": clamp(num(t.get("line_height"), 1.12), 0.9, 2.0), "opacity": clamp(num(t.get("opacity"), 0.92), 0.2, 1),
            "soft": clamp(num(t.get("soft"), 0.5), 0, 3), "shadow": bool(t.get("shadow", False)),
            "bg": t["bg"] if isinstance(t.get("bg"), str) and HEX6.match(t["bg"]) else None,
        }
        if t.get("maxw") is not None:
            item["maxw"] = clamp(num(t.get("maxw"), 1), 0.1, 1)
        if t.get("fit_w") is not None:
            item["fit_w"] = clamp(num(t.get("fit_w"), 0.1), 0.03, 1)
        else:
            item["size"] = clamp(num(t.get("size"), 0.05), 0.012, 0.2)
        text.append(item)
    bg = r.get("background") if isinstance(r.get("background"), dict) else {}
    background = {"remove": bool(bg.get("remove")), "color": bg["color"] if isinstance(bg.get("color"), str) and HEX6.match(bg["color"]) else None}
    crop = clean_box(r.get("crop"), 0.3, 1.01)
    resize = int(clamp(num((r.get("resize") or {}).get("max") if isinstance(r.get("resize"), dict) else 0, 0), 0, 6000)) or None
    return {"grade": g, "remove": remove, "text": text, "background": background, "crop": crop, "resize": resize}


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
    f = STYLES_DIR / style_id / "style.md"
    if not f.exists():
        die("Không thấy style %r. Chạy lệnh 'style' để xem danh sách." % style_id)
    meta = parse_front_matter(f)
    grade = {}
    if meta.get("grade"):
        try:
            grade = json.loads(meta["grade"])
        except ValueError:
            die("style.md của %s có dòng grade không phải JSON hợp lệ." % style_id)
    meta["_grade"] = grade if isinstance(grade, dict) else {}
    return meta


# ----------------------------------------------------------------- phông
def font_path(name, weight):
    d = FONT_DEFS[name]
    files = d[1]
    if d[2] or len(files) == 1:
        fn = next(iter(files.values()))
    else:
        w = min(files, key=lambda k: abs(k - weight))
        fn = files[w]
    p = FONTS_DIR / fn
    return p if p.exists() else None


def load_font(ImageFont, name, weight, size, warns):
    p = font_path(name, weight)
    if p:
        f = ImageFont.truetype(str(p), size)
        if FONT_DEFS[name][2]:
            try:
                f.set_variation_by_axes([weight])
            except Exception:
                pass
        return f
    for fb in FALLBACK_FONTS:
        if Path(fb).exists():
            msg = "Chưa có phông %s (chạy lệnh 'phong' để tải), tạm dùng DejaVu Sans." % name
            if msg not in warns:
                warns.append(msg)
            return ImageFont.truetype(fb, size)
    die("Không có phông nào dùng được. Chạy: python3 .claude/skills/chinh-anh/scripts/chinh_anh.py phong")


# ----------------------------------------------------------------- xử lý ảnh
def px_box(b, W, H):
    x0, y0 = int(b["x"] * W), int(b["y"] * H)
    return x0, y0, min(W, x0 + max(2, int(b["w"] * W))), min(H, y0 + max(2, int(b["h"] * H)))


def erase_regions(np, cv2, bgr, regions, warns):
    H, W = bgr.shape[:2]
    boxes = []
    for r in regions:
        x0, y0, x1, y1 = px_box(r, W, H)
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)[y0:y1, x0:x1]
        if r["mode"] == "fill":
            m = np.full(gray.shape, 255, np.uint8)
        else:
            k = max(3, (min(gray.shape) // 2) * 2 + 1)
            k = min(k, 31) | 1
            med = cv2.medianBlur(gray, k).astype(np.float32)
            g = gray.astype(np.float32)
            m = (((med - g) if r["mode"] == "text" else (g - med)) > r["delta"]).astype(np.uint8) * 255
            if r["mode"] == "light":
                # nền ở đây thường không đều (viền vật khác lọt vào khung): so với trung vị cả khung
                m |= ((g - float(np.median(g))) > r["delta"]).astype(np.uint8) * 255
            m = cv2.dilate(m, np.ones((r["grow"], r["grow"]), np.uint8))
        cover = float((m > 0).mean())
        if cover > 0.6 and r["mode"] != "fill":
            warns.append("Vùng xóa (%d,%d) bị che hơn 60%%: khung có thể quá rộng hoặc ngưỡng sai." % (x0, y0))
        if cover < 0.001:
            warns.append("Vùng xóa (%d,%d) không bắt được gì: kiểm tra lại khung hoặc đổi mode (text/light/fill)." % (x0, y0))
        mask = np.zeros(bgr.shape[:2], np.uint8)
        mask[y0:y1, x0:x1] = m
        bgr = cv2.inpaint(bgr, mask, r["radius"], cv2.INPAINT_TELEA)
        boxes.append((x0, y0, x1, y1))
    return bgr, boxes


def apply_grade(np, rgb, g):
    """Cùng công thức với bộ chỉnh trong trang 3D để kết quả khớp."""
    if not any(abs(g.get(k, 0)) > 0.001 for k in GRADE_LIM):
        return rgb
    a = rgb.astype(np.float32)
    H, W = a.shape[:2]
    br, ct, sat, wm = g["brightness"] * 255, 1 + g["contrast"], 1 + g["saturation"], g["warmth"] * 40
    a = (a + br - 128) * ct + 128
    a[..., 0] += wm
    a[..., 1] += wm * 0.25
    a[..., 2] -= wm
    lum = (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2])[..., None]
    a = lum + (a - lum) * sat
    if g["vignette"] > 0:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        t = np.hypot(xx - W / 2, yy - H / 2) / math.hypot(W / 2, H / 2)
        a *= (1 - g["vignette"] * t * t)[..., None]
    if g["grain"] > 0:
        rng = np.random.default_rng(7)
        a += (rng.random((H, W), dtype=np.float32)[..., None] * 2 - 1) * g["grain"] * 255
    return np.clip(a, 0, 255).astype(np.uint8)


_REMBG = {}


def remove_background(np, Image, rgb, color):
    try:
        from rembg import remove, new_session
    except ImportError:
        die("Tách nền cần rembg: python3 -m pip install rembg onnxruntime", 2)
    if "s" not in _REMBG:
        _REMBG["s"] = new_session("u2net")
    cut = remove(Image.fromarray(rgb), session=_REMBG["s"])
    if color:
        bg = Image.new("RGBA", cut.size, tuple(int(color[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
        bg.alpha_composite(cut)
        return bg.convert("RGB"), False
    return cut, True


def draw_texts(np, cv2, Image, ImageDraw, ImageFont, ImageFilter, img, texts, warns):
    W, H = img.size
    boxes = []
    S = 4
    for t in texts:
        lines = t["text"].split("\n")
        probe = load_font(ImageFont, t["font"], t["weight"], 100, warns)
        wrap_px = None
        if "fit_w" in t:
            size = int(100 * (t["fit_w"] * W * S) / max(1.0, max(probe.getlength(l) for l in lines)))
        else:
            size = int(t["size"] * H * S)
        size = max(8, size)
        f = load_font(ImageFont, t["font"], t["weight"], size, warns)
        if "maxw" in t:                                          # tự xuống dòng khi dài hơn maxw x chiều rộng ảnh
            lines = [ln for par in lines for ln in wrap_words(f, par, t["maxw"] * W * S)]
        step = int(size * t["line_height"])
        wl = int(max(f.getlength(l) for l in lines)) + 2 * size // 2
        hl = step * len(lines) + size
        pad = size // 4
        layer = Image.new("RGBA", (wl, hl), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        rgb = tuple(int(t["color"][i:i + 2], 16) for i in (1, 3, 5))
        if t["bg"]:
            bgc = tuple(int(t["bg"][i:i + 2], 16) for i in (1, 3, 5))
            d.rounded_rectangle((0, 0, wl - 1, hl - 1), radius=size // 3, fill=bgc + (255,))
        maxw = max(f.getlength(l) for l in lines)
        for i, l in enumerate(lines):
            x = pad if t["align"] == "left" else pad + (maxw - f.getlength(l)) / 2
            d.text((x, pad + i * step), l, font=f, fill=rgb + (int(255 * t["opacity"]),))
        if t["shadow"]:
            sh = layer.filter(ImageFilter.GaussianBlur(size * 0.04))
            sh = Image.merge("RGBA", (Image.new("L", sh.size, 0),) * 3 + (sh.split()[3].point(lambda v: int(v * 0.35)),))
            layer = Image.alpha_composite(sh, layer)
        layer = layer.resize((max(1, wl // S), max(1, hl // S)), Image.LANCZOS)
        if t["soft"] > 0:
            layer = layer.filter(ImageFilter.GaussianBlur(t["soft"]))
        if abs(t["rotate"]) > 0.01:
            layer = layer.rotate(-t["rotate"], expand=True, resample=Image.BICUBIC)   # rotate dương = xoay theo chiều kim đồng hồ
        ox, oy = int(t["x"] * W - layer.width / 2), int(t["y"] * H - layer.height / 2)
        paste_clipped(img, layer, ox, oy)
        boxes.append((max(0, ox), max(0, oy), min(W, ox + layer.width), min(H, oy + layer.height)))
    return boxes


def wrap_words(f, par, max_px):
    out, line = [], ""
    for wd in par.split():
        t = (line + " " + wd) if line else wd
        if line and f.getlength(t) > max_px:
            out.append(line)
            line = wd
        else:
            line = t
    out.append(line)
    return out


def paste_clipped(img, layer, ox, oy):
    W, H = img.size
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(W, ox + layer.width), min(H, oy + layer.height)
    if x1 <= x0 or y1 <= y0:
        return
    img.alpha_composite(layer.crop((x0 - ox, y0 - oy, x1 - ox, y1 - oy)), (x0, y0))


def make_compare(Image, before, after, regions, out_dir):
    """so-sanh.png: trước | sau. vung-sua.png: từng vùng đã sửa, trước ở trên, sau ở dưới."""
    def fit(im, h):
        s = min(1.0, h / im.height)
        return im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    a, b = fit(before.convert("RGB"), 1100), fit(after.convert("RGB"), 1100)
    sheet = Image.new("RGB", (a.width + b.width + 12, max(a.height, b.height)), (24, 18, 30))
    sheet.paste(a, (0, 0))
    sheet.paste(b, (a.width + 12, 0))
    sheet.save(out_dir / "so-sanh.png")
    if not regions:
        return
    merged = []                                  # gộp các khung chồng nhau (vùng xóa và chữ đặt lên cùng một thẻ)
    for b in regions:
        b = list(b)
        for m in merged:
            ix, iy = min(b[2], m[2]) - max(b[0], m[0]), min(b[3], m[3]) - max(b[1], m[1])
            small = min((b[2] - b[0]) * (b[3] - b[1]), (m[2] - m[0]) * (m[3] - m[1]))
            if ix > 0 and iy > 0 and ix * iy > 0.3 * small:
                m[:] = [min(b[0], m[0]), min(b[1], m[1]), max(b[2], m[2]), max(b[3], m[3])]
                break
        else:
            merged.append(b)
    tiles = []
    for (x0, y0, x1, y1) in merged[:12]:
        mx, my = int((x1 - x0) * 0.3) + 8, int((y1 - y0) * 0.3) + 8
        box = (max(0, x0 - mx), max(0, y0 - my), min(after.width, x1 + mx), min(after.height, y1 + my))
        s = min(3.0, 360 / max(1, box[2] - box[0]), 300 / max(1, box[3] - box[1]))
        size = (max(1, int((box[2] - box[0]) * s)), max(1, int((box[3] - box[1]) * s)))
        t = Image.new("RGB", (size[0], size[1] * 2 + 6), (24, 18, 30))
        t.paste(before.convert("RGB").crop(box).resize(size, Image.LANCZOS), (0, 0))
        t.paste(after.convert("RGB").crop(box).resize(size, Image.LANCZOS), (0, size[1] + 6))
        tiles.append(t)
    cols = min(3, len(tiles))
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    rw = max(sum(t.width + 8 for t in row) for row in rows)
    rh = sum(max(t.height for t in row) + 8 for row in rows)
    grid = Image.new("RGB", (rw, rh), (24, 18, 30))
    y = 0
    for row in rows:
        x = 0
        for t in row:
            grid.paste(t, (x, y))
            x += t.width + 8
        y += max(t.height for t in row) + 8
    grid.save(out_dir / "vung-sua.png")


# ----------------------------------------------------------------- lệnh
def cmd_kiem_tra(args):
    ok = True
    for mod, label in (("PIL", "Pillow"), ("numpy", "numpy"), ("cv2", "OpenCV"), ("rembg", "rembg (tách nền, tùy chọn)")):
        try:
            m = __import__(mod)
            print("  ok   %-26s %s" % (label, getattr(m, "__version__", getattr(m, "VERSION", ""))))
        except ImportError:
            print("  thiếu %-26s" % label)
            if "tùy chọn" not in label:
                ok = False
    print("Phông (thư mục %s):" % FONTS_DIR)
    for name in FONT_DEFS:
        have = [fn for fn in FONT_DEFS[name][1].values() if (FONTS_DIR / fn).exists()]
        print("  %-16s %s" % (name, "đủ" if len(have) == len(FONT_DEFS[name][1]) else ("thiếu (%d/%d tệp)" % (len(have), len(FONT_DEFS[name][1])))))
    if not ok:
        print("\nCài: python3 -m pip install pillow numpy opencv-python-headless   (tách nền: thêm rembg onnxruntime)")
        sys.exit(2)
    print("\nThư viện đủ. Thiếu phông thì chạy lệnh 'phong'.")


def cmd_phong(args):
    FONTS_DIR.mkdir(exist_ok=True)
    for name, (folder, files, _) in FONT_DEFS.items():
        for fn in files.values():
            dest = FONTS_DIR / fn
            if dest.exists():
                continue
            url = GF + folder + "/" + urllib.request.quote(fn)
            try:
                with urllib.request.urlopen(url, timeout=60) as r:
                    data = r.read()
                if len(data) < 10_000:
                    raise ValueError("tệp quá nhỏ")
                dest.write_bytes(data)
                print("  đã tải %s (%d KB)" % (fn, len(data) // 1024))
            except Exception as e:
                print("  KHÔNG tải được %s: %s" % (fn, e), file=sys.stderr)
    print("Xong. Các phông thuộc giấy phép SIL OFL (xem github.com/google/fonts).")


def cmd_style(args):
    rows = []
    for d in sorted(STYLES_DIR.iterdir()) if STYLES_DIR.exists() else []:
        f = d / "style.md"
        if d.is_dir() and f.exists():
            m = parse_front_matter(f)
            rows.append((d.name, m.get("ten", d.name), m.get("dung_cho", "-"), m.get("khong_dung_cho", "-")))
    if not rows:
        print("Chưa có style nào.")
        return
    print("%-22s%-44s%-26s%s" % ("Mã", "Tên", "Dùng cho", "Không dùng cho"))
    for r in rows:
        print("%-22s%-44s%-26s%s" % (r[0], r[1][:42], r[2][:24], r[3]))
    print("\nMã bắt đầu bằng _ là mẫu để sao chép, không dùng thật.")


def cmd_chay(args):
    np, cv2, Image = need_libs()
    from PIL import ImageDraw, ImageFont, ImageFilter, ImageOps
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    src = Path(args.input)
    if not src.is_file():
        die("Không thấy ảnh: %s" % src)
    use = (args.use or "").lower()
    style = load_style(args.style) if args.style else None
    # chốt chặn luật
    if use == "google-maps":
        die("Ảnh hồ sơ Google Maps phải là ảnh thật của quán: không chỉnh bằng công cụ này. Chỉ chỉnh sáng và màu nhẹ ở ứng dụng ảnh thông thường.", 3)
    if style and use and use in as_list(style.get("khong_dung_cho")):
        die("Style %s không dùng cho %r (khong_dung_cho trong style.md)." % (args.style, use), 3)
    if style and use and as_list(style.get("dung_cho")) and use not in as_list(style.get("dung_cho")):
        die("Style %s chỉ dùng cho: %s." % (args.style, style.get("dung_cho")), 3)
    raw = {}
    if args.recipe:
        try:
            raw = json.loads(Path(args.recipe).read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            die("Không đọc được công thức %s: %s" % (args.recipe, e))
    if style and not (isinstance(raw.get("grade"), dict)):
        raw["grade"] = style["_grade"]
    for kv in args.grade or []:
        k, _, v = kv.partition("=")
        if k not in GRADE_LIM:
            die("Tham số màu không có: %s (có: %s)" % (k, ", ".join(GRADE_LIM)))
        raw.setdefault("grade", {})[k] = num(v, 0)
    if args.tach_nen:
        raw["background"] = {"remove": True, "color": args.mau_nen}
    recipe = clean_recipe(raw)
    warns = []

    out_dir = Path(args.out) if args.out else Path("output/design") / (date.today().isoformat() + "-" + re.sub(r"[^a-z0-9]+", "-", src.stem.lower()).strip("-")[:40])
    out_dir.mkdir(parents=True, exist_ok=True)
    if src.resolve().parent == out_dir.resolve() and src.name.startswith("goc-"):
        goc = src                                                # ảnh nguồn đã là bản gốc nằm sẵn trong thư mục kết quả
    else:
        goc = out_dir / (src.name if src.name.startswith("goc-") else "goc-" + src.name)   # không lặp tiền tố goc-
        if not goc.exists():
            shutil.copy2(src, goc)                               # luôn giữ ảnh gốc, không ghi đè
    n = 1
    while True:
        name = "ket-qua" + ("" if n == 1 else "-%d" % n)
        if not any(out_dir.glob(name + ".*")):
            break
        n += 1

    t0 = time.time()
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    before = im.copy()
    bgr = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    bgr, boxes = erase_regions(np, cv2, bgr, recipe["remove"], warns)
    rgb = apply_grade(np, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), recipe["grade"])
    transparent = False
    if recipe["background"]["remove"]:
        res, transparent = remove_background(np, Image, rgb, recipe["background"]["color"])
        img = res.convert("RGBA")
        warns.append("Tách nền bằng rembg: xem kỹ viền món và thẻ, có thể bị cắt hoặc răng cưa.")
    else:
        img = Image.fromarray(rgb).convert("RGBA")
    boxes += draw_texts(np, cv2, Image, ImageDraw, ImageFont, ImageFilter, img, recipe["text"], warns)
    if recipe["crop"]:
        c = recipe["crop"]
        x0, y0, x1, y1 = px_box(c, img.width, img.height)
        img = img.crop((x0, y0, x1, y1))
        before = before.crop((x0, y0, x1, y1))
        boxes = [(max(0, a - x0), max(0, b - y0), min(x1 - x0, c2 - x0), min(y1 - y0, d - y0)) for a, b, c2, d in boxes]
    if recipe["resize"]:
        s = recipe["resize"] / max(img.size)
        if s < 1:
            img = img.resize((int(img.width * s), int(img.height * s)), Image.LANCZOS)
            before = before.resize(img.size, Image.LANCZOS)
            boxes = [tuple(int(v * s) for v in b) for b in boxes]
    if transparent:
        dest = out_dir / (name + ".png")
        img.save(dest)
    else:
        dest = out_dir / (name + ".jpg")
        img.convert("RGB").save(dest, quality=args.quality, subsampling=0)
    shown = Image.new("RGB", img.size, (243, 233, 220))
    shown.paste(img, mask=img.split()[3])
    make_compare(Image, before.resize(img.size) if before.size != img.size else before, shown, boxes, out_dir)
    note = {
        "ngay": date.today().isoformat(), "anh_goc": src.name, "kich_thuoc_goc": list(Image.open(src).size), "dung_cho": use or None,
        "style": args.style, "cong_thuc": recipe, "canh_bao": warns, "mat": "%.1fs" % (time.time() - t0),
        "cong_cu": {"Pillow": Image.__version__ if hasattr(Image, "__version__") else "", "OpenCV": cv2.__version__, "numpy": np.__version__},
        "luu_y": "Ảnh đã chỉnh bằng công cụ thông thường (không phải AI tạo sinh). Chữ do người đặt, kiểm tra lại dấu tiếng Việt.",
    }
    (out_dir / ("ghi-chu.json" if name == "ket-qua" else "ghi-chu-%s.json" % name)).write_text(json.dumps(note, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Ảnh gốc  : %s" % goc)
    print("Kết quả  : %s" % dest)
    print("So sánh  : %s" % (out_dir / "so-sanh.png"))
    if boxes:
        print("Vùng sửa : %s" % (out_dir / "vung-sua.png"))
    print("Ghi chú  : %s" % (out_dir / "ghi-chu.json"))
    for w in warns:
        print("Cảnh báo : " + w)
    if recipe["remove"]:
        print("Nhắc     : chỉ xóa dấu, vết trên ảnh của quán; không xóa watermark hay tên người chụp khác.")


def main():
    p = argparse.ArgumentParser(description="Chỉnh ảnh dalgom coffee bằng Pillow + OpenCV (+ rembg).")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("kiem-tra", help="kiểm tra thư viện và phông").set_defaults(fn=cmd_kiem_tra)
    sub.add_parser("phong", help="tải phông có dấu tiếng Việt").set_defaults(fn=cmd_phong)
    sub.add_parser("style", help="liệt kê style").set_defaults(fn=cmd_style)
    r = sub.add_parser("chay", help="chỉnh một ảnh")
    r.add_argument("--input", required=True)
    r.add_argument("--out", help="thư mục kết quả (mặc định output/design/<ngày>-<tên ảnh>)")
    r.add_argument("--recipe", help="tệp công thức JSON (xem references/cong-thuc.md)")
    r.add_argument("--style")
    r.add_argument("--use", help="ảnh dùng vào việc gì: poster, story, social... (google-maps bị chặn)")
    r.add_argument("--grade", action="append", metavar="TEN=GIATRI", help="ghi đè một tham số màu, ví dụ warmth=0.1")
    r.add_argument("--tach-nen", action="store_true", help="tách nền bằng rembg")
    r.add_argument("--mau-nen", help="màu nền thay vào, dạng #rrggbb (bỏ trống = PNG trong suốt)")
    r.add_argument("--quality", type=int, default=93)
    r.set_defaults(fn=cmd_chay)
    a = p.parse_args()
    if getattr(a, "mau_nen", None) and not HEX6.match(a.mau_nen):
        die("--mau-nen phải dạng #rrggbb")
    a.fn(a)


if __name__ == "__main__":
    main()

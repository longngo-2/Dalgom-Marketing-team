#!/usr/bin/env python3
"""Dựng trang xem output của phòng Marketing dalgom coffee.

Đọc mọi file .md và .csv trong thư mục output/, rồi ghi trang HTML tự chứa
(không cần máy chủ) để chủ quán lọc, đọc và sao chép nội dung dễ hơn.

Dùng:
    python3 scripts/build_output_ui.py                      # ghi output/index.html (mở được trực tiếp)
    python3 scripts/build_output_ui.py --fragment PATH      # ghi thêm bản không có khung <html>, để đăng thành Artifact

Chỉ dùng thư viện chuẩn của Python. Mỗi file nên có front matter, xem output/README.md.
"""
import argparse
import csv
import datetime
import io
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "output"
TEMPLATE = Path(__file__).resolve().parent / "output_ui_template.html"
# Trang văn phòng 3D đã đăng (nút chuyển trang). Đổi ở đây nếu trang đó được đăng sang đường dẫn mới.
OFFICE_URL = "https://claude.ai/artifact/V7WBpvo646C9b4PLLssWsY"

# key thư mục, nhãn, lệnh tạo, Gấu phụ trách mặc định, màu chấm
TYPES = [
    ("posts", "Bài đăng", "/viet-bai", "Gấu Viết", "#2f8f80"),
    ("plans", "Kế hoạch", "/ke-hoach-thang", "Gấu Trưởng", "#c98a1c"),
    ("events", "Sự kiện", "/len-su-kien", "Gấu Esport, Gấu K-pop", "#d9573c"),
    ("maps", "Google Maps", "/google-maps", "Gấu Trực Page", "#3f78c9"),
    ("community", "Cộng đồng", "/tra-loi-binh-luan", "Gấu Trực Page", "#5b8fd6"),
    ("reports", "Báo cáo", "/bao-cao-tuan", "Gấu Số", "#6f9a3a"),
    ("ads", "Quảng cáo", "nhờ Gấu Ads", "Gấu Ads", "#8db24a"),
    ("design", "Thiết kế", "nhờ Gấu Họa", "Gấu Họa", "#1f7d70"),
    ("crisis", "Khủng hoảng", "/xu-ly-khung-hoang", "Gấu Trưởng", "#9b6bd6"),
]
STATUS = [
    ("nhap", "Nháp"),
    ("cho-duyet", "Chờ duyệt"),
    ("da-duyet", "Đã duyệt"),
    ("da-dang", "Đã đăng"),
    ("mau", "Ví dụ"),
]
TYPE_KEYS = {t[0] for t in TYPES}
STATUS_KEYS = {s[0] for s in STATUS}
SKIP_NAMES = {"README.md", "index.html"}


def strip_marks(text: str) -> str:
    text = unicodedata.normalize("NFD", text)
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


def slug(text: str) -> str:
    text = strip_marks(text).replace("đ", "d").replace("Đ", "d").lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "muc"


def parse_front_matter(raw: str):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?", raw, re.S)
    if not m:
        return {}, raw
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line and not line.lstrip().startswith("#"):
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip().strip('"').strip("'")
    return meta, raw[m.end():]


def has_upper_run(s: str) -> bool:
    run = 0
    for c in s:
        if c.isalpha() and c.isupper():
            run += 1
            if run >= 2:
                return True
        else:
            run = 0
    return False


def count_placeholders(body: str) -> int:
    """Đếm chỗ trống dạng [GIÁ], [CẦN XÁC NHẬN]. Không đếm link [chữ](url) hay ô tích [ ]."""
    n = 0
    for m in re.finditer(r"\[([^\]\n]{1,80})\](?!\()", body):
        if has_upper_run(m.group(1)):
            n += 1
    return n


def plain(text: str) -> str:
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[*_>#|]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def make_summary(body: str) -> str:
    for line in body.splitlines():
        s = line.strip()
        if not s or s.startswith(("#", "```", "|", "---", "- [")):
            continue
        s = plain(re.sub(r"^([-*+]|\d+[.)])\s+", "", s))
        if len(s) >= 8:
            return s[:160]
    return ""


def csv_to_markdown(raw: str) -> str:
    rows = list(csv.reader(io.StringIO(raw)))
    rows = [r for r in rows if any(c.strip() for c in r)]
    if not rows:
        return ""
    width = max(len(r) for r in rows)
    rows = [r + [""] * (width - len(r)) for r in rows]
    esc = lambda c: c.replace("|", "\\|").strip()
    lines = ["| " + " | ".join(esc(c) for c in rows[0]) + " |", "|" + "---|" * width]
    lines += ["| " + " | ".join(esc(c) for c in r) + " |" for r in rows[1:]]
    return "\n".join(lines)


def load_item(path: Path):
    rel = path.relative_to(OUT)
    folder = rel.parts[0] if len(rel.parts) > 1 else ""
    raw = path.read_text(encoding="utf-8", errors="replace")
    is_csv = path.suffix.lower() == ".csv"

    if is_csv:
        # dòng đầu dạng "# title: ..." là thông tin mô tả, không phải dữ liệu bảng
        lines = raw.splitlines()
        meta = {}
        while lines and lines[0].lstrip().startswith("#") and ":" in lines[0]:
            k, v = lines.pop(0).lstrip("# ").split(":", 1)
            meta[k.strip().lower()] = v.strip()
        raw = "\n".join(lines)
        body = csv_to_markdown(raw)
        n_rows = max(0, body.count("\n") - 1)
    else:
        meta, body = parse_front_matter(raw)

    title = meta.get("title", "")
    if not title:
        m = re.match(r"^\s*#\s+(.+)$", body, re.M)
        title = plain(m.group(1)) if m else path.stem.replace("-", " ")
    # bỏ dòng "# Tiêu đề" đầu bài nếu trùng tiêu đề, vì trang đã hiển thị tiêu đề
    body = re.sub(r"^\s*#\s+.+\n", "", body, count=1) if re.match(r"^\s*#\s+", body) else body
    body = body.strip("\n")

    type_key = meta.get("type", folder)
    if type_key not in TYPE_KEYS:
        type_key = folder if folder in TYPE_KEYS else "posts"
    tdef = next(t for t in TYPES if t[0] == type_key)

    status = meta.get("status") or ("mau" if "vi-du" in path.name else "nhap")
    if status not in STATUS_KEYS:
        status = "nhap"

    date = meta.get("date", "")
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", date):
        m = re.match(r"^(\d{4}-\d{2}(?:-\d{2})?)(?=-|\.)", path.name)
        date = m.group(1) if m else ""

    summary = meta.get("summary") or (f"Bảng {n_rows} dòng" if is_csv else make_summary(body))
    return {
        "id": type_key + "-" + slug(path.stem),
        "path": "output/" + rel.as_posix(),
        "title": title,
        "type": type_key,
        "status": status,
        "date": date,
        "channel": meta.get("channel", ""),
        "agent": meta.get("agent", tdef[3]),
        "summary": summary,
        "ph": count_placeholders(body),
        "body": body,
        "raw": raw if is_csv else f"# {title}\n\n{body}\n",
    }


def collect():
    items = []
    if OUT.exists():
        for p in sorted(OUT.rglob("*")):
            if (
                p.is_file()
                and p.suffix.lower() in (".md", ".csv")
                and p.name not in SKIP_NAMES
                and not any(part.startswith(".") for part in p.relative_to(OUT).parts)
            ):
                items.append(load_item(p))
    # id duy nhất
    seen = {}
    for it in items:
        base = it["id"]
        seen[base] = seen.get(base, 0) + 1
        if seen[base] > 1:
            it["id"] = f"{base}-{seen[base]}"
    items.sort(key=lambda i: (i["date"] or "0000-00-00", i["title"]), reverse=True)
    return items


def render(items, fragment_only=False):
    data = {
        "generated": datetime.date.today().isoformat(),
        "types": [{"key": k, "label": l, "command": c, "agent": a, "color": col} for k, l, c, a, col in TYPES],
        "status": [{"key": k, "label": l} for k, l in STATUS],
        "items": items,
    }
    blob = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    fragment = TEMPLATE.read_text(encoding="utf-8").replace("__OFFICE_URL__", OFFICE_URL).replace("__DATA__", blob)
    if fragment_only:
        return fragment
    return (
        '<!doctype html>\n<html lang="vi">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        "<style>:root{color-scheme:light}body{margin:0}[hidden]{display:none!important}</style>\n"
        "</head>\n<body>\n" + fragment + "\n</body>\n</html>\n"
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fragment", metavar="PATH", help="ghi thêm bản không có khung <html> (để đăng Artifact)")
    ap.add_argument("--dir", metavar="PATH", help="thư mục output khác (để thử), mặc định output/")
    args = ap.parse_args()
    global OUT
    if args.dir:
        OUT = Path(args.dir).resolve()

    items = collect()
    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(render(items), encoding="utf-8")
    if args.fragment:
        Path(args.fragment).write_text(render(items, fragment_only=True), encoding="utf-8")

    real = [i for i in items if i["status"] != "mau"]
    print(f"Đã dựng output/index.html: {len(items)} tệp ({len(items) - len(real)} bản ví dụ).")
    for key, label, *_ in TYPES:
        n = sum(1 for i in real if i["type"] == key)
        if n:
            print(f"  {label}: {n}")
    print(f"  Chờ duyệt: {sum(1 for i in real if i['status'] == 'cho-duyet')}")
    print(f"  Chỗ cần điền: {sum(i['ph'] for i in real)} (trong {sum(1 for i in real if i['ph'])} tệp)")
    if args.fragment:
        print(f"Đã ghi bản Artifact: {args.fragment}")


if __name__ == "__main__":
    sys.exit(main())

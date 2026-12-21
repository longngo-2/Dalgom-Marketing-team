"""Bounded, local Gấu adaptations of five upstream development workflows."""
import re
import unicodedata

# The working rules are original, project-specific adaptations, not upstream
# plugins, scripts, or executable instructions. Nothing is loaded over the network.
PACKS = {
    "ponytail": ("Ponytail", "https://github.com/DietrichGebert/ponytail",
        "Chọn cách nhỏ nhất đủ giải quyết. Không lặp ý, không hỏi kiểu Q&A nếu có thể tiến hành với giả định an toàn. Khi người dùng muốn báo cáo sâu, giữ đủ số, nguồn và cách kiểm chứng."),
    "ui-ux-pro-max": ("UI UX Pro Max", "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill",
        "Giữ nhận diện và thao tác đã duyệt. Với web, xét trước bản màn hình nhỏ: thứ bậc, tương phản, nút chạm, bàn phím, trạng thái tải/lỗi/rỗng và chữ Việt. Nêu rõ một thay đổi bố cục và cách thử trên điện thoại lẫn máy tính. Với poster, giữ góc chụp, font, logo và giá đã chốt; chỉ đổi phần được yêu cầu."),
    "graphify": ("Graphify", "https://github.com/safishamsi/graphify",
        "Trước khi đề xuất sửa web, xác định điểm vào, luồng dữ liệu, phần phụ thuộc và chỗ kiểm thử. Dùng bản đồ mã công khai bên dưới; chưa đọc thì không nhận đã quét. Không tìm qua kho mật khẩu, cấu hình riêng, hóa đơn hay dữ liệu khách."),
    "agent-skills": ("Agent Skills", "https://github.com/addyosmani/agent-skills",
        "Tách dữ kiện, giả định và tiêu chí đạt; chọn phạm vi nhỏ, kiểm bằng số liệu hoặc phép thử phù hợp. Báo quán: đối chiếu kỳ, phân biệt số đơn với tiền/đơn; nêu hành động, chỉ số và lúc xem lại. Không điền số thiếu."),
    "superpowers": ("Superpowers", "https://github.com/obra/superpowers",
        "Với lỗi, chỉ ra hiện tượng tái hiện, bằng chứng nguyên nhân và điểm kiểm tra sau sửa. Với tính năng nhiều bước, xác định tiêu chí đạt, thứ tự thực hiện và kiểm hồi quy. Không tự nhận có quyền chỉnh, đã test, hay đã triển khai khi chỉ tư vấn."),
}

# Read-only map of verified source files in this project. Available to the model
# only for engineering questions; no filesystem input or generic graph runner.
_GRAPH = (
    "Hỏi Gấu: web → app.py:/api/agents/ask → dalgom_agents.py → cloudflare_ai.py. "
    "Báo/FABi: web/paper.js → app.py → fabi_reports.py. "
    "Gấu Dot chuyển yêu cầu: app.py → relay_web.py → relay_store.py. "
    "Bảng cost: web/cost.js → web/cost-core.js; giá nội bộ ở /api/recipes/prices."
)


def _fold(value):
    return " ".join("".join(c for c in unicodedata.normalize(
        "NFD", value.lower().replace("đ", "d"))
        if not unicodedata.combining(c)).split())


def _has(value, terms):
    return bool(re.search(r"\b(?:" + terms + r")\b", value))


def active_workflows(role, question):
    q = _fold(question)
    ui = _has(q, r"ui|ux|giao dien|bo cuc|responsive|layout|accessibility|mobile|iphone|poster|font|thiet ke|lap trang")
    dev = _has(q, r"webapp|ma nguon|code|api|deploy|render|frontend|backend|kien truc|github|refactor|kiem thu|debug|bug|sua loi")
    analysis = _has(q, r"doanh thu|gia von|fabi|so sanh|phan tich|bao cao|thi nghiem|thu nghiem|xu huong|tang khach|de xuat")
    process = _has(q, r"ke hoach|kiem tra|kiem thu|debug|loi|bi do|sua|trien khai")
    out = ["ponytail"]
    if ui or role == "hoa":
        out.append("ui-ux-pro-max")
    if dev:
        out.append("graphify")
    if analysis or (dev and not ui):
        out.append("agent-skills")
    if dev or process or role == "kiem":
        out.append("superpowers")
    return tuple(out)


def workflow_prompt(role, question):
    active = active_workflows(role, question)
    blocks = [PACKS[k][0] + ": " + PACKS[k][2] for k in active]
    if "graphify" in active:
        blocks.append("Bản đồ tĩnh đã đối chiếu: " + _GRAPH)
    return "\n".join(blocks)


def workflow_catalog():
    return [{"id": k, "name": v[0], "upstream": v[1]} for k, v in PACKS.items()]

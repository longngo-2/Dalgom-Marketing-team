---
name: chinh-anh
description: "Chỉnh ảnh bằng ComfyUI theo style của dalgom coffee, do Gấu Họa phụ trách: kiểm tra kết nối ComfyUI, xem và thêm style, chỉnh ảnh cho poster, story, bài đăng mạng xã hội. Dùng khi người dùng gõ /chinh-anh hoặc muốn chỉnh màu, đổi style, làm đẹp ảnh."
---

# /chinh-anh

Gọi ComfyUI (chạy trên máy có card đồ họa) để chỉnh ảnh theo **style** của quán. Mỗi style là một thư mục trong `styles/`: bạn thêm style mới bằng cách thêm một thư mục.

## Yêu cầu của người dùng

$ARGUMENTS

## Phân công

**Gấu Họa (`gau-hoa`) là chủ của skill này.** Gấu Họa chạy toàn bộ quy trình; Gấu Kiểm Duyệt duyệt kết quả; chủ quán chọn ảnh và tự đăng.

## Chế độ

Từ đầu tiên của yêu cầu chọn chế độ, không có thì mặc định `chay`.

| Chế độ | Việc |
|---|---|
| `kiem-tra` | Kiểm tra kết nối ComfyUI và card đồ họa |
| `style` | Xem danh sách style, hoặc thêm style mới (xem `styles/README.md`) |
| `chay` | Chỉnh một ảnh theo một style |

## Nơi chạy ComfyUI

Script `scripts/comfy_run.py` đọc địa chỉ từ biến môi trường `COMFYUI_URL` (mặc định `http://127.0.0.1:8188`) và khóa từ `COMFYUI_API_KEY` nếu máy chủ cần. **Không ghi khóa vào file trong repo.**

- **Máy của chủ quán** (Claude Code chạy trên máy có card đồ họa): dùng địa chỉ mặc định.
- **Máy chủ thuê**: đặt `COMFYUI_URL` là địa chỉ đó. Từ phiên cloud thì cần mở mạng cho địa chỉ này và nhập khóa qua form bảo mật của phiên, không dán vào chat.
- **Phiên cloud không gọi được vào máy cá nhân**, và môi trường cloud không có card đồ họa nên không tự chạy ComfyUI được.

Chưa biết ComfyUI chạy ở đâu thì hỏi chủ quán và ghi vào `brand/facts.md`.

## Quy trình `chay` (Gấu Họa)

1. **Hỏi một lần, gom hết câu hỏi:** ảnh nào (đường dẫn), style nào (hoặc mô tả style), ảnh dùng vào việc gì (`poster`, `story`, `social`…).
2. **Kiểm tra luật trước khi chạy:**
   - Ảnh hồ sơ **Google Maps** phải là ảnh thật: **dừng**, đề nghị chỉ chỉnh sáng và màu nhẹ ngoài ComfyUI.
   - Ảnh có logo T1, Riot, LCK, ảnh tuyển thủ hay idol: **dừng**.
   - Ảnh món ăn để bán: dùng độ mạnh thấp, giữ đúng món, không thêm bớt hay đổi món.
3. **Kiểm tra kết nối:**
   ```bash
   python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py check
   ```
   Không kết nối được thì chuyển sang **chế độ brief**: soạn brief gồm style, prompt, thông số và lệnh để chủ quán tự chạy, lưu vào `output/design/`. Ghi rõ **chưa chỉnh ảnh nào**, không giả vờ đã chỉnh.
4. **Style mới hoặc workflow vừa đổi:** chạy `inspect --style <ma>`, báo chủ quán nếu có node ngoài danh sách cơ bản.
5. **Chỉnh ảnh.** Mặc định tạo **3 biến thể** (đổi hạt giống `--seed`, có thể đổi `--strength`) để chủ quán chọn:
   ```bash
   python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py run --style <ma> --use <viec> \
     --input <anh> --out output/design/YYYY-MM-DD-<slug> --seed 1
   ```
   Script lưu ảnh kết quả, **ảnh gốc** (`goc-…`) và file ghi thông số (`.json`) vào thư mục `--out`.
6. **Ghi kết quả** vào `output/design/YYYY-MM-DD-<slug>.md`, front matter `type: design`, `status: nhap`, `agent: Gấu Họa`. Nội dung: ảnh gốc, các ảnh kết quả, style, thông số, **giấy phép mô hình** (lấy từ `style.md`), dòng ghi chú "ảnh đã chỉnh bằng AI".
7. **`gau-kiem-duyet` duyệt**: đúng luật bản quyền và Google Maps, không logo hay mặt người thật, món ăn không bị đổi.
8. **Báo chủ quán:** đường dẫn các ảnh, ảnh nào nên chọn và vì sao. Chủ quán tự chọn và đăng. Trang `/xem-output` chỉ đọc file `.md` và `.csv` nên chưa hiện ảnh, chỉ hiện phần ghi chú.

## Luật bắt buộc
- Script **từ chối** chạy khi `--use google-maps` (trừ style khai báo riêng) hoặc việc dùng nằm trong `khong_dung_cho` của style. Không tìm cách lách.
- **Luôn giữ ảnh gốc.** Không ghi đè.
- Không tạo hay chỉnh logo đội, Riot, LCK, mặt tuyển thủ, idol. Không viết "official" hay "tài trợ".
- Chỉ chạy workflow chủ quán đã xem và tin cậy. Node bổ sung (custom node) chạy mã trên máy chủ ComfyUI.
- **Giấy phép mô hình AI khác giấy phép ComfyUI.** Trước khi dùng cho quảng cáo, kiểm tra mô hình có cho phép dùng thương mại không và ghi vào `style.md`.
- Ảnh đã chỉnh bằng AI luôn có ghi chú trong file kết quả.

## Giới hạn hiện tại
- Script mới được thử với một máy chủ ComfyUI **giả** (kiểm tra gửi workflow, điền chỗ trống, tải ảnh về, các chốt chặn). **Chưa chạy thử trên ComfyUI thật.** Workflow cơ bản `workflows/img2img-co-ban.api.json` dựng từ node chuẩn và cần chạy thử một lần với mô hình thật của bạn.
- Chưa có style thật nào, chỉ có mẫu `_mau`. Cần bạn đưa style vào.

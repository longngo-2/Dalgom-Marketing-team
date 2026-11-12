# Thư viện style

Mỗi thư mục con là một style. Thư mục bắt đầu bằng `_` là mẫu, không chạy thật.

## Thêm một style

1. **Sao chép** `_mau/` thành `styles/<ma-style>/` (mã chỉ gồm chữ không dấu, số, gạch ngang). Ví dụ `styles/am-do-do/`.
2. **Sửa `style.md`** (phần giữa hai dòng `---`):

   | Trường | Ý nghĩa |
   |---|---|
   | `ten` | Tên hiển thị |
   | `workflow` | `co-ban` (dùng workflow có sẵn) hoặc tên file workflow trong thư mục style, ví dụ `workflow.api.json` |
   | `checkpoint` | Tên file mô hình trong ComfyUI (chỉ cần với workflow `co-ban`) |
   | `prompt`, `negative` | Mô tả style bằng tiếng Anh, và những thứ cần tránh |
   | `strength` | 0,2 đến 0,4 giữ gần ảnh gốc; 0,6 trở lên thay đổi mạnh |
   | `dung_cho` | Danh sách việc dùng được: `poster, story, social…` |
   | `khong_dung_cho` | Việc không dùng: luôn có `google-maps` |
   | `giay_phep_mo_hinh` | Mô hình và LoRA dùng trong style, có được dùng thương mại không |

   Chỗ còn `[...]` viết hoa thì script **không chạy** cho tới khi điền xong.
3. **Nếu style cần workflow riêng** (nhiều bước, LoRA, ControlNet…): dựng trong ComfyUI, xuất ra dạng API (menu **Export (API)** hoặc **Save (API Format)**, tùy phiên bản), lưu vào thư mục style. Rồi thay các giá trị cần đổi bằng chỗ điền:

   | Chỗ điền | Được thay bằng |
   |---|---|
   | `{{INPUT_IMAGE}}` | Ảnh gốc đã tải lên ComfyUI |
   | `{{PROMPT}}`, `{{NEGATIVE}}` | Mô tả style và phần cần tránh |
   | `{{STRENGTH}}` | Độ mạnh (số) |
   | `{{SEED}}` | Hạt giống (số nguyên) |
   | `{{CHECKPOINT}}` | Tên mô hình |

   Chỗ điền khác truyền bằng `--var TEN=gia_tri`.
4. **Xem lại workflow:**
   ```bash
   python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py inspect --style <ma-style>
   ```
   Lệnh liệt kê các node và cảnh báo node ngoài danh sách cơ bản. Chỉ dùng workflow bạn đã xem và tin cậy.
5. **Chạy thử** một ảnh bằng `/chinh-anh`, xem kết quả rồi chỉnh `strength` và `prompt`.

## Ảnh mẫu của style
Đặt ảnh tham khảo vào `styles/<ma-style>/anh-mau/` và mô tả trong `style.md` (mục "Ảnh mẫu": tệp nào, học được gì). Ảnh mẫu là để Gấu Họa viết `prompt`, **không** phải ảnh gốc để chỉnh và không đem đăng. Ảnh của người khác thì ghi rõ nguồn nếu biết. Ví dụ: `styles/ca-phe-mang-di/`.

## Bạn gửi gì để Gấu Họa dựng style giúp
- Vài ảnh mẫu bạn thích, hoặc mô tả bằng lời.
- File workflow xuất từ ComfyUI (nếu đã có), hoặc tên mô hình và LoRA bạn muốn dùng.
- Style này dùng cho việc gì và **không** dùng cho việc gì.

Gấu Họa viết `style.md`. Gấu Họa không tự chạy thử được workflow phức tạp nếu không có ComfyUI thật, nên bước chạy thử và chỉnh vẫn cần bạn.

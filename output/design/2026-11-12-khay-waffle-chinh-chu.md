---
title: Brief chỉnh ảnh khay waffle, làm chữ đẹp hơn và xóa biểu tượng sao
type: design
status: nhap
date: 2026-11-12
channel: Story / Poster
agent: Gấu Họa
---
# Brief chỉnh ảnh khay waffle

**Chưa chỉnh ảnh nào.** Phiếu `job-mwdl7umopszf` giao từ chat Gấu Họa nhưng không kết nối được ComfyUI (`http://127.0.0.1:8188`, từ chối kết nối: phiên cloud này không có ComfyUI và không có card đồ họa).

Ảnh gốc: `goc-khay-waffle.jpg` (cùng thư mục). Không bị ghi đè.

## Yêu cầu của chủ quán
"Chỉnh lại ảnh này cho chữ đẹp hơn và xóa icon Gemini đi." Dùng cho: poster. Style: tự mô tả.

## Gấu Họa đọc yêu cầu thế nào
Ảnh: khay giấy ép, 2 bánh waffle bọc giấy báo, ly "Coco Americano" và "Trà Thanh Yên" (ly in `dalgom coffee`), 3 thẻ giấy ("Mỗi Ly Một Câu Chuyện", "Make Your Day Sweeter!", tên món), ghế băng đỏ và tường gạch trắng. Biểu tượng sao nhỏ ở góc dưới bên phải.

Hai việc này **không hợp với img2img của ComfyUI** ở độ mạnh thấp (0,3):
- **Chữ trên thẻ và ly:** img2img làm méo chữ, nhất là tiếng Việt có dấu, và dễ đổi nội dung. Style `ly-noi-bat-chu-story` cũng ghi chữ nên đặt bằng ứng dụng thiết kế. Cách an toàn: giữ ảnh gốc, đặt lại chữ đẹp lên thẻ bằng ứng dụng thiết kế (hoặc làm lại thẻ rời rồi ghép), không nhờ AI vẽ chữ.
- **Xóa biểu tượng sao ở góc:** cần xóa vùng nhỏ (inpainting) hoặc cắt khung, không phải chỉnh cả ảnh. Vùng này là nền ghế đỏ đồng màu nên xóa bằng công cụ xóa vật thể thông thường là đủ, hoặc cắt bỏ góc.

## Nếu vẫn chạy ComfyUI (khi có máy)
Chỉ chạy được khi đã điền `checkpoint` và giấy phép mô hình trong `styles/<style>/style.md`.

```bash
python3 -I .claude/skills/chinh-anh/scripts/comfy_run.py run --style ca-phe-mang-di --use poster \
  --input output/design/2026-11-12-khay-waffle-chinh-chu/goc-khay-waffle.jpg \
  --out output/design/2026-11-12-khay-waffle-chinh-chu --strength 0.3 --seed 1 \
  --prompt "warm soft sunlight, cozy cafe photography, keep the waffles, iced coffee and citrus tea exactly as they are, keep dalgom coffee cups and card wording unchanged" \
  --negative "changed food, altered cup logo, changed card wording, new text, watermark, extra logos, deformed lettering, human face"
```
Độ mạnh 0,3 giữ gần ảnh gốc nhưng **không sửa được chữ hay xóa biểu tượng**; kết quả chủ yếu chỉ đổi ánh sáng và màu.

## Luật đã kiểm
- Không có logo đội tuyển, Riot, LCK, không có mặt người thật (chỉ thấy tay và tay áo).
- Món bán thật (waffle, Coco Americano, Trà Thanh Yên) phải giữ đúng như thật.
- Ảnh dùng cho poster, không phải ảnh hồ sơ Google Maps.

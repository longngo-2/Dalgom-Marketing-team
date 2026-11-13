---
title: Chỉnh ảnh khay waffle: đặt lại chữ trên thẻ, xóa biểu tượng sao
type: design
status: nhap
date: 2026-11-13
channel: Story / Poster
agent: Gấu Họa
---
# Chỉnh ảnh khay waffle

Việc từ phiếu `job-mwdl7umopszf` (giao từ chat Gấu Họa): "chỉnh lại ảnh này cho chữ đẹp hơn và xóa icon Gemini đi". Dùng cho poster.

**Đã làm xong bằng `/chinh-anh`** (Pillow + OpenCV, chạy trên CPU). Đây là chỉnh ảnh thông thường, **không phải AI tạo sinh**.

## Tệp (thư mục `2026-11-12-khay-waffle-chinh-chu/`)
| Tệp | Là gì |
|---|---|
| `goc-khay-waffle.jpg` | Ảnh gốc, không bị sửa |
| `ket-qua.jpg` | Ảnh đã chỉnh |
| `so-sanh.png` | Trước và sau cạnh nhau |
| `vung-sua.png` | Từng vùng đã sửa, trước ở trên, sau ở dưới |
| `cong-thuc.json` | Công thức đã dùng (chạy lại được) |
| `ghi-chu.json` | Công thức đã làm sạch, cảnh báo, phiên bản công cụ |

## Đã làm
- **Xóa biểu tượng sao** ở góc dưới bên phải: tô lại từ nền ghế đỏ, không còn dấu vết nhìn bằng mắt thường ở độ phóng to 3 lần.
- **Thẻ giấy:** xóa chữ cũ trên 4 thẻ rồi đặt chữ mới bằng phông có dấu tiếng Việt: "Coco Americano" (Be Vietnam Pro), "Trà Thanh Yên" (Lora nghiêng), "Mỗi Ly Một Câu Chuyện" (Baloo 2), "Make Your Day Sweeter!" (Be Vietnam Pro). Nội dung chữ giữ nguyên như ảnh gốc.
- **Màu:** ấm nhẹ (sáng +0,02, tương phản +0,06, ấm +0,06); giữ nguyên màu món.

## Chưa hoàn hảo (chủ quán nên xem kỹ)
- Chữ mới **gần giống** chữ gốc, chưa giống hệt: phông khác và thẻ nghiêng nên chỉ xoay xấp xỉ, chưa có phối cảnh. Đủ đọc rõ; chưa phải thiết kế chuyên nghiệp. Nếu cần đẹp hơn nữa thì đặt lại chữ ở ứng dụng thiết kế.
- **Soát lại từng dấu tiếng Việt** trên 4 thẻ trước khi đăng. Các dòng chữ nhỏ trên thẻ (năm, mã nhỏ) giữ nguyên như ảnh gốc, không đọc được.
- Chữ nhỏ in trên ly (`dalgom coffee`) và giấy gói bánh không bị động tới.

## Luật đã kiểm
- Không có logo đội tuyển, Riot, LCK, không có mặt người thật (chỉ thấy tay và tay áo).
- Món bán thật (waffle, Coco Americano, Trà Thanh Yên) giữ đúng như ảnh gốc.
- Biểu tượng bị xóa là dấu của công cụ tạo ảnh trên ảnh do chính quán tạo, không phải watermark của người khác.
- Dùng cho poster, không phải ảnh hồ sơ Google Maps.

Ảnh đã chỉnh bằng công cụ thông thường, không phải AI tạo sinh. Chưa qua `gau-kiem-duyet`; chủ quán xem và quyết định đăng.

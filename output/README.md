# Thư mục output

Nơi các Gấu lưu mọi thứ đã soạn. Xem tất cả trong một trang có lọc, tìm kiếm và nút sao chép bằng lệnh `/xem-output`, hoặc mở `output/index.html` trong trình duyệt.

## Thư mục con

| Thư mục | Chứa | Tạo bằng |
|---|---|---|
| `posts/` | Bài đăng Facebook, Instagram, Threads, kịch bản TikTok | `/viet-bai` |
| `plans/` | Kế hoạch tháng, lịch nội dung (`.md`, `.csv`) | `/ke-hoach-thang` |
| `events/` | Kế hoạch viewing party, cupsleeve | `/len-su-kien` |
| `maps/` | Kiểm tra hồ sơ Google, bài đăng Google, đối chiếu tên-địa chỉ | `/google-maps` |
| `community/` | Mẫu trả lời bình luận, inbox | `/tra-loi-binh-luan` |
| `reports/` | Báo cáo tuần | `/bao-cao-tuan` |
| `ads/` | Kế hoạch quảng cáo | nhờ Gấu Ads |
| `design/` | Brief thiết kế, prompt ảnh, ảnh đã chỉnh (kèm ảnh gốc, so sánh, công thức) và ghi chú | `/chinh-anh` |
| `crisis/` | Ghi chép xử lý khủng hoảng | `/xu-ly-khung-hoang` |

## Quy ước đầu file (front matter)

Mỗi file `.md` mở đầu bằng khối này để trang xem biết phải xếp nó ở đâu:

```
---
title: Thông báo xem chung trận chung kết
type: posts
status: nhap
date: 2026-11-10
channel: Facebook
agent: Gấu Viết
---
```

| Trường | Giá trị | Ghi chú |
|---|---|---|
| `title` | Tên ngắn gọn | Bỏ trống thì lấy dòng `# ` đầu tiên |
| `type` | `posts`, `plans`, `events`, `maps`, `community`, `reports`, `ads`, `design`, `crisis` | Bỏ trống thì lấy theo thư mục |
| `status` | `nhap`, `cho-duyet`, `da-duyet`, `da-dang`, `mau` | Bỏ trống là `nhap`. `mau` là bản ví dụ |
| `date` | `YYYY-MM-DD` | Bỏ trống thì lấy từ tên file |
| `channel` | Facebook, Instagram, Google Maps… | Không bắt buộc |
| `agent` | Gấu phụ trách | Bỏ trống thì lấy theo loại |

**Vòng đời trạng thái:** `nhap` (Gấu mới soạn) → `cho-duyet` (đã qua Gấu Kiểm Duyệt, chờ chủ quán) → `da-duyet` (chủ quán đồng ý) → `da-dang` (chủ quán đã đăng). Chỉ **chủ quán** đổi sang `da-duyet` và `da-dang`.

## Chỗ trống

Chỗ nào còn thiếu dữ liệu, các Gấu ghi trong ngoặc vuông viết hoa như `[GIÁ]`, `[CẦN XÁC NHẬN]`. Trang xem tô vàng các chỗ này và đếm giúp, để chủ quán biết bài nào chưa đăng được.

## File ví dụ

File có `vi-du` trong tên hoặc `status: mau` là bản minh họa, không phải nội dung thật. Xóa khi không cần.

## Liên kết trang xem trực tuyến

https://claude.ai/artifact/DrDQSNwfCuHiqEwRojd4cA

Trang là bản chụp tại thời điểm đăng, không tự cập nhật. Có output mới thì chạy `/xem-output` để đăng lại cùng đường dẫn.

## Chuyển giữa văn phòng và output

Đầu mỗi trang có thanh **Văn phòng | Output**. Bấm tab còn lại để mở trang kia trong tab mới (mở file trong repo thì dùng đường dẫn tương đối, mở trang đã đăng thì dùng đường dẫn đã đăng).

Trang văn phòng 3D: https://claude.ai/artifact/V7WBpvo646C9b4PLLssWsY

Nếu một trong hai trang được đăng sang đường dẫn mới, sửa lại liên kết: trong `team/van-phong-3d.html` (phần tử `go-output`) hoặc trong `scripts/build_output_ui.py` (`OFFICE_URL`).

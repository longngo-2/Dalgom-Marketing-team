---
name: xem-output
description: "Dựng trang xem output của phòng Marketing dalgom coffee (lọc theo loại và trạng thái, tìm kiếm, đọc, sao chép bài để đăng) và đăng thành trang trực tuyến. Dùng khi người dùng gõ /xem-output hoặc muốn xem, duyệt, tìm lại những gì các Gấu đã soạn."
---

# /xem-output

Gom mọi file trong `output/` thành một trang dễ xem: lọc theo loại (bài đăng, kế hoạch, sự kiện, Google Maps…) và trạng thái (nháp, chờ duyệt, đã duyệt, đã đăng), tìm không cần gõ dấu, tô vàng chỗ còn trống `[...]`, nút **Sao chép** cho từng phương án bài đăng.

## Yêu cầu của người dùng

$ARGUMENTS

## Các bước

1. **Dựng trang.** Chạy:
   ```bash
   python3 scripts/build_output_ui.py --fragment <thư mục tạm>/output-ui.html
   ```
   Lệnh ghi `output/index.html` (mở trực tiếp trong trình duyệt, không cần máy chủ) và bản dành cho Artifact vào thư mục tạm (scratchpad). Chỉ dùng thư viện chuẩn của Python.
2. **Đăng trang trực tuyến** bằng công cụ Artifact:
   - Đọc mục "Liên kết trang xem trực tuyến" trong `output/README.md`. Đã có đường dẫn thì đăng đè lên đúng đường dẫn đó (tham số `url`), để link không đổi.
   - Chưa có thì đăng mới từ `<thư mục tạm>/output-ui.html`, rồi ghi đường dẫn vào `output/README.md`.
   - Đường dẫn đổi thì cũng sửa nút chuyển trang: `OFFICE_URL` trong `scripts/build_output_ui.py` và liên kết `go-output` trong `team/van-phong-3d.html`.
3. **Báo cáo ngắn** cho chủ quán: số tệp theo loại, bao nhiêu bài **chờ chủ quán duyệt**, bao nhiêu **chỗ còn trống** (và trong bao nhiêu bài), kèm link trang.

Trang trực tuyến là bản chụp tại thời điểm đăng, không tự cập nhật. Có output mới thì chạy lại `/xem-output`.

## Cập nhật trạng thái

Chỉ **chủ quán** quyết định `da-duyet` và `da-dang`. Khi chủ quán nói "bài X đã đăng" hoặc "đồng ý bài X":
1. Tìm file trong `output/` khớp tên bài (hỏi lại nếu có nhiều file khớp).
2. Sửa dòng `status:` trong front matter của file đó.
3. Chạy lại bước 1 và 2.

Vòng đời: `nhap` → `cho-duyet` (đã qua Gấu Kiểm Duyệt) → `da-duyet` → `da-dang`. Quy ước đầy đủ nằm ở `output/README.md`.

## Lưu ý
- File có `vi-du` trong tên hoặc `status: mau` là bản ví dụ, không tính vào số "chờ duyệt" và "chỗ cần điền". Xóa khi không cần.
- Không bịa nội dung để trang trông đầy. Chưa có output thì trang hiện trạng thái trống kèm lệnh để tạo.

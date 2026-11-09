---
name: viet-bai
description: Viết một bài đăng mạng xã hội cho dalgom coffee, từ brief đến bản đã kiểm duyệt. Dùng khi người dùng gõ /viet-bai hoặc nhờ viết caption, post, bài thông báo cho quán.
---

# /viet-bai: Quy trình viết một bài

Đầu vào (`$ARGUMENTS`): chủ đề bài, ví dụ "thông báo xem chung chung kết", "món mới trà đào mật ong", "cupsleeve sinh nhật idol X".

## Các bước
1. **Brief** (Gấu Trưởng tự làm): điền nhanh `templates/post-brief.md`: mục tiêu, persona, kênh, CTA, thông tin bắt buộc. Thiếu dữ liệu quan trọng (giá, ngày giờ) thì hỏi người dùng **một lần**, gom tất cả câu hỏi vào cùng một lượt; nếu người dùng muốn đi tiếp thì dùng placeholder.
2. **Chuyên môn** (nếu cần): bài eSport thì gọi `gau-esport` để xác minh lịch hoặc kết quả trận; bài K-pop thì gọi `gau-kpop` để kiểm tra thông tin idol, sự kiện.
3. **Viết**: gọi `gau-viet` với brief, nhận 2–3 phương án.
4. **Hình ảnh**: gọi `gau-hoa` tạo design brief và prompt ảnh cho phương án tốt nhất.
5. **Kiểm duyệt**: gọi `gau-kiem-duyet`. Nếu CẦN SỬA thì sửa và kiểm lại (tối đa 2 vòng).
6. **Lưu** vào `output/posts/YYYY-MM-DD-<slug>.md` gồm brief, các phương án, design brief, kết quả kiểm duyệt.
7. **Trình bày** cho người dùng: phương án đề xuất (đã duyệt) để copy ngay, kèm phương án phụ và ghi chú những chỗ còn `[CẦN XÁC NHẬN]`.

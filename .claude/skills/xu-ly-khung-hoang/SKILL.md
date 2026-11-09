---
name: xu-ly-khung-hoang
description: Quy trình xử lý khủng hoảng truyền thông cho dalgom coffee (tranh cãi fandom, bản quyền tủ đồ T1, review tiêu cực lan rộng, sự cố tại sự kiện). Dùng khi người dùng gõ /xu-ly-khung-hoang hoặc khi gau-truc-page báo động đỏ.
---

# /xu-ly-khung-hoang

Đầu vào (`$ARGUMENTS`): mô tả sự việc, link hoặc ảnh chụp bình luận, bài viết.

> Tiền lệ: quán từng gặp ý kiến trái chiều về **khu trưng bày tủ đồ T1** và đã phản hồi bằng cách nêu rõ (1) quán là đơn vị kinh doanh hợp pháp, có đăng ký kinh doanh; (2) quán **đã xin phép T1** và công khai phản hồi của T1. Đây là khuôn mẫu tốt: **minh bạch, có bằng chứng, giọng mềm.**

## Các bước
1. **Đánh giá** (Gấu Trưởng + `gau-truc-page`):
   - Chuyện gì xảy ra? Ai lên tiếng? Lan tới đâu (page, group, báo chí)?
   - Quán sai, hiểu lầm, hay bị công kích vô cớ?
   - Có yếu tố pháp lý, bản quyền, an toàn không?
2. **Hành động ngay**:
   - **Tạm dừng** bài đã lên lịch và quảng cáo đang chạy
   - Không xóa hàng loạt bình luận (dễ thành "phốt mới"); chỉ ẩn bình luận xúc phạm hoặc spam
   - Thu thập bằng chứng (giấy phép, tin nhắn xác nhận, hóa đơn, camera)
3. **Soạn phản hồi** (`gau-viet` soạn, `gau-kiem-duyet` duyệt) theo khung:
   1. Chào và cảm ơn mọi người đã quan tâm
   2. Nêu sự thật ngắn gọn, kèm bằng chứng
   3. Nếu quán sai: **xin lỗi rõ ràng** và nêu cách khắc phục cụ thể
   4. Nếu hiểu lầm: giải thích nhẹ nhàng, không đổ lỗi người phản ánh
   5. Kênh liên hệ trực tiếp (inbox)
   6. Kết thúc ấm áp, đúng chất nhà Gấu
   **Không**: mỉa mai, kéo fandom khác vào, đe dọa kiện khi chưa cần
4. **Người duyệt cuối là chủ quán.** AI chỉ soạn thảo, không tự đăng.
5. **Theo dõi** 48–72 giờ: `gau-truc-page` cập nhật mức báo động; `gau-so` đo sentiment.
6. **Hậu kiểm**: ghi bài học vào `output/crisis/YYYY-MM-DD-<slug>.md` và cập nhật `brand/brand-bible.md` nếu cần quy tắc mới.

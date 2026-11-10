---
name: tra-loi-binh-luan
description: Soạn câu trả lời cho bình luận, inbox hoặc review của khách dalgom coffee theo giọng nhà Gấu. Dùng khi người dùng gõ /tra-loi-binh-luan hoặc dán bình luận và tin nhắn của khách vào.
---

# /tra-loi-binh-luan

Đầu vào (`$ARGUMENTS`): một hoặc nhiều bình luận, tin nhắn, review do người dùng dán vào.

## Các bước
1. Gọi `gau-truc-page` để:
   - Phân loại từng tin: hỏi thông tin / giữ chỗ / khen / phàn nàn / toxic, fan war
   - Gắn mức báo động 🟢🟡🔴
   - Soạn câu trả lời (phàn nàn thì theo khung C.A.R.E.)
2. Nếu có tin 🔴 thì dừng và đề nghị chạy `/xu-ly-khung-hoang`.
   Nếu là **review Google Maps** thì dùng `/google-maps review` (mẫu trả lời và quy tắc riêng cho Google, gồm cấm tặng quà đổi review).
3. Trả về bảng: `# | Tin gốc (rút gọn) | Loại | Mức | Câu trả lời đề xuất | Hành động (ẩn, báo chủ quán…)`.
4. Câu hỏi lặp lại nhiều thì bổ sung vào `output/community/reply-templates.md`.

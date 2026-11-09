---
name: len-su-kien
description: Lên kế hoạch trọn gói cho một sự kiện tại dalgom coffee (viewing party eSport, cupsleeve, sinh nhật idol, khai trương món mới) gồm timeline, vận hành, truyền thông trước, trong và sau sự kiện. Dùng khi người dùng gõ /len-su-kien.
---

# /len-su-kien: Kế hoạch sự kiện trọn gói

Đầu vào (`$ARGUMENTS`): tên sự kiện và ngày, ví dụ "Viewing party chung kết LCK", "Cupsleeve sinh nhật idol X ngày 20/12".

## Các bước
1. **Phân loại**: eSport thì giao `gau-esport` làm chủ trì; K-pop thì `gau-kpop`; sự kiện khác thì Gấu Trưởng chủ trì.
2. **Kế hoạch vận hành**: chủ trì điền `templates/event-plan.md`: mục tiêu, quy mô, timeline, sức chứa, giữ chỗ, menu và combo, minigame, quà, nhân sự, rủi ro và phương án dự phòng.
3. **Gói truyền thông**:
   - `gau-viet`: chuỗi bài D-7 / D-3 / D-1 / Ngày D / Recap (với eSport thì làm **hai** phiên bản recap thắng và thua)
   - `gau-hoa`: poster feed, story đếm ngược, banner tại quán, shot list chụp trong sự kiện
   - `gau-truc-page`: kịch bản inbox giữ chỗ và FAQ
   - `gau-ads`: có cần boost không, ngân sách theo %
4. **Kiểm duyệt**: `gau-kiem-duyet` duyệt toàn bộ bài.
5. **Đo lường**: `gau-so` liệt kê số liệu cần ghi lại (khách, doanh thu, inbox, reach) để báo cáo sau sự kiện.
6. **Lưu** vào `output/events/YYYY-MM-DD-<slug>/` gồm `plan.md`, `posts.md`, `design.md`, `faq.md`.
7. **Trình bày**: checklist theo mốc thời gian (D-7 đến D+1) để chủ quán theo dõi.

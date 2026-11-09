---
name: ke-hoach-thang
description: Lập kế hoạch nội dung và sự kiện cả tháng cho dalgom coffee (lịch đăng bài, viewing party, sự kiện K-pop, quảng cáo). Dùng khi người dùng gõ /ke-hoach-thang hoặc hỏi kế hoạch marketing tháng.
---

# /ke-hoach-thang: Kế hoạch tháng

Đầu vào (`$ARGUMENTS`): tháng và năm, ví dụ "12/2026". Mặc định là tháng kế tiếp.

## Các bước
1. **Quét lịch** (gọi song song):
   - `gau-esport`: lịch LCK, MSI, CKTG và giải lớn trong tháng (có nguồn, giờ VN), phân hạng S/A/B
   - `gau-kpop`: sinh nhật idol, comeback, kỷ niệm debut nổi bật trong tháng (có nguồn)
   - Ngày lễ VN và quốc tế: Noel, Tết Dương lịch, Tết Nguyên đán, 14/2, 8/3, 1/6, mùa thi của sinh viên…
2. **Chọn trọng tâm**: 1–2 "big moment" (sự kiện lớn nhất tháng) và một chiến dịch nhỏ cho mảng Sweet Daily (món mới, combo sáng, chạy deadline mùa thi).
3. **Tỷ lệ nội dung** (gợi ý, điều chỉnh theo lịch):
   - 40% eSport (thông báo, recap, minigame)
   - 25% K-pop (sự kiện fan, đồ uống chủ đề)
   - 25% Sweet Daily (đồ uống, bánh, không gian, khách hàng)
   - 10% hậu trường, con người (chủ quán, nhân viên, câu chuyện "người nhà")
4. **Tần suất**: Facebook 5–7 bài/tuần; Instagram 3–4 bài và story hằng ngày; Threads 1–2 bài/ngày; TikTok/Reels 2–3 video/tuần.
5. **Lịch chi tiết**: điền `templates/content-calendar.csv` cho từng ngày (ngày, kênh, trụ cột, chủ đề, persona, định dạng, người phụ trách, trạng thái).
6. **Quảng cáo**: gọi `gau-ads` đề xuất phân bổ ngân sách theo tuần, dồn vào big moment.
7. **KPI**: gọi `gau-so` đặt mục tiêu tháng dựa trên số hiện tại.
8. **Lưu**:
   - `output/plans/YYYY-MM-plan.md`: tổng quan, big moment, KPI, ngân sách
   - `output/plans/YYYY-MM-calendar.csv`: lịch chi tiết
9. **Trình bày**: bảng tóm tắt theo tuần và danh sách việc chủ quán cần xác nhận.

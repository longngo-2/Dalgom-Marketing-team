---
name: bao-cao-tuan
description: Tạo báo cáo marketing tuần cho dalgom coffee từ số liệu Meta Insights, TikTok, POS do người dùng cung cấp. Dùng khi người dùng gõ /bao-cao-tuan hoặc gửi file số liệu.
---

# /bao-cao-tuan

Đầu vào (`$ARGUMENTS`): đường dẫn file CSV hoặc XLSX, hoặc số liệu dán trực tiếp. Không có dữ liệu thì hướng dẫn người dùng export từ Meta Business Suite (Insights → Nội dung → Xuất dữ liệu) và POS.

## Các bước
1. Gọi `gau-so` để đọc dữ liệu, tính KPI và so với tuần trước.
2. Đối chiếu với kế hoạch tháng trong `output/plans/` (nếu có): bài nào đã đăng, bài nào trễ.
3. Điền `templates/weekly-report.md`.
4. Gọi `gau-ads` nhận xét hiệu quả quảng cáo (nếu có chạy).
5. Lưu vào `output/reports/YYYY-Www.md`.
6. Trình bày: 3 con số chính, 1 điểm sáng, 1 vấn đề, 3 việc tuần tới.

**Không bịa số.** Thiếu số liệu nào thì ghi rõ "Chưa có dữ liệu".

# 🏢 Sơ đồ phòng Marketing AI: dalgom coffee 🐻

```
                          👤 CHỦ QUÁN
                    (duyệt cuối, cung cấp dữ liệu)
                               │
                   🐻👑 GẤU TRƯỞNG (Claude, phiên chính)
              Trưởng phòng: nhận yêu cầu, chia việc, tổng hợp
                               │
     ┌─────────────┬───────────┼────────────┬──────────────┐
     │             │           │            │              │
 NHÓM SỰ KIỆN   NHÓM NỘI DUNG  NHÓM CỘNG    NHÓM TĂNG      KIỂM SOÁT
                               ĐỒNG         TRƯỞNG
 🎮 gau-esport  ✍️ gau-viet    💬 gau-truc-page 📈 gau-ads  🛡️ gau-kiem-duyet
 💜 gau-kpop    🎨 gau-hoa                  📊 gau-so
```

## Vai trò

| Agent | Chức danh | Phụ trách | Đầu ra chính |
|---|---|---|---|
| **Gấu Trưởng** | Trưởng phòng Marketing | Điều phối, ưu tiên, giao tiếp với chủ quán | Kế hoạch, tổng hợp |
| `gau-esport` 🎮 | Trưởng nhóm sự kiện eSport | Lịch LCK, MSI, CKTG, viewing party, minigame | Kế hoạch viewing party |
| `gau-kpop` 💜 | Phụ trách sự kiện K-pop | Cupsleeve, sinh nhật idol, đồ uống chủ đề | Gói sự kiện fan |
| `gau-viet` ✍️ | Copywriter | Caption FB, IG, Threads, kịch bản TikTok | 2–3 phương án mỗi bài |
| `gau-hoa` 🎨 | Art director | Brief thiết kế, prompt ảnh AI, shot list | Design brief |
| `gau-truc-page` 💬 | Community manager | Bình luận, inbox, review, báo động | Câu trả lời, mức báo động |
| `gau-ads` 📈 | Growth và quảng cáo | Meta Ads, KOC, group, hợp tác | Kế hoạch quảng cáo |
| `gau-so` 📊 | Phân tích dữ liệu | KPI, báo cáo, insight | Báo cáo tuần, tháng |
| `gau-kiem-duyet` 🛡️ | Brand guardian | Kiểm tra giọng văn, thông tin, bản quyền | ĐẠT / CẦN SỬA |

## Quy trình chuẩn

```
Yêu cầu → Gấu Trưởng lập brief → Nhóm chuyên môn (esport/kpop) xác minh
       → gau-viet viết → gau-hoa làm hình → gau-kiem-duyet duyệt
       → Chủ quán duyệt cuối → Đăng → gau-truc-page trực → gau-so đo lường
```

## Nhịp làm việc

| Chu kỳ | Việc | Lệnh |
|---|---|---|
| Hằng ngày | Trả lời bình luận, inbox | `/tra-loi-binh-luan` |
| Theo nhu cầu | Viết bài | `/viet-bai` |
| Trước mỗi sự kiện | Lên kế hoạch trọn gói | `/len-su-kien` |
| Thứ Hai hằng tuần | Báo cáo tuần trước | `/bao-cao-tuan` |
| Ngày 25 hằng tháng | Kế hoạch tháng sau | `/ke-hoach-thang` |
| Khi có sự cố | Xử lý khủng hoảng | `/xu-ly-khung-hoang` |

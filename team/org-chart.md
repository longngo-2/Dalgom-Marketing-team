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
| `gau-hoa` 🎨 | Art director, **chủ của `/chinh-anh`** (skill nạp sẵn) | Brief thiết kế, prompt ảnh AI, shot list, chỉnh ảnh (màu, xóa vùng nhỏ, đặt chữ, tách nền) | Design brief, ảnh đã chỉnh |
| `gau-truc-page` 💬 | Community manager, **chủ của `/google-maps`** | Bình luận, inbox, review, báo động, hồ sơ Google Maps | Câu trả lời, mức báo động, báo cáo hồ sơ Google |
| `gau-ads` 📈 | Growth và quảng cáo | Meta Ads, KOC, group, hợp tác | Kế hoạch quảng cáo |
| `gau-so` 📊 | Phân tích dữ liệu | KPI, báo cáo, insight | Báo cáo tuần, tháng |
| `gau-kiem-duyet` 🛡️ | Brand guardian | Kiểm tra giọng văn, thông tin, bản quyền | ĐẠT / CẦN SỬA |

## Sơ đồ chỗ ngồi (2 tầng)

| Tầng | Khu | Nhân sự |
|---|---|---|
| **Tầng 1 · Sảnh quán và Sự kiện** | Gặp khách, sự kiện, duyệt và đăng | `gau-esport`, `gau-kpop`, `gau-truc-page`, `gau-kiem-duyet`, Chủ quán (quầy) |
| **Tầng 2 · Studio và Chiến lược** | Điều phối, nội dung, số liệu | Gấu Trưởng, `gau-viet`, `gau-hoa`, `gau-ads`, `gau-so` |

Tầng 1 là những bạn làm việc gần khách và sự kiện tại quán; tầng 2 là nơi lên kế hoạch và sản xuất nội dung. Xem mô hình 3D tại `team/van-phong-3d.html`.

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
| Hằng tuần | Bài đăng Google, trả lời review Google, kiểm tra hồ sơ | `/google-maps` |
| Khi cần chỉnh ảnh theo style | Chỉnh ảnh poster, story: màu, xóa icon, đặt chữ, tách nền; chat với Gấu Họa trên trang 3D | `/chinh-anh` |
| Khi cần duyệt hoặc tìm lại | Xem mọi output, lọc theo trạng thái, sao chép bài để đăng | `/xem-output` |
| Theo nhu cầu | Viết bài | `/viet-bai` |
| Trước mỗi sự kiện | Lên kế hoạch trọn gói | `/len-su-kien` |
| Thứ Hai hằng tuần | Báo cáo tuần trước | `/bao-cao-tuan` |
| Ngày 25 hằng tháng | Kế hoạch tháng sau | `/ke-hoach-thang` |
| Khi có sự cố | Xử lý khủng hoảng | `/xu-ly-khung-hoang` |

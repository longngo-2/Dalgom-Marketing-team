# 🐻 dalgom coffee: Phòng Marketing AI

> **달콤한 하루 · Một ngày ngọt ngào**
> Phòng Marketing gồm 9 "chú Gấu" AI, làm việc theo đúng chất của **dalgom coffee**, quán cà phê eSport và K-pop tại 61 Nguyễn Hy Quang, Đống Đa, Hà Nội.

Mô hình chạy trên **Claude Code**: mỗi nhân sự là một subagent, mỗi quy trình là một slash command. Toàn bộ "trí nhớ thương hiệu" nằm trong thư mục `brand/`.

---

## 🧸 Đội hình

| | Agent | Vai trò |
|---|---|---|
| 👑 | **Gấu Trưởng** (phiên Claude chính) | Trưởng phòng, điều phối |
| 🎮 | `gau-esport` | Viewing party LCK, MSI, CKTG; fan T1 |
| 💜 | `gau-kpop` | Cupsleeve, sinh nhật idol |
| ✍️ | `gau-viet` | Copywriter FB, IG, Threads, TikTok |
| 🎨 | `gau-hoa` | Art director, prompt ảnh AI |
| 💬 | `gau-truc-page` | Trực page, inbox, review |
| 📈 | `gau-ads` | Quảng cáo, KOC, tăng trưởng |
| 📊 | `gau-so` | KPI, báo cáo |
| 🛡️ | `gau-kiem-duyet` | Giữ thương hiệu, bản quyền |

Chi tiết tại [`team/org-chart.md`](team/org-chart.md). Mô hình 3D tương tác của văn phòng (2 tầng) nằm ở [`team/van-phong-3d.html`](team/van-phong-3d.html): bấm vào từng Gấu để xem việc, chạy thử 8 quy trình để xem công việc đi qua từng người, lên xuống giữa hai tầng. Các Gấu **tự đi dạo**: đi khắp hai tầng, lên xuống cầu thang, gặp nhau và dừng lại trò chuyện (bấm vào một Gấu thì bạn ấy đứng lại; chạy quy trình thì cả nhóm về chỗ ngồi; nút **Đi dạo** để bật tắt). Nút **Ẩn chữ** (hoặc phím H) ẩn toàn bộ chữ, chỉ để lại mô hình 3D để theo dõi. Bấm **Gấu Họa** để mở cửa sổ chat: đính kèm ảnh, nói yêu cầu, Gấu Họa **chỉnh ngay trong khung chat** (màu và ánh sáng, xóa vùng nhỏ trên nền phẳng, đặt chữ, cắt khung), bạn chỉnh tay tiếp bằng thanh trượt rồi tải về. Đây là chỉnh ảnh thông thường chạy trong trình duyệt, không phải AI vẽ lại ảnh. Việc cần chính xác hơn thì bấm giao phiếu, rồi chạy `/chinh-anh hang-doi` để Gấu Họa làm kỹ bằng Pillow, OpenCV, rembg trong phiên Claude Code. Cả hai đều không phải AI tạo sinh.

## ⚡ Cách dùng

Mở repo bằng Claude Code, rồi gõ:

```
/viet-bai thông báo xem chung trận chung kết, mở giữ chỗ
/len-su-kien Cupsleeve sinh nhật idol X ngày 20/12
/ke-hoach-thang 12/2026
/tra-loi-binh-luan <dán bình luận của khách>
/google-maps kiem-tra        # chấm hồ sơ Google Maps; còn: thong-tin, bai-dang, review, nap
/chinh-anh kiem-tra           # chỉnh ảnh bằng Pillow, OpenCV, rembg (Gấu Họa); còn: style, chay, hang-doi
/xem-output                  # dựng trang xem mọi output: lọc, tìm, sao chép bài để đăng
/bao-cao-tuan output/data/insights-tuan-45.csv
/xu-ly-khung-hoang <mô tả sự việc>
```

Hoặc gọi trực tiếp một Gấu: *"Nhờ gau-hoa viết prompt ảnh linh vật gấu cầm lightstick"*.

## 📁 Cấu trúc

```
CLAUDE.md                 # Vai trò Gấu Trưởng và quy tắc chung
brand/
  facts.md                # Thông tin quán (đã và chưa xác minh)
  brand-bible.md          # DNA, giọng văn, hình ảnh, bản quyền
  customer-personas.md    # 4 chân dung khách hàng
.claude/agents/           # 8 subagent Gấu
.claude/skills/           # 9 quy trình (slash command)
team/org-chart.md         # Sơ đồ, quy trình, nhịp làm việc
team/van-phong-3d.html    # Mô hình 3D tương tác (three.js)
templates/                # Brief, kế hoạch sự kiện, báo cáo, lịch nội dung
examples/sample-posts.md  # Bài mẫu chuẩn giọng
output/                   # Nơi lưu sản phẩm do AI tạo; output/index.html là trang xem
scripts/                  # build_output_ui.py dựng trang xem output
```

## ✅ Việc chủ quán cần làm để AI chạy tốt nhất

Mở [`brand/facts.md`](brand/facts.md) và điền các mục **[CẦN XÁC NHẬN]**:
**menu và giá**, hotline, sức chứa, bảng màu và logo, gói sự kiện K-pop, ngân sách quảng cáo.

## 🔎 Nguồn dữ liệu xây dựng mô hình

Trang Facebook không đọc trực tiếp được (mạng của môi trường chặn facebook.com và instagram.com). Thông tin được tổng hợp từ kết quả tìm kiếm công khai:
- Trang Facebook *dalgom coffee* (ID 61565981614788): tên, tagline, địa chỉ, giờ mở cửa, loại hình, lượt theo dõi
- Instagram @dalgom.coffee ("coffee & chill")
- Bài Threads của quán về khu trưng bày tủ đồ T1
- Bài cộng đồng VNGGames về viewing party CKTG 2025 (T1 vs IG)

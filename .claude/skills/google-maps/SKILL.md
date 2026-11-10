---
name: google-maps
description: "Quản lý hồ sơ Google Maps (Google Business Profile) của dalgom coffee: kiểm tra hồ sơ, soạn nội dung hồ sơ, soạn bài đăng Google (sự kiện, ưu đãi, cập nhật), trả lời review Google, đối chiếu tên-địa chỉ-điện thoại giữa các nền tảng. Dùng khi người dùng gõ /google-maps hoặc hỏi về Google Maps, review Google, hồ sơ doanh nghiệp, quán lên top tìm kiếm."
---

# /google-maps

Khách tìm quán qua Google Maps, và Ask Maps (AI của Google) trả lời câu hỏi về quán bằng chính thông tin hồ sơ, review và website. Hồ sơ càng đúng và đầy đủ thì AI càng trả lời đúng về quán.

> Chuyển thể từ skill `local-seo-manager` (alirezarezvani/claude-skills, MIT), viết lại cho quán cà phê có cửa hàng cố định ở Hà Nội. Quy định Google đã kiểm chứng lại ngày 10/11/2026, xem `references/quy-dinh-google.md`.

## Yêu cầu của người dùng

$ARGUMENTS

## Chế độ

Từ đầu tiên của yêu cầu ở trên chọn chế độ, không có thì mặc định `kiem-tra`.

| Chế độ | Việc | Ví dụ |
|---|---|---|
| `kiem-tra` | Chấm hồ sơ theo checklist, ra danh sách việc cần làm | `/google-maps kiem-tra` rồi dán thông tin hoặc ảnh chụp hồ sơ |
| `thong-tin` | Soạn mô tả, danh mục, thuộc tính, giờ đặc biệt, danh sách ảnh cần chụp | `/google-maps thong-tin` |
| `bai-dang` | Soạn bài đăng Google (sự kiện, ưu đãi, cập nhật) | `/google-maps bai-dang viewing party chung kết` |
| `review` | Soạn câu trả lời review Google | `/google-maps review <dán review>` |
| `nap` | Đối chiếu tên, địa chỉ, điện thoại giữa các nền tảng và soạn schema | `/google-maps nap` |

## Trước khi làm
1. Đọc `brand/facts.md`: tên, địa chỉ, giờ, mục `[CẦN XÁC NHẬN]`. **Không bịa** hotline, giá, món, tiện ích. Thiếu thì để `[CẦN XÁC NHẬN]`.
2. Đọc `brand/brand-bible.md` (giọng văn, bản quyền).
3. Gấu **không đăng nhập hộ Google** và không tự đăng. Chủ quán tự dán thông tin hồ sơ (hoặc ảnh chụp màn hình) vào đây, rồi tự sửa, tự đăng, tự bấm trả lời.

## Phân công

**Gấu Trực Page (`gau-truc-page`) là chủ của skill này.** Bạn ấy điều phối, tự làm `kiem-tra`, `nap` và `review`, và nhờ các Gấu khác khi cần. Nội dung công khai (mô tả, bài đăng, trả lời review) luôn qua Gấu Kiểm Duyệt trước khi đến chủ quán.

| Gấu | Việc trong skill |
|---|---|
| 💬 Gấu Trực Page | Chủ skill: kiểm tra hồ sơ, đối chiếu NAP, trả lời review, điều phối các Gấu còn lại |
| ✍️ Gấu Viết | Soạn mô tả hồ sơ và bài đăng Google |
| 🎨 Gấu Họa | Danh sách ảnh thật cần chụp, gợi ý ảnh kèm bài |
| 🎮 Gấu Esport / 💜 Gấu K-pop | Xác minh ngày giờ và nguồn cho bài sự kiện |
| 🛡️ Gấu Kiểm Duyệt | Duyệt mọi nội dung trước khi chủ quán đăng |
| 📊 Gấu Số | Theo dõi lượt xem, chỉ đường, gọi, review trong báo cáo tuần |
| 👤 Chủ quán | Cung cấp thông tin hồ sơ, tự sửa, tự đăng, tự bấm trả lời |

## Quy trình từng chế độ

### `kiem-tra` (Gấu Trực Page)
1. Xin chủ quán: tên, danh mục, địa chỉ, giờ, số điện thoại, website, mô tả, số ảnh, số review và điểm trung bình, số review chưa trả lời (dán hoặc chụp màn hình).
2. Gấu Trực Page chấm theo `references/checklist-ho-so.md`: mỗi mục ✅ đạt / ⚠️ cần sửa / ❌ thiếu / ❓ chưa có dữ liệu.
3. Trả về: điểm theo nhóm, **3 việc làm ngay trong 30 phút**, các việc để tuần sau. Lưu `output/maps/YYYY-MM-DD-kiem-tra.md`.

### `thong-tin` (Gấu Trực Page điều phối)
1. `gau-viet` soạn 2 bản mô tả theo `references/checklist-ho-so.md` mục "Mô tả". Giữ dưới giới hạn ký tự, không URL, không số điện thoại, không từ "nhất", "số 1".
2. Gấu Trực Page đề xuất danh mục chính và danh mục phụ chỉ khi **thật sự có** (ví dụ chỉ thêm "Tiệm bánh" nếu bán bánh hằng ngày, chỉ thêm "Quán internet" nếu có máy tính cho khách). Đối chiếu `facts.md`.
3. `gau-hoa` lập danh sách ảnh cần chụp (xem mục Ảnh trong checklist).
4. `gau-kiem-duyet` duyệt. Lưu `output/maps/YYYY-MM-DD-thong-tin.md`.

### `bai-dang` (Gấu Trực Page điều phối)
1. Hỏi loại bài: **Sự kiện** (viewing party, cupsleeve, có ngày giờ), **Ưu đãi** (chỉ khi chủ quán xác nhận ưu đãi thật và thời hạn), **Cập nhật** (món mới, giờ đặc biệt, góc mới).
2. Với sự kiện eSport hoặc K-pop, gọi `gau-esport` hoặc `gau-kpop` xác minh ngày giờ (giờ Việt Nam, có nguồn).
3. `gau-viet` soạn theo `references/bai-dang-google.md` (2 phương án, kèm nút gọi hành động gợi ý).
4. `gau-hoa` gợi ý ảnh kèm (ảnh thật chụp tại quán).
5. `gau-kiem-duyet` duyệt. Lưu `output/maps/YYYY-MM-DD-bai-dang-<slug>.md`.

### `review` (Gấu Trực Page)
1. Phân loại từng review: 5-4★ / 3★ / 1-2★ / nghi giả / liên quan bản quyền, tranh cãi fandom.
2. Gấu Trực Page soạn trả lời theo `references/tra-loi-review.md`. Giữ giọng nhà Gấu nhưng nhẹ hơn trên Maps. Trả lời cùng ngôn ngữ với khách (Việt, Anh, Hàn).
3. Review 1-2★ lan rộng, có yếu tố bản quyền hoặc pháp lý (ví dụ tranh cãi tủ đồ T1) thì dừng và chuyển `/xu-ly-khung-hoang`.
4. `gau-kiem-duyet` duyệt các câu trả lời: không quà đổi review, không nhắc chi tiết cá nhân của khách, không hứa bồi thường công khai, đúng ngôn ngữ.
5. Trả về bảng: `# | Review (rút gọn) | ★ | Loại | Trả lời đề xuất | Việc chủ quán cần làm (báo cáo review giả, nhắn riêng…)`.
6. Mẫu hay dùng lại thì bổ sung vào `output/community/reply-templates.md`.

### `nap` (Gấu Trực Page)
1. Chủ quán liệt kê các nơi quán đang có trang (Google Maps, Facebook, Instagram, Foody, ShopeeFood, GrabFood, Apple Maps, TikTok…) và thông tin đang hiển thị.
2. Gấu Trực Page đối chiếu theo `references/nap-va-schema.md`. Chuẩn: **dalgom coffee**, **61 Nguyễn Hy Quang, Ô Chợ Dừa, Đống Đa, Hà Nội**, giờ 7:00–23:00. **Số nhà là 61, chủ quán đã xác nhận.** Mọi chỗ ghi số khác là sai và cần sửa (một bài báo từng ghi 169). Cũng báo tên viết sai như "Dalcom", "Dalgom Coffee".
3. Nếu quán có website, soạn JSON-LD `CafeOrCoffeeShop` theo mẫu trong file trên.
4. Lưu `output/maps/YYYY-MM-DD-nap.md`.

## Luật bắt buộc
- **Không xin review bằng quà.** Không tặng bánh, nước, giảm giá để đổi lấy review, và không chỉ nhắc khách đang vui đánh giá. Quà tặng khách tại chỗ (như tặng bánh cho bạn fan thua trận) vẫn được, miễn là không gắn với việc viết review.
- **Ảnh phải là ảnh chụp thật** tại quán. Ảnh render thiết kế và mô hình 3D không dùng làm ảnh hồ sơ.
- Tên hồ sơ giữ đúng bảng hiệu: `dalgom coffee`. Không nhét từ khóa hay địa chỉ vào tên.
- Không ghi "official", "chính thức", "tài trợ bởi" liên quan T1, Riot, LCK, hay dùng logo đội, ảnh tuyển thủ, idol.
- Không bịa review, không nhờ người quen viết review giả, không đề nghị khách sửa hay gỡ review.
- Trả lời review không nhắc lại chi tiết cá nhân của khách, không tranh cãi, không hứa bồi thường công khai.
- Kiểm tra lại giới hạn ký tự và chính sách trong giao diện Google trước khi chốt: những thứ này đổi nhanh.

## Đo kết quả
Hằng tuần chủ quán chép 3 số từ Google (lượt xem hồ sơ, lượt chỉ đường, lượt gọi) và số review mới vào báo cáo tuần (`/bao-cao-tuan`). Gấu Số so với tuần trước. Chưa có số thì ghi "Chưa có dữ liệu".

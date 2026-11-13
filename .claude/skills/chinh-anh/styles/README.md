# Thư viện style

Mỗi thư mục con là một style. Thư mục bắt đầu bằng `_` là mẫu, không chạy thật.

Style trong `/chinh-anh` là **bộ chỉnh màu mặc định + ghi chú cách chụp và đặt chữ**. Công cụ không tạo ra bố cục hay nền: nét style phải có sẵn trong ảnh chụp, công cụ chỉnh màu và hoàn thiện (xóa vùng nhỏ, đặt chữ, cắt khung).

## Thêm một style

1. **Sao chép** `_mau/` thành `styles/<ma-style>/` (mã chỉ gồm chữ không dấu, số, gạch ngang). Ví dụ `styles/am-do-do/`.
2. **Sửa `style.md`** (phần giữa hai dòng `---`):

   | Trường | Ý nghĩa |
   |---|---|
   | `ten` | Tên hiển thị |
   | `grade` | Bộ chỉnh màu, một dòng JSON: `brightness` −0,3..0,3 · `contrast` −0,3..0,4 · `saturation` −0,4..0,3 · `warmth` −0,3..0,3 (dương ấm) · `vignette` 0..0,5 · `grain` 0..0,15 |
   | `dung_cho` | Danh sách việc dùng được: `poster, story, social…` |
   | `khong_dung_cho` | Việc không dùng: luôn có `google-maps` |

   Phần thân file mô tả style trông thế nào, nên và không nên dùng khi nào, ghi chú cách chụp và cách đặt chữ.
3. **Ảnh mẫu:** đặt vào `styles/<ma-style>/anh-mau/` và liệt kê trong `style.md` (tệp nào, học được gì). Ảnh mẫu để Gấu Họa nắm gu, **không** phải ảnh gốc để chỉnh và không đem đăng. Ảnh của người khác thì ghi rõ nguồn nếu biết.
4. **Thử:** chạy `/chinh-anh` với một ảnh thật và chỉnh `grade` cho tới khi vừa mắt. So sánh bằng `so-sanh.png` do công cụ tạo.
5. Nếu dùng trang **Văn phòng Gấu 3D**, thêm một dòng cho style vào mảng `STYLE_LIB` và `STYLE_GRADE` trong `team/van-phong-3d.html` để hiện ở khung chat Gấu Họa.

## Bạn gửi gì để Gấu Họa dựng style giúp
- Vài ảnh mẫu bạn thích, hoặc mô tả bằng lời.
- Style này dùng cho việc gì và **không** dùng cho việc gì.

Gấu Họa viết `style.md`; bạn xem thử một ảnh thật rồi chỉnh tiếp.

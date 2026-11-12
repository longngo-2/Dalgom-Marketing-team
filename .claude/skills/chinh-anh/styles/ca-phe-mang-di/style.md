---
ten: Cà phê mang đi, ánh sáng tự nhiên
workflow: co-ban
checkpoint: [TÊN CHECKPOINT: CẦN XÁC NHẬN]
prompt: lifestyle coffee photography, takeaway iced and hot drinks in a molded pulp cup carrier, small paper name cards clipped to the cups, natural daylight with soft shadows, muted concrete or stucco wall and dark steel table backdrop, warm honey and amber accents, shallow depth of field, editorial candid feel, fine film grain, clean composition with empty space for text
negative: text, watermark, logo, brand name, extra cups, deformed cup, melted food, blurry, oversaturated, harsh flash, plastic look, face
strength: 0.35
dung_cho: poster, story, social
khong_dung_cho: google-maps
giay_phep_mo_hinh: [GIẤY PHÉP CỦA CHECKPOINT VÀ LORA: CẦN XÁC NHẬN, CÓ ĐƯỢC DÙNG THƯƠNG MẠI KHÔNG]
---
# Cà phê mang đi, ánh sáng tự nhiên

Style rút ra từ 5 ảnh mẫu chủ quán đưa (thư mục `anh-mau/`). Chưa chạy thử trên ComfyUI thật; `checkpoint` và `giay_phep_mo_hinh` còn trống nên script chưa chạy được cho tới khi điền.

## Style này trông như thế nào
Điểm chung của 5 ảnh mẫu:
- **Khay giấy ép** (loại 2 hoặc 4 ly) là nhân vật chính: ly và món nằm trong khay, hoặc khay được cầm trên tay.
- **Thẻ giấy nhỏ ghi tên đồ uống** cắm vào từng ly (ảnh 02, 05), hoặc nhãn dán và bao giấy kraft (ảnh 01).
- **Nền trung tính, ít màu**: tường nhám màu be hoặc xám bê tông, mặt bàn thép tối, nền gạch lát xám. Màu ấm (mật ong, cam hổ phách, nâu) chỉ xuất hiện ở đồ uống và bánh nên chúng nổi bật. Hợp bảng màu mật ong của quán.
- **Ánh sáng tự nhiên**: nắng gắt đổ bóng rõ trên bàn gỗ (ảnh 03), nắng chiều ngược sáng ấm (ảnh 02, 05), hoặc ngày âm u mềm (ảnh 01).
- **Góc chụp đời thường**: cúi nhìn từ trên xuống, ảnh cầm tay (chỉ thấy tay, không thấy mặt), nền mờ nhẹ.
- **Chữ đặt lên ảnh rất ít và chủ ý** (ảnh 03, 04): tiêu đề sans đậm lớn, chữ nghiêng nhỏ, chữ viết tay cong quanh món, mũi tên vẽ tay. Chừa khoảng trống trong khung để đặt chữ.

## Nên dùng khi
- Story, bài đăng giới thiệu món mới, combo mang đi, "chọn món bạn thích".
- Poster và ảnh sự kiện cần cảm giác tự nhiên, bớt bóng bẩy.

## Không dùng khi
- Ảnh hồ sơ Google Maps (phải là ảnh thật)
- Ảnh món đang bán cần đúng như thật: nếu dùng, giữ `strength` không quá 0,35 và kiểm tra món, ly, số lượng không bị đổi
- Ảnh có logo đội tuyển, Riot, LCK hoặc mặt tuyển thủ, idol

## Ghi chú kỹ thuật
- **Ảnh mẫu không đưa vào ComfyUI được** bằng workflow cơ bản: workflow này chỉ nhận một ảnh gốc và mô tả bằng chữ. Gấu Họa dùng ảnh mẫu để viết `prompt` ở trên. Muốn bám sát ảnh mẫu hơn cần workflow riêng có IP-Adapter hoặc LoRA do bạn huấn luyện (bạn gửi file workflow, xem `../README.md`).
- **Chữ trên ảnh không nên nhờ AI vẽ** (dễ sai chính tả, nhất là tiếng Việt). Chỉnh ảnh bằng ComfyUI trước, rồi đặt chữ bằng ứng dụng thiết kế.
- `negative` chứa `face`: style này không tạo mặt người. Ảnh gốc có người thì chỉ nhận ảnh chụp tay hoặc đồ vật.

## Ảnh mẫu (chỉ để tham khảo nội bộ)
| Tệp | Có gì | Học được |
|---|---|---|
| `01-latte-banh-waffle-khay-giay.jpg` | Latte đá, bánh waffle trong bao kraft, khay giấy, bàn thép tối, ghế đỏ đô | Màu lạnh trung tính, một điểm nhấn ấm; ngày âm u |
| `02-khay-4-ly-the-ten-nang-gat.jpg` | 4 ly trong khay giấy, thẻ tên, tường nhám, nắng ấm | Khay cầm tay, thẻ tên, nền nhám |
| `03-story-chu-lon-ly-latte-ban-go.jpg` | Ly latte đá trên bàn gỗ cam, tường xám, chữ WEEKDAY lớn | Bóng đổ rõ, bố cục story, chữ đặt sau ly |
| `04-goc-nhin-tu-tren-croissant-chu-viet-tay.jpg` | Flat white và croissant nhìn từ trên xuống, nền gạch xám | Góc POV, chữ viết tay cong theo món |
| `05-khay-4-ly-the-ten-nguoc-sang.jpg` | 4 ly trong khay, thẻ tên hồng và cam, nền áo khoác nâu | Ngược sáng ấm, gam nâu cam |

**Bản quyền:** đây là ảnh của người khác (trong ảnh thấy dấu của Batch Brussels, Xiaohongshu, Eji Coffee House). Chỉ dùng để học phong cách. **Không đăng, không dùng làm ảnh gốc cho `/chinh-anh`, không chép lại bố cục hay chữ trong ảnh.** Nếu repo này công khai, cân nhắc chuyển thư mục `anh-mau/` ra ngoài hoặc thay bằng ảnh quán tự chụp.

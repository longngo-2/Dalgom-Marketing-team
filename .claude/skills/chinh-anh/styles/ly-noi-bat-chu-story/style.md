---
ten: Một ly nổi bật, nền mờ, chừa chỗ cho chữ
workflow: co-ban
checkpoint: [TÊN CHECKPOINT: CẦN XÁC NHẬN]
prompt: single hero drink in a glass or clear cup centered in frame, shallow depth of field, softly blurred cafe background with warm bokeh lights, warm wood or deep green tabletop, hard window sunlight with a long soft shadow, moody warm tones with amber highlights, condensation droplets, crisp product focus, cinematic editorial feel, fine film grain, clean empty space above the drink for typography
negative: text, letters, watermark, logo, brand name, extra drinks, deformed glass, melted ice, blurry subject, oversaturated, harsh flash, plastic look, face
strength: 0.3
dung_cho: poster, story, social
khong_dung_cho: google-maps
giay_phep_mo_hinh: [GIẤY PHÉP CỦA CHECKPOINT VÀ LORA: CẦN XÁC NHẬN, CÓ ĐƯỢC DÙNG THƯƠNG MẠI KHÔNG]
---
# Một ly nổi bật, nền mờ, chừa chỗ cho chữ

Style rút ra từ 5 ảnh mẫu chủ quán đưa (thư mục `anh-mau/`), thiên về **story và ảnh giới thiệu món có chữ**. Khác với style `ca-phe-mang-di` (khay giấy, thẻ tên, nền nhám), style này chỉ có **một món là nhân vật**. Chưa chạy thử trên ComfyUI thật; `checkpoint` và `giay_phep_mo_hinh` còn trống nên script chưa chạy được cho tới khi điền.

## Style này trông như thế nào
- **Một ly ở giữa, rất nét**, nền phía sau mờ mạnh (quầy bar, bàn ghế, ánh đèn thành đốm sáng bokeh).
- **Mặt bàn có màu và vân**: gỗ óc chó hoặc gỗ sáng, bàn xanh lục đậm, bàn trắng, đặt ly ở góc bàn hoặc trên đế lót gỗ.
- **Ánh sáng có chủ ý**: nắng cửa sổ đổ bóng dài và vệt sáng lên bàn (ảnh 01, 03), ánh đèn ấm viền quanh miệng ly (ảnh 04). Nền tối, đồ uống sáng.
- **Chi tiết tạo cảm giác ngon**: giọt nước đọng trên ly, đá, lớp kem, rắc vụn, lát trái cây khô trang trí (ảnh 01, 02).
- **Màu**: gam ấm hổ phách, nâu, kem, kết hợp nền xanh lục đậm hoặc nâu tối. Hợp bảng màu mật ong của quán.
- **Luôn chừa khoảng trống** phía trên hoặc bên cạnh ly để đặt chữ.

## Cách đặt chữ trong ảnh mẫu (Gấu Họa dùng làm gợi ý khi brief thiết kế)
Phần chữ không do ComfyUI làm, đặt sau bằng ứng dụng thiết kế:
- **Tiêu đề**: tên món cỡ lớn, đậm. Biến thể: chữ cong vòm (ảnh 02, 04), chữ cực đậm chồng lên miệng ly (ảnh 03), chữ dọc (ảnh 05).
- **Dòng nhỏ phía trên**: "tại <tên quán>", dòng giới thiệu ngắn.
- **Nhãn bo tròn** (ví dụ thứ trong tuần), ngày tháng nhỏ ở góc.
- **Mô tả món** 1 đến 2 dòng nhỏ, có gạch ngắn phân cách (ảnh 01), từ khóa tô màu nhấn (ảnh 03).
- **Dòng ghi nguồn** nhỏ ở đáy hoặc góc (tên tài khoản quán).
- Giữ **tối đa 3 cấp chữ** (lớn, vừa, nhỏ). Dùng phông có dấu tiếng Việt đầy đủ.
- Tên món, mô tả, giá, ngày: **chỉ dùng thông tin đã xác nhận**, chỗ chưa có ghi `[TÊN MÓN]`, `[GIÁ]`, `[CẦN XÁC NHẬN]`. Không bắt chước ô "thời tiết" hay số liệu giả của ảnh mẫu.

## Nên dùng khi
- Story giới thiệu món mới, món trong ngày, món theo mùa.
- Ảnh menu có mô tả ngắn, poster nhỏ cho một món.

## Không dùng khi
- Ảnh hồ sơ Google Maps (phải là ảnh thật)
- Ảnh món đang bán cần đúng như thật: giữ `strength` không quá 0,3 và kiểm tra ly, topping, màu đồ uống không bị đổi
- Có logo đội tuyển, Riot, LCK hoặc mặt tuyển thủ, idol

## Ghi chú kỹ thuật
- Ảnh gốc nên là ảnh quán tự chụp, **đồ uống chiếm phần lớn khung**, nền có sẵn chiều sâu. Nền phẳng, nhiều đồ lộn xộn thì `strength` thấp sẽ khó cứu.
- Workflow cơ bản chỉ nhận một ảnh gốc và chữ mô tả: ảnh mẫu dùng để viết `prompt`, không đưa vào ComfyUI. Muốn bám sát hơn cần workflow riêng (IP-Adapter hoặc LoRA).
- `negative` chứa `text` và `letters`: chữ do AI vẽ dễ sai chính tả, nhất là tiếng Việt.

## Ảnh mẫu (chỉ để tham khảo nội bộ)
| Tệp | Có gì | Học được |
|---|---|---|
| `01-menu-2-ly-nen-xanh-luc-nang-cua-so.jpg` | 2 ly (trái cây khô, vụn bánh) trên bàn xanh lục, nắng cửa sổ có vệt lưới | Bàn xanh đậm + hổ phách, chữ menu 3 cấp |
| `02-story-ly-da-nuoc-dong-nen-bokeh.jpg` | Ly nhựa đọng nước, bokeh đốm sáng, góc bàn gỗ óc chó | Nền bokeh, giọt nước, chữ cong vòm |
| `03-story-chu-lon-nang-gat-nen-nau-toi.jpg` | Ly đá trên bàn trắng, nắng gắt, nền nâu tối | Tương phản mạnh, chữ đậm chồng lên ly |
| `04-story-ly-kem-nen-quay-bar-mo.jpg` | Ly thủy tinh kem sữa, nền quầy bar mờ, viền sáng ấm | Ánh viền ấm, bàn gỗ, chữ nhỏ tinh tế |
| `05-story-ly-latte-chu-doc-nen-kem-mo.jpg` | Ly latte có ống hút trên đế gỗ, nền kem sáng mờ | Nền sáng, chữ dọc, vòng chữ tròn nhỏ |

**Bản quyền:** đây là ảnh và mẫu thiết kế của người khác (thấy dấu dot space, Kamana Coffee, Orijine Coffee, District 7 và tên tài khoản người làm). Chỉ dùng để học phong cách. **Không đăng, không dùng làm ảnh gốc, không chép lại bố cục hay câu chữ** (ví dụ "signature sip[s]", "Every bad mornings deserve a second chance"). Nếu repo này công khai, cân nhắc thay thư mục `anh-mau/` bằng ảnh quán tự chụp.

---
ten: Mẫu style (sao chép rồi sửa, không dùng thật)
workflow: co-ban
checkpoint: [TÊN CHECKPOINT: CẦN XÁC NHẬN]
prompt: [MÔ TẢ STYLE BẰNG TIẾNG ANH: CẦN XÁC NHẬN]
negative: text, watermark, logo, deformed, blurry, extra limbs
strength: 0.45
dung_cho: poster, story, social
khong_dung_cho: google-maps
giay_phep_mo_hinh: [GIẤY PHÉP CỦA CHECKPOINT VÀ LORA: CẦN XÁC NHẬN, CÓ ĐƯỢC DÙNG THƯƠNG MẠI KHÔNG]
---
# Mẫu style

Sao chép thư mục `_mau` thành `styles/<ma-style>/`, sửa phần đầu file này, rồi đưa workflow riêng vào nếu có.

## Style này trông như thế nào
(Mô tả bằng lời, kèm ảnh tham khảo bạn thích. Ví dụ: ấm, nhiều đỏ đô, hạt phim nhẹ…)

## Nên dùng khi
- (Ví dụ: poster viewing party, story giới thiệu món mới)

## Không dùng khi
- Ảnh hồ sơ Google Maps (phải là ảnh thật)
- Ảnh món ăn cần đúng như thật khi bán
- Có logo đội tuyển, Riot, LCK hoặc mặt tuyển thủ, idol trong ảnh

## Ghi chú kỹ thuật
- `strength` thấp (0,2 đến 0,4): giữ gần ảnh gốc. Cao (0,6 trở lên): thay đổi mạnh, dễ méo món và không gian.

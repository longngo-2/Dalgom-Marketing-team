---
name: dalgom-loi-nhuan-thuc-don
description: Tính đóng góp của món theo kênh, chẩn đoán giỏ hàng và chọn thử nghiệm bán kèm cho dalgom coffee khi có FABi và giá vốn.
---

# Lợi nhuận thực đơn và giỏ hàng

1. Chọn đúng cửa hàng, kỳ đã chốt, giờ Hà Nội và kênh. Đối chiếu A01 (doanh thu thuần, hóa đơn) với tổng B04 trước khi phân tích món. Nối SKU, công thức và giá vốn đúng phiên bản, đúng kỳ. Có A01 mà thiếu B04 vẫn phân tích được số hóa đơn, không đoán cơ cấu món hay mặc định giá vốn bằng 0.
2. Tách quầy, mang đi và Grab. Ưu tiên tiền về đã đối soát. Nếu chỉ có giá Grab niêm yết, dùng 71% làm kịch bản theo phí 29%, nêu rõ mã quán chịu, quảng cáo, thuế và các khoản còn thiếu; không trừ lại phí nếu đã có tiền về. Dùng bao bì 2.000đ/ly mang đi khi chưa có số mới và không tính trùng. Giữ cùng cơ sở giảm giá, hoàn tiền, thuế và biến phí.
3. Báo số phần trong nhóm, thực thu/ly, đóng góp/ly (thực thu trừ biến phí có căn cứ), đóng góp cả kỳ. Phân biệt món bán nhiều, món đóng góp cao và món cần rà lại. Đóng góp chưa phải lợi nhuận ròng; chưa tính đủ chi phí không được gọi là lãi. Kiểm tra hết hàng và số ngày món có mặt trước khi kết luận.
4. Chỉ tính tỷ lệ mua kèm khi có các dòng món chung mã hóa đơn; mẫu số là hóa đơn thức uống đủ điều kiện. B04 chỉ cho số phần trên 100 hóa đơn; A01 chỉ cho tiền/hóa đơn. Hai chỉ số này không chứng minh khách mua kèm hay quay lại.
5. Chốt một thử nghiệm đủ nhỏ cho quán local: một câu gợi ý một món bánh đã có, giữ nguyên giá, so cùng thứ, cùng ca, cùng kênh. Báo trước chỉ số, mẫu số, điều kiện giữ/dừng (ví dụ đóng góp giảm hoặc khách chờ lâu hơn). Đừng tự đổi giá, sửa menu, chạy voucher, nhắn khách hoặc chia sẻ dữ liệu FABi.

Nguồn tham khảo nguyên lý: [ma trận món của Zubair](https://github.com/zubair-trabzada/ai-restaurant-claude/blob/main/skills/restaurant-menu/SKILL.md) và [đóng góp theo kênh của Heep](https://github.com/heep-ai/restaurant-ai-skills/blob/main/skills/restaurant-menu-profitability/SKILL.md). Quy trình viết riêng cho dalgom coffee; không dùng benchmark chi phí nước ngoài, không chạy mã ngoài.

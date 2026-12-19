---
name: dalgom-phan-tich-fabi
description: Phân tích doanh thu và cơ cấu món của dalgom coffee từ FABi cho Báo Gấu Insight hoặc khi người dùng hỏi so sánh 7 ngày, tuần hay tháng.
---

# Phân tích số FABi

- Dùng dữ liệu FABi đã được xác minh, đúng cửa hàng và múi giờ Hà Nội. Ưu tiên nguồn đã kết nối hoặc số tổng hợp riêng tư sẵn có; không yêu cầu chủ quán xuất tay nếu vẫn đọc được nguồn. Chỉ dùng ngày đã chốt, không biến ngày thiếu thành doanh thu 0.
- So ngày gần nhất với cùng thứ tuần trước; 7 ngày liền trước với 7 ngày trước đó; tuần lịch hoàn chỉnh với tuần liền trước; tháng đến cùng ngày với 1 và 2 tháng trước. Ghi ngày bắt đầu/kết thúc, độ phủ, số tuyệt đối và phần trăm thay đổi; không tính phần trăm khi kỳ gốc bằng 0. Không so tháng chưa hết với nguyên tháng.
- A01: lấy doanh thu thuần, số hóa đơn và giá trị trung bình mỗi hóa đơn (= thuần / hóa đơn). Nói doanh thu đổi do số hóa đơn hay do giá trị hóa đơn, hoặc cả hai; ghi đây là phân rã số học, không phải nguyên nhân hành vi. B04: nếu tổng món không khớp A01 cùng phạm vi, giữ nhận xét A01 và bỏ xếp hạng món. Khi so món, dùng số lượng/100 hóa đơn; không gọi đó là tỷ lệ khách mua hoặc tỷ lệ mua kèm.
- Mỗi đề xuất nêu căn cứ, chỗ chưa biết, thử vào khung giờ nào, so với khung/điều kiện nào, đo gì và khi nào dừng. Chỉ kết luận lợi nhuận hoặc hiệu quả bán kèm nếu có giá vốn và dữ liệu giao dịch thích hợp. Ưu tiên thay đổi nhỏ có thể đảo ngược trước khi giảm giá, nhập nguyên liệu mới hoặc mở thêm giờ.
- Số FABi, dữ liệu giao dịch và thông tin khách/nhân viên không đưa lên GitHub hoặc bản báo công khai. Trình bày phần bán hàng trong kênh riêng tư hiện có; nếu thiếu quyền hoặc dữ liệu, ghi đúng phần thiếu và dùng những kỳ đã kiểm được.

Tham khảo cấu trúc kết luận trước và bước rà số liệu: [20skill-van-phong](https://github.com/nguyenvansuai/20skill-van-phong).

Khi viết chuyên đề doanh thu, ghép với `dalgom-loi-nhuan-thuc-don` hoặc `dalgom-ca-ban-va-tim-quan` theo biến động chính; không tự thực thi đề xuất.

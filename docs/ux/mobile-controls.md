# Quy ước điều khiển trên giao diện mobile

Mobile cần ưu tiên nội dung và thao tác chính. Chuyển tất cả bộ lọc thành những trường xếp dọc làm trang dài; ép nội dung phân tích vào hai cột lại làm mất khả năng đọc. Hai nhóm này dùng cách trình bày khác nhau.

## Bộ lọc

`src/components/ui/ResponsiveFilterPanel.tsx` dùng cho các nhóm nhiều điều kiện lọc:

- Đến 900px: hiển thị một thanh cao 44px, gồm tóm tắt lựa chọn và nút **Lọc** kèm số điều kiện đang dùng. Các trường chỉ xuất hiện khi mở bảng lọc.
- Trên 900px: trả lại nguyên nhóm điều khiển hiện có trên desktop.
- Giá trị được giữ trong state của màn hình, không nằm trong component thu gọn. Đóng/mở bảng hoặc đổi độ rộng không làm mất điều kiện đã chọn.
- Các thay đổi có hiệu lực ngay. **Xem kết quả** đóng bảng; **Đặt lại** gọi hàm reset của màn hình. Escape đóng và trả focus về nút mở.
- Bảng lọc không tự focus ô nhập để tránh bật bàn phím ngay khi mở (`autoFocusInput={false}`).
- Khi đổi sang desktop, bảng lọc đang mở được đóng; khi quay lại mobile, thanh lọc giữ lựa chọn và không tự mở bảng lại.
- Ô tìm kiếm dùng thường xuyên có thể giữ trên màn hình chính. Giao dịch giữ ô tìm kiếm và gom loại giao dịch, thời gian, tài khoản, danh mục, trạng thái, thứ tự vào bảng lọc sẵn có.

Các màn đã áp dụng:

| Khu vực | Nhóm điều khiển |
| --- | --- |
| Báo cáo dòng tiền | Khoảng thời gian, tài khoản, danh mục |
| Lịch tài chính | Thu/chi, tài khoản, danh mục |
| Quỹ chung | Tìm quỹ/thành viên, khoảng ngày |
| Chi tiết quỹ – sổ đóng góp | Tháng, thành viên, khoảng hạn góp |
| Thu nhập | Nguồn thu, trạng thái hợp đồng |
| Tài sản | Giai đoạn lịch sử, tài sản áp dụng |
| Đối soát/chuyển số dư | Tháng và tài khoản |
| Khuyến nghị tài chính | Nhóm khuyến nghị |
| Quản trị người dùng | Tìm kiếm, gói cước, trạng thái |
| Nhật ký quản trị | Tìm kiếm, trạng thái |
| Giao dịch | Thanh tìm kiếm và nút lọc; bảng lọc gồm cả loại giao dịch |

Một bộ chọn tháng đơn lẻ hoặc điều hướng giữa các mục vẫn có thể hiển thị trực tiếp. Không dùng cơ chế này để giấu trường bắt buộc của biểu mẫu tạo/sửa dữ liệu.

## Thông báo và nội dung phụ

`src/components/ui/MobileDisclosure.tsx` dùng phần tử `details`/`summary` gốc của trình duyệt. Trên mobile, nội dung phụ mặc định đóng, có tiêu đề và số mục cần xử lý; chạm hoặc dùng bàn phím để mở. Trên desktop, nội dung giữ cách hiển thị trực tiếp.

- Quỹ chung có các mục riêng: thông báo ngân hàng; lời mời và nhắc thanh toán; sổ chung và thành viên; số liệu tổng quan quỹ.
- Lời mời và nhắc thanh toán không chiếm chỗ khi không có mục nào. Các mục có nội dung hiển thị số lượng, không tự đánh dấu đã đọc hoặc tự xác nhận.
- Lỗi cần xử lý như xác thực phiên sổ chung vẫn hiển thị trực tiếp, với thông điệp ngắn và nút đăng nhập lại.
- Màn **Đề xuất hành động** hiển thị danh sách ngân hàng trực tiếp vì đây là nội dung chính của màn đó (`compact={false}`).
- Thẻ khám phá tính năng trên tổng quan thu gọn trên mobile.

## Sức khỏe tài chính

- Không dùng hai cột cho đồng hồ trên điện thoại và giao diện mobile rộng 768–900px.
- Chỉ số tổng thể xuất hiện trước. Nợ, quỹ dự phòng và mục tiêu nằm trong mục **Các chỉ số thành phần**, mở khi muốn xem sâu hơn.
- Khi mở trên mobile, các đồng hồ vẫn xếp một cột, giữ đủ chỗ cho tên, số tiền và công thức. Bố cục nhiều cột bắt đầu từ 1200px.

## Kiểm tra

- Kiểm tra mở/đóng, giữ lựa chọn, đặt lại, lọc thành viên và loại giao dịch ở 320, 390 (dark mode), 768px; kiểm tra bộ lọc desktop ở 1280px.
- Sáu nhóm lọc chính có thanh thu gọn cao 44px; các nhóm quản trị, số dư và khuyến nghị cũng mở/đóng được.
- Kiểm tra quỹ có 8 lời mời và 6 gợi ý ngân hàng: mặc định gom trong thanh có số lượng; mở ra vẫn có đầy đủ các nút xử lý.
- Kiểm tra đổi 320 → 1280 → 320px, mở bằng Enter, đóng bằng Escape và khôi phục focus.
- Kiểm tra cùng `GlobalModalAutoFocus`: mở bảng lọc quỹ chung không tự chuyển focus vào ô nhập.
- Đã kiểm tra bốn đồng hồ xếp cùng một cột tại 768px khi mở phần chỉ số thành phần.
- axe không phát hiện vi phạm trong phạm vi `.main` của quỹ chung khi thu gọn và bảng lọc báo cáo được kiểm tra. Kết quả này không phải chứng nhận toàn bộ ứng dụng đạt WCAG.
- Kiểm thử trình duyệt dùng dữ liệu mẫu và API giả lập, không tạo giao dịch hay chấp thuận lời mời thật. Chưa kiểm tra trên thiết bị Android/iOS thật.

Ảnh giao diện:

- [Quỹ chung với nhiều lời mời và gợi ý](mobile-controls/family-320.png)
- [Thanh lọc báo cáo thu gọn](mobile-controls/reports-390.png)
- [Bảng lọc khi mở](mobile-controls/filters-open-390.png)
- [Sức khỏe tài chính tại 768px](mobile-controls/health-768.png)

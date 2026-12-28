# Rà soát và tối ưu UI mobile Finora — 28/12/2026

Phạm vi: người dùng ghi chép thu chi, kiểm tra số dư, ngân sách và báo cáo trên điện thoại. Rà soát giao diện chạy bằng Chromium với dữ liệu mẫu của dự án; thao tác chạm được giả lập bằng trình duyệt. Các phát hiện dưới đây đã được sửa trong mã nguồn.

## Phát hiện theo mức ảnh hưởng

### 1. [Blocker] Thông tin giải thích khó mở trên màn hình cảm ứng

- **Ở đâu:** `FinancialOverviewCards.tsx`, `SemiCircleGauge.tsx`.
- **Trước:** nút thông tin của thẻ phụ thuộc tooltip; biểu tượng ở đồng hồ là SVG trong tooltip, không phải nút có thể kích hoạt bằng bàn phím. Người dùng mobile khó tiếp cận công thức và ý nghĩa chỉ số.
- **Đã sửa:** dùng chung `InfoButton`, mở phần giải thích bằng một lần chạm, click, Enter hoặc Space. Có tên riêng cho từng chỉ số, trạng thái mở, nút đóng, Escape và khôi phục focus về nút ban đầu.
- **Tham chiếu:** khả năng khám phá thao tác; WCAG 2.1.1, 4.1.2.

### 2. [Major] Thẻ tổng quan bị ép cột, tiền và nhãn phải chen nhau

- **Ở đâu:** tổng quan tài chính, giao dịch, báo cáo và `.grid-stats` dùng tại tài khoản, tiết kiệm, nợ.
- **Trước:** hai cột ở màn nhỏ, thậm chí ba chỉ số trong một hàng; chữ bị ngắt nhiều dòng, tiền tách ký hiệu đơn vị, nút thông tin và biểu tượng trang trí chiếm phần lớn chiều ngang.
- **Đã sửa:** các nhóm tổng số chuyển thành một cột dưới 600px. Tăng số tiền trên thẻ tổng quan lên 22.4px, số dư dạng `.stat-value` lên 24px; tăng khoảng đệm và cỡ chữ phụ. Giữ các cột ở breakpoint tablet/desktop phù hợp.
- **Tham chiếu:** phân cấp thị giác; WCAG 1.4.10 Reflow.

### 3. [Major] Thanh điều khiển và bộ lọc tranh chấp chiều rộng

- **Ở đâu:** chọn tháng trên tổng quan, tiêu đề/hành động trang, bộ lọc báo cáo.
- **Trước:** bộ chọn tháng, mũi tên, nút ẩn số dư và hướng dẫn cùng cố nằm trên một hàng; bộ lọc tài khoản và danh mục chia đôi màn hình, nội dung bị cắt.
- **Đã sửa:** bộ chọn tháng có hàng riêng trên điện thoại, các hành động tự xuống dòng; bộ lọc báo cáo dùng toàn bộ chiều rộng. Nút điều khiển chính có vùng chạm tối thiểu 44px.
- **Tham chiếu:** thao tác cảm ứng; WCAG 2.5.8.

### 4. [Major] Tóm tắt lịch và số liệu trong báo cáo quá chật

- **Ở đâu:** tổng thu, tổng chi, chênh lệch trong lịch tháng, chi tiết ngày và các thẻ dòng tiền báo cáo.
- **Trước:** ba cột cố định khiến số tiền lấn ra ngoài vùng hiển thị tại 320px.
- **Đã sửa:** xếp các số liệu theo chiều dọc trên điện thoại, giữ cấu trúc nhiều cột khi có đủ chỗ. Bố cục biểu đồ và danh sách trong phần xem chi tiết tổng quan cũng chuyển về một cột ở màn nhỏ.
- **Tham chiếu:** WCAG 1.4.10.

### 5. [Major] Bảng trên mobile bị thu chữ xuống 10–11px

- **Ở đâu:** CSS chung của bảng HTML và MUI.
- **Trước:** quy tắc mobile dùng `!important` để giảm chữ và khoảng đệm của mọi ô bảng.
- **Đã sửa:** nội dung 14px, tiêu đề 13px và đệm 12px; giữ cuộn ngang bên trong vùng bảng khi bảng cần chiều rộng, thay vì thu nhỏ nội dung.
- **Tham chiếu:** khả năng đọc và phân biệt hàng/cột.

### 6. [Major] Thiếu tên truy cập và thao tác bàn phím

- **Ở đâu:** nút camera/thêm giao dịch ở thanh nhập nhanh; nút AI nổi; bộ lọc lịch; thanh tiến độ chi tiêu, ngân sách và mục tiêu; CSS focus chung.
- **Trước:** nút AI dùng `div` có click handler, hai nút chỉ có biểu tượng thiếu tên, combobox lịch thiếu nhãn, chín thanh tiến độ trong tổng quan mở rộng thiếu tên. CSS chung còn tắt dấu focus.
- **Đã sửa:** nút AI dùng phần tử `button`; bổ sung nhãn có nghĩa cho nút, bộ lọc và thanh tiến độ; khôi phục viền focus khi dùng bàn phím.
- **Tham chiếu:** WCAG 2.1.1, 2.4.7, 4.1.2.

### 7. [Major] Một số chữ trên nền màu chưa đủ tương phản

- **Ở đâu:** số dư nợ, trạng thái ngân sách, đồng hồ sức khỏe và ngày ngoài tháng đang chọn.
- **Trước:** axe phát hiện 18 phần tử chưa đủ tương phản trong tổng quan mở rộng ở 320px, chế độ sáng. Một số ví dụ: chữ nợ 3.96:1; nhãn “Cần chú ý” 3.78:1; ngày ngoài tháng bị giảm opacity còn 0.32.
- **Đã sửa:** dùng màu chữ đậm phù hợp với nền; điều chỉnh hai màu trạng thái đồng hồ; không giảm opacity toàn ô lịch còn có thể tương tác.
- **Tham chiếu:** WCAG 1.4.3.

### 8. [Major] Lời nhắc reset admin tự chèn dấu `*`, xử lý sửa mã không ổn định

- **Ở đâu:** `src/server/admin/adminResetCli.ts`.
- **Trước:** vừa tạo `readline`, vừa bật raw mode và tự xử lý dữ liệu bàn phím, in `*` theo từng chunk. Cách này xử lý không đúng các thao tác dán và di chuyển con trỏ.
- **Đã sửa:** để `readline` xử lý toàn bộ đầu vào; mã hiển thị trực tiếp theo yêu cầu, có hướng dẫn rõ trước khi nhập. Hỗ trợ dán, Backspace, phím mũi tên, Unicode, Ctrl+C và EOF. Dấu `*` có thật trong mã vẫn được giữ nguyên.
- **Tham chiếu:** skill UX Designer, thiết kế CLI và khả năng sửa lỗi đầu vào.

## Kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| Tổng quan với shell điều hướng ở 320, 390, 430, 768, 1280px | Không phát hiện phần tử tràn ngang trong phép đo; mở/đóng thông tin hoạt động. Có kiểm tra dark mode ở 430px. |
| Giao dịch, tài khoản, ngân sách, báo cáo, cài đặt, nợ, tiết kiệm, tài sản, thu nhập ở 320 và 390px | Render không có lỗi JavaScript sau khi dùng đủ provider của ứng dụng. |
| Tổng quan ở 320px với dữ liệu rỗng, tên dài và số tiền lớn | Không tăng chiều rộng trang quá viewport; thông tin vẫn mở được. |
| Chạm một lần, Enter, Escape và focus sau khi đóng phần giải thích | Đạt. |
| axe trên phần `.main` của tổng quan mở rộng, 320px, chế độ sáng | Không còn vi phạm được phát hiện với các nhóm kiểm tra `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`. |
| Terminal giả lập cho phần nhập Master Key | Đạt bảy trường hợp: Backspace, chèn bằng phím mũi tên, Unicode, dán có dấu `*`, EOF, Ctrl+C và stdin qua pipe. |
| `pnpm build` | Thành công, bao gồm kiểm tra TypeScript. |
| `pnpm test` | 221/223 test đạt. Hai lỗi fallback danh mục chứng khoán trong `finnhub.test.ts` và `yahooFinance.test.ts` được tái hiện trên HEAD gốc `a805db0` ở worktree riêng. |

Kiểm tra axe này giới hạn ở màn và trạng thái đã nêu; không phải xác nhận toàn bộ ứng dụng đạt WCAG. Chưa kiểm thử trên thiết bị Android/iOS thật hoặc reset mật khẩu của tài khoản đang sử dụng. Các kiểm tra nhập liệu chạy độc lập với database.

## Ảnh giao diện sau thay đổi

- [Tổng quan ở 390px](mobile-2026-12-28/overview-390.png)
- [Thông tin mở bằng nút chạm](mobile-2026-12-28/info-390.png)
- [Sức khỏe tài chính ở 390px](mobile-2026-12-28/health-390.png)
- [Báo cáo ở 320px](mobile-2026-12-28/reports-320.png)

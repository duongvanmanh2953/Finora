# Finora — rà soát giao diện mobile và PC

Áp dụng skill `ux-designer`. Dữ liệu kiểm tra là dữ liệu mẫu trong phiên Chromium cục bộ, không dùng dữ liệu tài khoản thật.

## Thiết kế hiện tại

| Vấn đề | Thay đổi |
| --- | --- |
| Tổng quan mobile có bố cục ẩn, nhiều phần phải mở thêm và nút mắt lặp | Bỏ các bố cục cũ không sử dụng, hiển thị sẵn số liệu, công cụ, chỉ số sức khỏe, biểu đồ, lịch và giao dịch. Chỉ dùng nút bảo mật chung trên thanh ứng dụng. |
| Bộ chọn tháng lớn và cắt năm trên điện thoại hẹp | Một thanh điều hướng tháng có trước/sau, tháng/năm đầy đủ, nút về tháng hiện tại và trợ giúp. Đã kiểm tra 320px. |
| Pie nhỏ trên PC, chi tiết đặt thành một thẻ cố định dưới biểu đồ | Pie dùng vùng vẽ ít nhất 400px trên PC, 320–420px trên mobile và bán kính ngoài 88%. Chạm lát hoặc danh mục để tách lát và mở tooltip chứa tên, giá trị và %. Tooltip tránh vùng tổng ở giữa. Chạm lại, Escape hoặc chạm ra ngoài để đóng. Hover và bàn phím được hỗ trợ. |
| Mỗi thẻ tiền dùng một bố cục; tiền bị ngắt dòng hoặc tách đơn vị | `MoneyMetrics` thống nhất nhãn, giá trị và thông tin phụ ở Tổng quan, Báo cáo và Thu nhập, gồm tổng kết trong từng hợp đồng. `AmountText` giữ số trên một dòng, tách ký hiệu ₫ nhỏ hơn và tự điều chỉnh cỡ số theo chiều rộng. `PrivateAmount` áp dụng định dạng này cho các trang đang dùng nó. Thẻ tổng hợp cũ được đồng bộ nhịp chữ và khoảng cách. |
| Màu % và icon tăng giảm không nhất quán | `TrendBadge` dùng chung: tăng trên 6% tím, tăng từ trên 0 đến 6% xanh lá, giảm đến −6% đỏ, giảm dưới −6% xanh lơ, không đổi màu trung tính. Một/hai chevron phân biệt mức tăng giảm; màu sáng/tối có bảng riêng. |
| Nút và form Nhập nhanh thô, quá nhiều nền màu và góc tròn | Nút Ghi giao dịch có icon bút, ví dụ ngắn và lối vào gợi ý/quét. Form dùng nền trung tính, icon nét mảnh, nhãn Số tiền và Nội dung giao dịch có tên truy cập. Các chức năng nhập, quét, AI, lưu, mục tiêu và đầu tư được giữ nguyên. |
| Bộ lọc Giao dịch, Báo cáo và các trang khác mỗi nơi một kiểu | `FilterSummaryBar` dùng chung: tóm tắt được xuống dòng, nút lọc có số điều kiện, đặt lại và bảng lọc mobile. |
| Góc thẻ và ô nhập quá tròn | Chuẩn chung: thẻ/dialog 8px, nút/ô nhập 4px, nhãn nhỏ 2–3px; giảm bóng đổ và các hộp màu lồng nhau. |

Không thay công thức tài chính, giao dịch, số dư hoặc quy tắc phân loại tiền. Thay đổi trong `finance.ts` chỉ là bảng màu hiển thị phần trăm.

## Phạm vi đã mở trong trình duyệt

20 màn hình/tab tại **320px, 390px và PC 1440px** (60 lượt): Tổng quan; Giao dịch (danh sách, bảng, lịch, định kỳ); Tài khoản; Quỹ chung; Chia bill; Tài sản; Nguồn thu; Phiếu lương; Danh mục; Ngân sách; 6 hũ; Tiết kiệm; Nợ; Báo cáo; Lịch sử; Cài đặt; Bảng giá.

Trang quản trị yêu cầu phiên quản trị và không nằm trong lượt duyệt bằng phiên khách. Các thành phần dùng chung vẫn được cập nhật ở những trang đang sử dụng chúng.

## Kiểm chứng

- Không phát hiện tràn ngang hay lỗi runtime trong 60 lượt mở trang.
- Kiểm tra Tổng quan, Thu nhập, Báo cáo, Tài khoản, Tài sản, Ngân sách, Tiết kiệm và Nợ ở dark mode 320px; Báo cáo ở zoom 200%.
- Kiểm tra chọn tháng, về tháng hiện tại, không có nút mắt lặp, các phần Tổng quan hiển thị sẵn.
- Kiểm tra tooltip bằng chạm trực tiếp lát pie, chú giải, hover và Enter/Escape. Tổng không đổi và không bị tooltip che. Chọn/bỏ chọn và chạm ra ngoài hoạt động.
- Kiểm tra chọn tài khoản trong bảng lọc, nhãn tóm tắt và đặt lại; mở/đóng form Nhập nhanh bằng nút ngữ nghĩa và Escape.
- Kiểm tra hợp đồng **45.000.000 ₫, đã nhận 100%, còn phải thu 0 ₫** trên mobile và PC; số tiền rất lớn ở 320px không làm tràn trang.
- Axe trên nội dung **Tổng quan, Báo cáo và form Nhập nhanh**: không có vi phạm tự động phát hiện thuộc WCAG 2 A/AA, 2.1 AA và 2.2 AA. Đây không phải chứng nhận toàn ứng dụng.
- `pnpm build` thành công; bundle được tạo lại sau điều chỉnh tương phản CSS cuối cùng.
- `pnpm test`: **233/235 test qua**, gồm test mới kiểm tra ngưỡng và bảng màu %. Hai lỗi fallback catalog chứng khoán Việt Nam tại `src/server/marketData/finnhub.test.ts` và `src/server/marketData/yahooFinance.test.ts` đã có trước các thay đổi UI; không sửa ngoài phạm vi.

## Ảnh giao diện

| Khu vực | Mobile | PC |
| --- | --- | --- |
| Tổng quan | [Ảnh](images/mobile-overview.png) | [Ảnh](images/desktop-overview.png) |
| Tooltip pie | [Ảnh](images/mobile-donut-selection.png) | [Ảnh](images/desktop-donut-tooltip.png) |
| Hợp đồng nhận đủ 45 triệu | [Ảnh](images/mobile-contract-summary.png) | [Ảnh](images/desktop-contract-summary.png) |
| Nhập nhanh | [Ảnh](images/mobile-quick-entry.png) | [Ảnh](images/desktop-quick-entry.png) |
| Bộ lọc | [Ảnh](images/mobile-filter-sheet.png) | Bộ lọc trực tiếp trong trang |

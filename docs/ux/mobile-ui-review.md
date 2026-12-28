# Rà soát và thiết kế mobile — 28/12/2026

Áp dụng skill `ux-designer`. Kiểm tra bằng Chromium/Playwright với dữ liệu mẫu trong phiên trình duyệt cục bộ, không dùng dữ liệu tài khoản thật.

## Vấn đề và thay đổi

| Mức độ | Vấn đề trước sửa | Thay đổi |
| --- | --- | --- |
| Major | Thẻ tiền xếp thành cột dài, số liệu chính và phụ có cùng trọng lượng | Tổng tài sản nổi bật; thu/chi cạnh nhau; chỉ số phụ cùng một nhóm; thẻ số tiền dùng lưới thích ứng ở Tài khoản, Tài sản, Thu nhập, Tiết kiệm, Ngân sách và Báo cáo. |
| Major | Tóm tắt bộ lọc bị cắt, lựa chọn nhỏ và khó đọc trên điện thoại | Nhãn lựa chọn xuống dòng; nút bộ lọc có số điều kiện; bảng từ dưới lên với trường 48px, đặt lại và xem kết quả; các nguồn thu được xuống dòng trong bảng lọc. |
| Major | Chọn lát biểu đồ làm thay tổng ở giữa, các trang có tương tác khác nhau | Dùng chung `InteractiveDonut` ở Tổng quan, Báo cáo, Đầu tư, Nợ và Quỹ chung. Tổng giữ nguyên; lát được chọn tách ra; chi tiết bên dưới; chạm lại, Escape hoặc chạm ra ngoài để thu về. |
| Major | Ngân sách đặt số tổng sau biểu đồ; nhóm báo cáo cần cuộn ngang mới thấy đủ | Đưa tổng hạn mức/đã chi/còn lại/cảnh báo lên trước; nhóm báo cáo dùng ô chọn trên mobile. |
| Minor | Danh sách danh mục lặp lại dưới biểu đồ | Gộp vào danh sách chọn được bằng chạm và bàn phím; hiện 5 mục trước, có mở rộng. |
| Major | Nhãn ARIA thiếu role, vùng cuộn không nhận focus, màu phần trăm giảm thiếu tương phản | Sửa role biểu đồ, vùng cuộn có tên và focus, tăng tương phản chữ trong mobile light mode. Liên quan WCAG 1.4.3, 2.1.1, 4.1.2. |
| Minor | Dòng ngày chứa giờ 00:00:00 trong dữ liệu tổng hợp ngày | Ngày trong báo cáo và tiêu đề nhóm giao dịch được rút gọn, định dạng `vi-VN`. |

## Phạm vi đã mở trong trình duyệt

20 màn hình/tab ứng dụng cá nhân: Tổng quan; Giao dịch (danh sách, bảng, lịch, định kỳ); Tài khoản; Quỹ chung; Chia bill; Tài sản; Nguồn thu; Phiếu lương; Danh mục; Ngân sách; 6 hũ; Tiết kiệm; Nợ; Báo cáo; Lịch sử; Cài đặt; Bảng giá.

Thành phần bộ lọc dùng chung cũng được cập nhật ở các trang khác đang sử dụng nó. Trang quản trị yêu cầu phiên quản trị và không nằm trong lượt duyệt bằng phiên khách này.

## Kiểm chứng

- 20 màn hình/tab không tràn ngang ở 320px và 390px.
- Kiểm tra lại Tổng quan, Tài khoản, Tài sản, Thu nhập, Ngân sách, Tiết kiệm, Nợ, Báo cáo ở dark mode 320px và desktop 1440px; báo cáo ở zoom 200%.
- Chạm trực tiếp lát biểu đồ; chọn/bỏ chọn chú giải; tổng ở giữa giữ nguyên; chạm ra ngoài; bảo mật số dư; hover, Enter và Escape.
- Chọn tài khoản trong bộ lọc, xem kết quả, xác nhận nhãn và đặt lại.
- Axe trên nội dung Báo cáo: không có vi phạm tự động phát hiện thuộc WCAG 2 A/AA, 2.1 AA, 2.2 AA. Đây là lượt kiểm tra một màn hình, không phải chứng nhận toàn ứng dụng.
- Số tiền rất lớn, tên danh mục dài và trạng thái rỗng của Báo cáo/Nợ/Tiết kiệm được kiểm tra trên mobile.
- `pnpm build` thành công.
- `pnpm test`: 231/233 test qua. Hai test fallback catalog chứng khoán Việt Nam tại `src/server/marketData/finnhub.test.ts` và `src/server/marketData/yahooFinance.test.ts` lỗi. Chạy riêng hai file trên bản `HEAD` trước thay đổi UI cho cùng hai lỗi (33/35 qua); không sửa ngoài phạm vi UI.

## Ảnh giao diện

Dữ liệu mẫu; ảnh ở 390px.

- [Tổng quan mobile](images/mobile-overview.png)
- [Chọn một lát biểu đồ](images/mobile-donut-selection.png)
- [Bảng lọc mobile](images/mobile-filter-sheet.png)

## Điều chỉnh kích thước chart theo phản hồi

- Mobile: vùng vẽ chart tăng lên 300–320px; pie dùng khung 280–360px theo chiều rộng và bán kính ngoài 88%.
- Nhãn trục 9px, chú giải chart 10px; chú giải/chi tiết pie 11–12px; nhãn tổng 10px và số tổng 13px. Vùng chạm vẫn giữ 48px.
- Kiểm tra Báo cáo, Ngân sách, Nợ, Tiết kiệm, Tài sản tại 320px/390px: không tràn ngang, chọn lát không đổi tổng. Kích thước pie và cỡ chữ desktop được giữ nguyên.

# Finora UI/UX review — 08 Dec 2026

## Điều chỉnh visual sau phản hồi

Phản hồi mới cho biết bản trước bo tròn quá nhiều, padding lệch nhịp, font chưa thống nhất và màu bị nhạt. Đã đổi visual system: IBM Plex Sans cho body, MUI, nút và số; bỏ Inter riêng cho số. Light canvas chuyển sang paper-ivory/sage đậm hơn, màu brand xanh lá đậm hơn, accent lotus violet rõ hơn; màu KPI thu nhập/chi tiêu/dòng tiền dùng các bề mặt tinted có phân biệt. Bỏ rule ép mọi Paper về cùng một nền trắng.

Card nội dung đổi về 12px, button 8px, modal 18px; mobile KPI tăng padding từ khoảng 9px lên 12px, desktop lên 16px. Surface card có highlight trên và bóng tiếp xúc gọn hơn. Heading dashboard giảm weight; carousel tính năng nằm ngay dưới nhập nhanh trên mobile. Ảnh mới: `.taste-skill/plan-complete/overview-390.png`, `.taste-skill/plan-complete/overview-1440.png`, các route còn lại trong `.taste-skill/plan-complete/`.

Sau lượt đổi palette, 15 route mobile có 0 finding dưới 4.5:1 và 0 tràn ngang. Đã xác nhận computed font family của body, MUI typography và button cùng là IBM Plex Sans; font được tải trong browser.

## Cập nhật đợt hoàn thiện

Đợt review cuối dùng guest offline đã khởi tạo xong trên dev server. Lượt quét đầu tiên bị chụp ở splash screen nên đã loại bỏ kết quả; lượt thay thế vào được app thật và chụp 15 route mobile ở 390px. Inspector đo chữ hiển thị ở trạng thái mặc định, ghi nhận 0 cặp chữ/nền dưới 4.5:1 và không route nào tràn ngang. Bốn route desktop (tổng quan, giao dịch, báo cáo, cài đặt) không tràn ngang; content width 1430px trong viewport 1440px do vùng scrollbar ổn định. Ảnh và số đo mới ở `.taste-skill/plan-complete/`.

Các phát hiện tương phản đã xử lý trong lượt này: nhãn yêu thích ở sidebar, avatar tài khoản, nhãn/tổng tiền nhận và khoản phải thu, số dư dương trên dashboard, số tiền/lãi ở tài sản, nhãn Gold/Pro, bộ lọc dòng tiền ròng, chip mục yêu thích và chữ Chủ nhật trong lịch. Màu dùng token warning/income/expense/info/brand để giữ tông Lotus. Trọng số của một số giá trị lớn và tiêu đề Gold đã giảm. Quét lại sau sửa: 0 finding tương phản text trên 15 route mobile.

Đã bổ sung che số tiền tự do trong câu trả lời AI, nội dung thông báo/plan và chuỗi nhắc nợ; chế độ ẩn số dư giờ dùng chung `maskFinancialText`. Đây là rà soát code và UI guest hiện có, chưa chứng minh mọi chuỗi do từng model hoặc mọi trạng thái/session đặc biệt đều đã được che. Contrast sweep cũng chỉ chụp trạng thái mặc định, chưa tự động tab qua mọi focus/pressed/disabled state.

**Các mục chưa thể xác nhận trong môi trường hiện tại:** lưu rồi sửa thành công cho toàn bộ form nghiệp vụ; màn admin cần role admin; safe-area trên thiết bị iOS/Android thật. Guest settings đã lưu thành công trước đó và validation rỗng của sáu form đã được xem, nhưng không thay thế create/edit. Safe-area có CSS `env(safe-area-inset-*)` và đã kiểm tra ở viewport mô phỏng; không có xác nhận trên phần cứng.

Production build chạy qua TypeScript và Vite sau đợt cập nhật. Vite có cảnh báo chunk ứng dụng chính vượt 1.5 MB sau minify và cảnh báo annotation `@__PURE__` trong Zod dependency; đây không phải lỗi build.

## Phạm vi và cách đánh giá

Đánh giá giao diện hiện tại theo yêu cầu: light theme lấy cảm hứng Kanagawa Lotus, bề mặt card cong và có cảm giác nổi nhẹ, bố cục bớt cứng, trải nghiệm mobile tốt hơn và có slider/đường dẫn để khám phá tính năng. Kiểm tra mã theme, dashboard, card tổng quan, layout và landing/auth; dùng taste-skill app inspector ở 1440, 768 và 390 px.

**Giới hạn:** route `/` đang hiển thị màn đăng nhập/đăng ký khi chưa xác thực. Vì vậy ảnh và phép đo định lượng bên dưới là của màn auth; dashboard được đánh giá từ mã nguồn, chưa có ảnh trạng thái đã đăng nhập để kết luận về nhịp bố cục thực tế. Inspector được chạy bằng Node 22 qua `npx` do môi trường mặc định là Node 20.18.0.

**Bổ sung sau khi đăng nhập tài khoản test:** đã xem dashboard thật ở 1440, 768 và 390px; ảnh dashboard bên dưới là căn cứ cho phần đánh giá dashboard. Màn auth vẫn là căn cứ riêng cho số đo inspector ban đầu. Việc chạy inspector trực tiếp trên URL tạm bị dừng ở splash screen, nên không dùng số đo đó để chấm dashboard.

Ảnh trước khi chỉnh (không có chỉnh sửa giao diện trong lượt review):

- Desktop: `.taste-skill/before/desktop-fold.jpg`, `.taste-skill/before/desktop-page-01.jpg`
- Tablet: `.taste-skill/before/tablet-fold.jpg`, `.taste-skill/before/tablet-page-01.jpg`
- Mobile: `.taste-skill/before/mobile-fold.jpg`, `.taste-skill/before/mobile-page-01.jpg`
- Số đo đầy đủ: `.taste-skill/before/report.json`

Dashboard sau đăng nhập:

- Desktop: `.taste-skill/dashboard-before/desktop-fold.jpg`, `.taste-skill/dashboard-before/desktop-page.jpg`
- Tablet: `.taste-skill/dashboard-before/tablet-fold.jpg`, `.taste-skill/dashboard-before/tablet-page.jpg`
- Mobile: `.taste-skill/dashboard-before/mobile-fold.jpg`, `.taste-skill/dashboard-before/mobile-page.jpg`

## Tóm tắt baseline trước khi triển khai

Hệ thống đã có nền tảng tốt để làm lại nhất quán: `FINORA_TOKENS`, `getFinoraTheme`, các biến thể card và theme sáng/tối dùng chung. Nhưng light theme hiện nghiêng hồng/kem (`#FCECEF`, `#FFF3EF`) và màu hồng thương hiệu, chưa có cảm giác Lotus dịu mát. MUI card đang đặt radius 8px, shadow bằng 0; các card dashboard tự đặt radius 8px và viền 1px. Cách này giải thích cảm giác phẳng/cứng mà người dùng phản ánh. Một số component còn dùng màu trực tiếp hoặc màu semantic lệch palette, làm giao diện khó đồng bộ.

## Plan cải tiến

Trạng thái audit: **đã hoàn tất phần có thể kiểm chứng trong môi trường hiện có; còn các xác minh cần dữ liệu/quyền/thiết bị riêng**. Đã chụp 15 route mobile trong guest session hợp lệ, không tràn ngang và không còn text finding dưới 4.5:1 ở trạng thái mặc định. Bốn route chính cũng đã xem ở desktop; xem cập nhật đợt hoàn thiện phía trên để biết giới hạn của phép đo. Luồng guest settings đã lưu được. Create/edit nghiệp vụ, route admin và safe-area phần cứng vẫn chưa được xác minh; không đánh dấu hoàn tất các mục này khi chưa chạy được đúng điều kiện.

### P0 — quyền riêng tư và tính rõ ràng

- [x] Dashboard: đồng bộ ẩn số tiền ở số dư tiền mặt, trung bình chi tiêu, ngân sách, khoản nợ sắp đến hạn, insight, chart tooltip/axis và bảng giao dịch khi bật chế độ riêng tư.
- [x] Đã thêm privacy toggle dùng chung và áp `PrivateAmount` cho các widget/luồng tài sản ròng, dự phóng tài sản, danh mục đầu tư, chia sẻ gia đình, đối soát và thuế; selector tài khoản, tooltip, toast ghi nhận tiền, chip lọc và nhãn kỳ lương đã được rà thêm. [ ] Chưa chứng minh coverage tuyệt đối cho nội dung ghi chú được tạo sẵn, chuỗi AI và mọi trạng thái/route.
- [x] Đổi accent auth “Dùng ngay” và một số màu dashboard/admin theo Lotus/semantic tokens. [x] Đo contrast text mặc định qua 15 route mobile; chưa quét toàn bộ focus/pressed/disabled state.
- [x] Nội dung mobile có bottom safe-area; bottom nav ẩn khi dialog/drawer, dialog role hoặc bàn phím mở. Cần xác nhận trên thiết bị iOS/Android.

### P1 — nền tảng theme Lotus và hệ component

- [x] Áp light palette lấy cảm hứng Kanagawa Lotus vào design tokens, CSS và MUI; semantic income/expense vẫn riêng. [x] Đã review contrast mặc định qua 15 route mobile và chỉnh các màu phát hiện dưới ngưỡng.
- [ ] MUI theme và các màn tài chính chính đã chuyển một phần màu semantic sang tokens, nhưng chưa hợp nhất hoàn toàn. Vẫn còn hard-code trong SmartQuickEntry, camera, Layout, landing và nhiều feature phụ; cần rà theo vai trò màu thay vì thay hàng loạt để tránh đổi màu minh họa/trạng thái.
- [x] Tăng radius card/dialog và áp shadow/surface ở theme chung; giảm shadow tĩnh để card vẫn có highlight nổi nhưng không tạo cảm giác panel bay. [ ] Chưa rà toàn bộ Paper/card, form và table để xác nhận phân cấp radius trên mọi màn.
- [x] Bỏ glow gauge, chuyển vùng trạng thái sang màu semantic trầm và hỗ trợ ẩn trị số theo privacy toggle dashboard.
- [x] Có focus ring theo theme, button text mobile 44px, input 16px, select 44px; gauge hỗ trợ reduced-motion. [ ] Chưa rà sentence case, toàn bộ focus/pressed state, hoặc reduced-motion của mọi component.

### P1 — mobile layout và điều hướng

- [x] Ẩn streak và nút Pro trên mobile; giữ sync, theme, notification. Còn đánh giá lại bằng screenshot mobile.
- [x] Dashboard mobile gom bộ chọn tháng, privacy toggle và Hướng dẫn vào cùng hàng điều khiển co giãn.
- [x] Reports mở mặc định ở Dòng tiền; dashboard có nút mở/thu gọn phần gauge, phân tích, lịch và hoạt động trên mobile. Còn kiểm tra trực quan độ dài sau thay đổi.
- [x] Chuyển summary thành hai cột trên mobile, số chênh lệch chiếm hàng riêng; tăng cỡ chữ và bỏ uppercase dày.
- [x] Tab Báo cáo cuộn ngang, có vùng chạm 44px; mặc định vào Dòng tiền để trang gọn hơn.
- [x] Các chip lọc giao dịch, tab báo cáo, bảng lịch sử lương và kỳ lương có vùng cuộn được đặt tên, focus bằng bàn phím và scroll control/scroll behavior. Review screenshot guest 1440/768/390 không phát hiện tràn ngang; tab báo cáo có nút cuộn và tab lương rút gọn nhãn trên mobile.
- [x] Shell áp dụng bottom safe-area và ẩn bottom nav khi dialog/bàn phím mở. [ ] Chưa xác nhận trên iOS/Android thực tế.

### P2 — khám phá tính năng và hoàn thiện

- [x] Thêm carousel khám phá 3 tính năng trên mobile dashboard: swipe, nút trước/sau, trạng thái tiến độ, ẩn lưu lại, không autoplay.
- [x] Empty state ngân sách có CTA “Tạo ngân sách”; không thêm số liệu giả.
- [x] Đã mở form giao dịch, import sao kê, tài khoản, ngân sách, mục tiêu và khoản nợ ở 390px; không có tràn ngang. Submit rỗng báo lỗi ở tài khoản/ngân sách/mục tiêu/nợ; giao dịch chưa bật Lưu khi thiếu số tiền. Stepper import mobile đã rút thành nhãn bước + tiến độ.
- [x] Cài đặt guest: email tùy chọn; lưu thành công đã xác minh trong phiên guest tạm.
- [ ] Còn kiểm tra tạo/lưu hợp lệ và edit flow cho giao dịch, tài khoản, ngân sách, mục tiêu, khoản nợ; cài đặt trên tài khoản đăng nhập.
- [ ] Review trực quan admin bằng tài khoản có quyền admin riêng; hiện chưa nằm trong phạm vi ảnh.
- [x] Đã chạy production inspector trên auth ở 1440/768/390px; 15 route người dùng được chụp/đo ở 390px bằng guest offline, bốn route được đo thêm ở 1440px. Drawer mobile đã mở và xem ở 390px; cài đặt guest lưu thành công. Còn luồng form create/edit; route admin vẫn cần role admin.

### Tiến độ triển khai

- [x] Đợt 1a: khắc phục các giá trị tiền chưa được che trong chế độ ẩn số dư của dashboard, gồm phụ đề tài sản, trung bình chi tiêu, phần ngân sách/nợ và các điểm hiển thị trong insight, biểu đồ, tooltip, danh sách và chế độ toàn màn hình.
- [x] Đợt 1b: toggle toàn app, component che số dùng chung, nhiều widget/detail, selector và thông báo đã cập nhật. [ ] Rà nốt ghi chú/template AI và coverage theo session.
- [ ] Đợt 2: Lotus base, card radius/shadow và một phần màu semantic các màn tài chính đã token hóa; vẫn còn hard-code theo feature cần rà riêng.
- [ ] Đợt 3: dashboard compact toggle, reports tabs, giao dịch summary, scroll regions và bottom-nav rules đã cập nhật; còn xác minh layout/table trên thiết bị thực.
- [ ] Đợt 4: carousel đã thêm; production inspector chạy trên auth. Còn review app routes, drawer, form và role admin.

## Kết quả audit plan sau các đợt triển khai

**Chưa thể đánh dấu plan hoàn tất.** Build chỉ xác nhận TypeScript/Vite tạo được bundle; chưa xác nhận giao diện, contrast, luồng form hay privacy coverage tuyệt đối. Những phần cần quyền/môi trường riêng được giữ mở thay vì ghi nhận hoàn tất khi chưa kiểm chứng.

Đã triển khai trong code: guest offline có thể lưu cài đặt hồ sơ mà không cần email; palette Lotus cơ bản và MUI surfaces; card/dialog radius và shadow chung; gauge bỏ glow; privacy toggle và che số tiền ở nhiều màn/widget; mobile header/dashboard collapse; tab Reports và summary giao dịch; carousel tính năng; bottom-nav/safe-area rules; CTA empty state ngân sách; chuyển một phần màu thu nhập sang semantic tokens.

Còn mở: (1) rà tuyệt đối privacy coverage cho mọi trạng thái, đặc biệt nội dung AI/template; (2) rà hard-code color/radius và contrast trên toàn bộ route/state; (3) hoàn tất valid create/edit cho form nghiệp vụ; (4) review admin bằng role admin; (5) xác nhận safe-area trên iOS/Android thật. Drawer đã xem ở 390px, cài đặt guest đã lưu thành công; phát hiện và sửa điều kiện email bắt buộc không phù hợp với guest offline. Sáu form đầu tiên đã được mở và đo ở 390px; đã quan sát validation rỗng cho tài khoản/ngân sách/mục tiêu/nợ, import stepper được chỉnh sau screenshot review. Settings guest đã lưu thành công không cần email; drawer mobile đã được mở và quan sát trực quan. 15 route người dùng đã được chụp bằng guest offline ở ba kích cỡ (`.taste-skill/app-after/`), không có overflow ngang; screenshot không thay thế việc click từng thao tác. Auth được chạy production inspector và xem trực tiếp ở 1440/768/390; headline còn 2 dòng, có h1, không overflow ngang và không còn finding contrast/no-title/button shadow. Khối trial trên panel tối, badge light, shadow card và khoảng trống đầu mobile đã chỉnh. Report tại `.taste-skill/after-auth-final/`; dialog ảnh và metadata ở `.taste-skill/forms-after/`.

## Danh sách review theo màn

Ảnh fold ở `.taste-skill/all-screens/<route>-1440.jpg` và `<route>-390.jpg`; bảng dưới ghi các vấn đề và việc cần làm cụ thể. Chiều cao là tổng chiều dài trang khi mở route bằng dữ liệu test, không phải lỗi tự thân.

| Màn | Chiều cao desktop / mobile | Nhận xét và mục trong plan |
| --- | ---: | --- |
| Tổng quan | 3,318 / 5,643 px | Bốn KPI + ba KPI + bốn gauge làm trang mobile rất dài; ẩn số dư còn lộ tiền mặt ở phụ đề; nav phủ nội dung. Ưu tiên P0 quyền riêng tư và P1 rút gọn gauge/nav. |
| Giao dịch | 2,990 / 3,524 px | Summary ba cột làm nhãn và số tiền gãy nhiều dòng ở 390px; chip danh mục bị cắt ở mép; cần layout summary mobile và affordance cuộn chip. |
| Tài khoản | 1,194 / 2,289 px | Các thẻ tài khoản 2 cột vẫn đọc được; cần áp hệ card/radius mới, kiểm tra phần chuyển số dư và đa tiền tệ ở trạng thái form. |
| Tài sản & đầu tư | 1,683 / 3,542 px | Có nhiều KPI/nguồn dữ liệu và thao tác ở đầu; mobile dài, cần phân nhóm/chia tab và kiểm tra biểu đồ/bảng tài sản khi cuộn. |
| Thu nhập & hợp đồng | 1,078 / 1,453 px | KPI 4 cột desktop phải xếp lại mobile; các tab nguồn thu/phiếu lương cần pattern thống nhất và nhãn không bị ép. |
| Lương & thuế (tab) | 1,187 / 1,968 px | Tabs phụ và bộ chọn kỳ lương vượt bề ngang nhìn thấy ở mobile; điều khiển kỳ bị cắt. Đưa vào P1 kiểm tra tabs, kỳ lương và bảng trên mobile. |
| Danh mục | 1,165 / 3,394 px | Danh sách nhiều danh mục thành trang mobile dài; cần nhóm thu/chi rõ, có tìm kiếm/thu gọn và xem thêm nếu danh sách dài. |
| Ngân sách | 900 / 883 px | Trạng thái rỗng tháng 12 hiển thị rõ, nhưng CTA tạo ngân sách là tác vụ chính cần nổi bật khi chưa có ngân sách. Áp tone surface mới và xác minh empty state. |
| Mục tiêu tiết kiệm | 900 / 1,554 px | Các mục tiêu dễ hiểu, nhưng nhiều card mục tiêu tạo chiều dài; giữ tiến độ/số còn thiếu nổi bật, gộp chỉ số tổng gọn hơn. |
| Nợ & cho vay | 900 / 1,301 px | Hướng cấu trúc tổng nợ/phải thu dễ đọc; cần xác nhận phân cấp khoản đến hạn, trạng thái và hành động nhắc nợ; đồng bộ màu semantic. |
| Báo cáo & thống kê | 5,188 / 8,073 px | Mobile rất dài, bốn gauge và các nhóm báo cáo xếp tuần tự; 5 tab tự xuống hai hàng. Rút gọn sâu, chuyển tab sang scroller/selector và làm báo cáo theo câu hỏi người dùng. |
| Cài đặt | 1,503 / 3,256 px | Nhiều nhóm cài đặt nối dọc; cần phân nhóm theo tác vụ, có điều hướng mục lục/section và kiểm tra form dài, lưu thay đổi. |
| Bảng giá | 1,722 / 2,719 px | Các gói và FAQ dài nhưng đọc được; giữ điều kiện/giá/đăng ký minh bạch, xếp gói thành một cột có so sánh dễ quét ở mobile. |
| Lịch | 970 / 967 px | Calendar gọn và dữ liệu tháng rõ; kiểm tra khả năng chạm từng ngày, bộ lọc và không bị bottom nav che phần cuối. |
| Định kỳ | 900 / 1,555 px | Có trạng thái đến hạn/sắp đến hạn và hành động ghi nhận; ưu tiên phân biệt rõ đến hạn với đang chạy, giữ CTA chính trên mobile. |
| Đăng nhập/đăng ký | 1.3 screens / 1.3 screens | Inspector đã bắt headline 3 dòng desktop, 2.3:1 cho link dùng ngay, bóng và khoảng trắng trong card; xem ROUND 1. |
| Landing | chưa review trong lượt đăng nhập | Đã bị inspector ghi nhận ban đầu cùng route auth do route mặc định; cần review riêng nội dung landing sau khi app screens xong nếu yêu cầu restyle cả website công khai. |

Lưu ý: trang báo cáo và tổng quan dài do nội dung tài chính phong phú; mục tiêu là giúp người dùng nắm phần quan trọng sớm, không xóa dữ liệu có ích. Các ảnh mobile/desktop là screenshot đầu trang, ngoại trừ ảnh dashboard full-page; chưa click từng control để kiểm chứng luồng nghiệp vụ.

## ROUND 1 — trạng thái hiện tại

Seen in one second: màn chia đôi xanh đậm và hồng nhạt; biểu mẫu đăng nhập là hành động chính.

Idea (one sentence): Finora giúp người dùng theo dõi dòng tiền và tài sản, nhưng màn đăng nhập đang dành gần nửa khung desktop cho thông điệp thương hiệu thay vì cho thấy rõ sản phẩm.

Live thing: dùng trực tiếp không cần tài khoản; trạng thái hiển thị là lựa chọn lưu trữ trên máy.

Layout words by section: auth desktop = split / auth mobile = form stack.

Scores: design 5 · usability 6 · creativity 5 · content 6 → overall 5.8

Caps applied: inspector phát hiện headline 3 dòng trên desktop; gradient, bóng trên nút/card, độ tương phản 2.3:1, vùng nội dung lệch khung, khoảng trống 144px trong card và chữ mobile nhỏ. Điểm tổng bị giới hạn tối đa 6 bởi lỗi inspector. Đây là điểm cho màn auth được chụp, không đại diện cho dashboard.

Top three problems (most visible first), each with the screenshot it shows in and the fix:

1. Headline chia hero thành ba dòng; thông điệp phụ trong card sáng gần như không đọc được trên nền sáng — `desktop-fold.jpg`. Rút headline về tối đa hai dòng và kiểm tra tương phản cho mọi cặp màu văn bản/nền.
2. Màn đăng nhập có khoảng trống trong card lợi ích và phần nội dung không cân khung; trên mobile thương hiệu VIP chiếm chỗ trong header còn form/label khá nhỏ — `desktop-fold.jpg`, `mobile-fold.jpg`. Thu gọn lợi ích thành nội dung ngắn, tăng cỡ chữ và ưu tiên form; chuyển nội dung giới thiệu sang carousel riêng.
3. Màu nền hồng/kem cùng gradient xanh đậm, bóng nút và nhiều accent không cùng một bảng màu — `desktop-fold.jpg`. Đưa các vai trò màu về token; dùng Lotus làm ground/ink/accent, chỉ giữ màu trạng thái tài chính cho dữ liệu.

## Các phát hiện chính từ mã nguồn

## ROUND 2 — dashboard đã đăng nhập

Seen in one second: tổng quan tài chính với KPI, bộ gauge sức khỏe và điều hướng cố định.

Idea (one sentence): dashboard gom nhiều công cụ tài chính hữu ích, nhưng các khối KPI, gauge, biểu đồ, lịch và giao dịch tranh nhau độ nổi bật.

Live thing: tháng có thể đổi; có nhập nhanh, ẩn số dư và điều hướng nhanh tới các module.

Layout words by section: shell = sidebar/header / KPI = card grid / gauges = card stack trên mobile, 2 cột trên desktop / cashflow = chart panel / lịch = calendar panel / giao dịch = list.

Scores: chưa chấm điểm tổng hợp — ảnh đủ để xác nhận vấn đề bố cục, nhưng không chạy được inspector trên dashboard production. Điểm ở ROUND 1 chỉ áp dụng cho auth.

Caps applied: thanh bottom navigation che một phần nội dung khi đang cuộn; menu top ở mobile dày đặc; chưa đo định lượng overflow/contrast trên dashboard.

Top three problems (most visible first), each with the screenshot it shows in and the fix:

1. Mobile biến dashboard thành một cột rất dài: 4 gauge lớn lần lượt chiếm gần trọn màn trước khi tới biểu đồ, lịch và giao dịch (`mobile-page.jpg`). Gom gauge thành một cụm compact hoặc 1 gauge chính + các chỉ số phụ; cho phép mở chi tiết, giảm độ cao của card.
2. Header trên mobile nhồi hamburger, logo, đồng bộ, streak, VIP, theme, thông báo và avatar; bộ chọn tháng/hướng dẫn còn tách thành các hàng riêng (`mobile-fold.jpg`). Giữ 3–4 điều khiển thường dùng ở top bar; chuyển phần còn lại vào menu/tray; đặt chọn tháng và hướng dẫn trên cùng một hàng có responsive.
3. Bottom navigation nổi đè lên nội dung dashboard ở cả tablet và mobile (`tablet-fold.jpg`, `mobile-page.jpg`). Thêm vùng đệm dưới đúng bằng chiều cao nav và safe-area; xác nhận nav không che hành động/tiêu đề khi cuộn, bàn phím mở hoặc dialog xuất hiện.

### Phát hiện riêng từ dashboard đã đăng nhập

- **Mật độ KPI cao:** 4 thẻ tổng quan cộng thêm 3 KPI hàng dưới và bộ 4 gauge xuất hiện sớm. Trên desktop chúng vẫn đọc được nhưng tạo cảm giác nhiều card đồng hạng; trên mobile nên làm nổi 1 số liệu chính và cho các metric phụ gọn hơn.
- **Card nổi hiện tại chưa tạo chiều sâu có chủ ý:** radius nhỏ, outline hồng mảnh và shadow yếu tạo cảm giác nhiều ô đặt trên nền hồng, chưa giống bề mặt nổi mềm. Áp dụng một cặp highlight/shadow tinh tế theo token cho card tương tác; card dữ liệu tĩnh dùng tone surface để tránh hiệu ứng “mọi thứ đều nổi”.
- **Gauge dùng màu tím sáng và glow** khác hệ màu của light theme, đồng thời mỗi gauge là một panel cao. Giảm glow, đồng bộ hue với semantic data và làm gauge compact; vẫn giữ nhãn/trị số để không phụ thuộc riêng màu.
- **Khối KPI hiển thị chữ nhỏ và viết hoa dày**, đặc biệt mobile. Dùng sentence case, nới nhãn lên 13–14px và ngắt dòng có chủ đích cho “Tổng tài sản & số dư”.
- **Ẩn số dư chưa ẩn mọi số tiền phụ:** trong trạng thái số dư bị che, dòng phụ vẫn hiện “Tiền mặt: 401.2 tr” ở thẻ tổng tài sản. Cần rà toàn bộ dashboard để cùng một chế độ riêng tư che số tiền ở phụ đề, tooltip, widget ghim và giao dịch; đây là ưu tiên bảo mật hiển thị.
- **Nội dung thực tế có độ dài và độ phong phú tốt:** dashboard có lịch, dòng tiền, giao dịch gần đây, ngân sách, tài khoản và mục tiêu; giữ các dữ liệu này khi giảm độ cao, không xóa để tạo dashboard rỗng.
- **Ý tưởng slider:** hiện có điều khiển dạng carousel cho nhóm gauge, nhưng chưa thấy vùng “tính năng mới”. Không nên thêm một slider marketing nữa vào dashboard vốn đã dài. Nếu cần giới thiệu tính năng mới, đặt một carousel 3–4 slide có thể bỏ qua trong Help/Khám phá hoặc chỉ hiện với tài khoản mới; không tự chạy, hỗ trợ swipe và nút trước/sau, tách khỏi nội dung tài chính chính.

### P0 — làm trước khi restyle diện rộng

- **Chốt bảng màu light theme có tương phản:** hiện `appBg #FCECEF`, `surface #FFF3EF`, viền hồng nhạt và primary `#A94F70`. Nên thay bằng nền Lotus trung tính mát, surface sáng hơn nền một bậc, ink xanh than/đen mực, accent xanh ngọc hoặc xanh lá trầm; vàng Lotus chỉ dùng điểm nhấn nhỏ. Màu thu/chi/lãi/lỗ giữ vai trò semantic, không thay bằng màu thương hiệu.
- **Dùng token thống nhất:** `designTokens.ts` và `muiTheme.ts` có các giá trị song song; `FinancialOverviewCards.tsx` dùng nhiều `sx` và màu trực tiếp. Tập trung palette, radius, shadow/elevation, spacing và focus ring vào token/theme; thay các giá trị rải rác theo từng màn theo từng đợt.
- **Xác định độ nổi “3D” bằng hai lớp có kiểm soát:** radius lớn hơn và nhất quán (khoảng 16–22px cho card lớn); nền card tách nhẹ khỏi app background; viền sáng phía trên + viền tối rất nhẹ phía dưới; shadow khuếch tán thấp, chỉ một cấp elevation khi nghỉ và cấp hover nhích lên. Tránh viền dày/đậm hoặc shadow đen làm card giống nút nhấn. Giữ bảng và vùng nhập liệu gọn hơn card tổng quan.
- **Tăng cỡ chữ mobile:** inspector đo 53% chữ màn auth 390px dưới 13px. Đặt body/label chính 14–16px, nội dung phụ 12–13px; không thu nhỏ nút và trường nhập để nhồi nội dung.

### P1 — cấu trúc và trải nghiệm

- **Giảm cảm giác “nhiều ô bằng nhau”:** dashboard có 4 KPI trên desktop và 2 cột trên mobile. Trên mobile nên ưu tiên số liệu quan trọng nhất, các chỉ số phụ thành dải cuộn ngang có dấu hiệu tràn rõ ràng hoặc carousel có chấm/trạng thái; không biến mọi panel thành cùng một card nổi.
- **Carousel tính năng mới:** đặt một vùng “Khám phá Finora” ngay sau phần tổng quan trên mobile, tối đa 3–4 slide, mỗi slide một tính năng + lợi ích + hành động mở đúng module. Hỗ trợ swipe, nút trước/sau và chấm tiến độ; có thể bỏ qua/ẩn sau khi xem. Không tự chạy nhanh; giữ nội dung đọc được khi tắt motion. Slider chỉ nên dùng cho khám phá nội dung, không cho thao tác ghi nhận số liệu quan trọng.
- **Tạo nhịp bằng nhóm và mật độ:** dashboard hiện có thể chứa calendar, biểu đồ, phân tích chi tiêu, module ghim và giao dịch. Xếp theo câu hỏi “tình hình tháng này thế nào?” trước, hành động thêm giao dịch kế tiếp, rồi phân tích và lịch sử. Cho phép thu gọn nhóm phụ, nhưng giữ tổng quan và tác vụ thường dùng nổi bật.
- **Header/auth:** trên desktop split auth tạo nhận diện nhưng khối VIP có chữ rất nhạt. Trên mobile ẩn hero thương hiệu dài, giữ logo nhỏ, trạng thái đăng nhập/đăng ký và form; lợi ích dùng thử nên hiển thị bằng chữ đủ tương phản.
- **Slider/scroll ngang:** dự án có `HorizontalScrollBox`; cần kiểm tra các widget ở 390px để bảo đảm có phần card kế tiếp hé lộ, snap hợp lý, focus bàn phím và không làm nội dung quan trọng bị khuất.

### P2 — độ hoàn thiện

- Thống nhất viền, radius, khoảng cách và hover/focus/pressed cho Paper/Card/dialog/drawer; card chỉ có hover lift nếu card thực sự có thể mở.
- Kiểm tra contrast theo từng state, đặc biệt màu thu nhập xanh trên surface sáng; inspector đã bắt gặp `#10B981` trên `#FFF3EF` đạt 2.3:1.
- Kiểm tra biểu đồ trên nền Lotus: giảm lưới/đường viền, chọn màu series có ý nghĩa và kèm nhãn/legend rõ; không áp màu pastel vào dữ liệu cần so sánh chính xác.
- Bảo đảm prefers-reduced-motion, trạng thái focus nhìn thấy được, điều khiển carousel bằng bàn phím và vùng chạm đủ lớn.

## Hướng visual đề xuất

Kanagawa Lotus nên được dùng như **tham chiếu chất liệu và sắc độ**, không phủ toàn app bằng hồng: nền sáng dịu hơi xanh/ghi, surface trắng ngà sạch, chữ mực tối, viền tím-xám mảnh, accent xanh lục/ngọc trầm; vàng ấm làm dấu nhỏ. Phân cấp nổi bằng tone + highlight/rim + shadow mềm rất nhẹ. Dùng gradient chỉ nếu đó là hình ảnh/hero có chủ đích; tránh gradient trang trí trong dashboard. Màu trạng thái tài chính phải giữ phân biệt bằng nhãn/biểu tượng và không chỉ dựa vào màu.

## Thứ tự thực hiện đề xuất

1. Chốt palette Lotus và semantic colors, đo contrast.
2. Chuẩn hóa token elevation/radius và MUI theme; áp vào app shell, card tổng quan và form.
3. Điều chỉnh dashboard mobile: thứ bậc KPI, mật độ, cuộn ngang có affordance.
4. Thêm carousel khám phá tính năng trên mobile, có điều khiển truy cập được.
5. Chụp lại dashboard đã đăng nhập và auth tại 1440/768/390; so sánh trước/sau và kiểm tra luồng điều hướng, form, menu.

## Điều kiện để review vòng sau

Đã chụp dashboard có dữ liệu mẫu/đã đăng nhập ở desktop/tablet/mobile. Sau khi có redesign, chạy inspector trên bản production và review lại ảnh ở ba kích thước. Các số điểm trong ROUND 1 là của màn đăng nhập hiện tại; không dùng để kết luận dashboard chưa được chụp.

## Audit bổ sung — light theme, chữ và cảm giác “AI” (08-12-2026)

> Ghi chú: phần dưới là review giao diện hiện tại sau các đợt triển khai; các bảng “baseline” phía trên ghi nhận trạng thái trước redesign.

### Bằng chứng xem trực tiếp

- Đã xem ảnh dashboard desktop/mobile và giao dịch mobile ở `.taste-skill/app-after/overview-1440.jpg`, `.taste-skill/app-after/overview-390.jpg`, `.taste-skill/app-after/transactions-390.jpg`; đồng thời xem cài đặt và drawer ở `.taste-skill/forms-after/settings-390.jpg` và `.taste-skill/app-after/menu-390.jpg`.
- Light canvas hiện dùng `#F2ECBC` (vàng chanh nhạt), card `#FBF7E7`, surface phụ `#E5DDB0`. Vì canvas và card chỉ đạt tương phản màu **1.12:1**, nhiều card trông gần như chìm vào nền; viền subtle đạt **1.38:1**. Đây là lý do có cơ sở cho cảm giác khó tách khối, dù chữ chính đủ đậm.
- `#43436C` đạt **7.75:1** trên canvas và **8.66:1** trên card; `#545464` đạt lần lượt **6.19:1** và **6.91:1**. Tuy vậy `#716E61` trên canvas chỉ **4.26:1** (không đạt AA cho chữ thường), `#8A8980` chỉ **2.93:1**, và primary `#4F756D` trên canvas **4.27:1**. Vấn đề tương phản tập trung ở chữ phụ/disabled, một số nút hoặc trạng thái màu brand, và đường biên surface — không phải toàn bộ chữ đều thiếu tương phản.
- Ảnh dashboard cho thấy KPI label in hoa đậm, phần lớn tiêu đề card và nút có trọng lượng thị giác cao; đồng thời nhiều icon nằm trong ô tint và phần lớn nội dung được bọc trong card bo tròn. Dấu hiệu này khiến dashboard giống một kit/template UI phổ biến hơn là công cụ tài chính có giọng riêng.
- Theme đặt `Inter` trước `Be Vietnam Pro` ở token và MUI, trong khi HTML cũng tải Be Vietnam Pro. Vì vậy phần lớn chữ Việt ưu tiên Inter. Sweep mã nguồn tìm được 109 khai báo `fontWeight >= 700` trong `Dashboard.tsx` và khoảng 1.490 khai báo trong TSX toàn app (đây là số khai báo mã, không phải số phần tử render cùng lúc). Dashboard cũng có nhiều tracking dương và label uppercase. Đây là nguồn chính làm chữ nhìn nặng/rộng; không thấy bằng chứng CSS kéo giãn ngang font.

### Nhận định theo mức ưu tiên

1. **P0 — nền và bề mặt:** đưa light canvas ra khỏi vàng chanh; chọn nền xám ngà hoặc sage rất nhạt, card gần trắng, surface phụ chỉ đổi một bước và viền trung tính rõ hơn. Giữ lotus/mauve làm accent ít dùng; không tô cả màn hình bằng màu nền vàng. Bảo đảm text phụ thường vẫn từ 4.5:1 trở lên, và icon/biên điều khiển có tương phản đủ nhận ra.
2. **P0 — kiểu chữ:** ưu tiên Be Vietnam Pro cho nội dung tiếng Việt, giữ Inter/tabular numerals cho số liệu nếu cần. Hạ heading thường về 600, tiêu đề card 550–600, nút 500–550; dành 700–800 cho một KPI chính hoặc điểm nhấn duy nhất. Dùng sentence case cho KPI/section labels, bỏ letter spacing dương khỏi nội dung thường và tránh all-caps nhỏ.
3. **P1 — bớt “kit card”:** chỉ giữ bề mặt nổi cho hành động/nhóm thật sự độc lập. Cho summary phụ, biểu đồ và danh sách sống trên cùng surface với divider; bỏ icon tint khỏi các card không cần state; giảm số card lồng card và mức bo tròn lặp lại. Giữ một KPI chính, sau đó dùng hàng dữ liệu gọn cho các số phụ.
4. **P1 — thứ tự trên mobile:** carousel khám phá hiện chiếm một panel cao ngay trước nhóm tổng quan. Thu thành dải khám phá gọn hoặc đặt sau các số liệu tháng để người dùng thấy tình hình tài chính trước.

### Trình tự sửa đề xuất

1. Sửa ba nhóm token light (canvas/surface, text-muted/disabled, brand/control) rồi đo lại contrast.
2. Đổi thứ tự font sang Be Vietnam Pro cho tiếng Việt; hạ weight và xóa tracking/all-caps ở app shell, dashboard, giao dịch và settings trước.
3. Làm lại dashboard theo một số liệu chính + các summary ít khung; áp nguyên tắc đó cho giao dịch/settings sau khi review ảnh mới.
4. Chụp lại 1440/768/390 và xem trước khi lan rộng. Không chỉnh màu theo cảm giác mà chưa xác minh cặp text/surface.

**Kết luận review:** phản hồi “light theme khó nhìn, chữ nặng và giao diện giống AI” được ảnh và mã hiện tại ủng hộ. Màu chữ chính nhìn chung có tương phản tốt; điểm yếu đo được là nền/card quá gần nhau, màu muted/disabled chưa đạt, và phân cấp chữ/khung card bị dùng dày. Chưa thay đổi giao diện trong audit này; đây là căn cứ cho vòng restyle kế tiếp.

### Kết quả triển khai sau audit

- Đổi light canvas sang `#E7E9E3`, surface sang `#FCFBF8`, nền phụ sang neutral sage và viền sang xám trung tính. Cặp text primary/canvas hiện **9.54:1**, secondary/canvas **6.59:1**, muted/canvas **4.98:1**, disabled/canvas **4.50:1**, brand/canvas **5.03:1**. Viền subtle/card đạt **1.94:1**, viền strong **3.20:1**.
- Stack nội dung hiện thống nhất IBM Plex Sans (được tải qua Google Fonts và dùng trong CSS/MUI). MUI heading, caption, table heading và button được hạ về weight nhẹ hơn; heading dùng sentence case, bỏ tracking rộng ở nhóm summary.
- Dashboard có một KPI chính rộng hơn các số còn lại ở desktop; 3 số liệu an toàn phụ được gom vào một dải có divider. Icon KPI không còn nền tint riêng trên light theme; carousel khám phá được chuyển xuống sau summary tài chính. Hover card không còn nhấc layout.
- Đã chụp và xem trực tiếp dashboard ở 1440/768/390, giao dịch và cài đặt ở 390. Không phát hiện tràn ngang ở ảnh mới; metadata ở `.taste-skill/refine-after/summary.json`, ảnh ở `.taste-skill/refine-after/`.
- Bước còn lại: rà các hard-code semantic colors trên mọi feature, kiểm tra trạng thái disabled/focus/hover theo từng component và review lại các màn chưa có ảnh mới. Palette tối không bị thay trong đợt này.

### Review vòng 2 — biểu đồ, gauge, viền và mật độ (08-12-2026)

Đã đối chiếu lại các góp ý trước của người dùng (màu light Kanagawa Lotus, card nổi theo shadow 3 lớp đã cung cấp, giảm bo tròn và độ đậm chữ, padding cân đối, font đồng bộ, chart/gauge không nhợt, tab active nhất quán, viền chỉ dành cho trạng thái chọn) với ảnh production ở `.taste-skill/review-round-2/` và ảnh tài khoản test ở `.taste-skill/review-round-2/data/`.

- **Biểu đồ và gauge:** cung gauge giờ có độ đậm đủ phân biệt các đoạn; biểu đồ báo cáo dùng màu series đặc, không còn lớp gradient phủ. Ảnh báo cáo tài khoản test chỉ có một ngày dữ liệu trong khoảng đang chọn, nên biểu đồ có một cột và phần còn lại trống. Cần kiểm tra lại với nhiều giao dịch/ngày để đánh giá mật độ và xu hướng; hiện chưa có bằng chứng cho thấy màu chart bị opacity/overlay.
- **Viền:** phát hiện các `MuiPaper` không dùng variant outlined vẫn có viền. CSS light theme nay bỏ viền cho mọi Paper/Card trong vùng nội dung, ngoại trừ phần tử có `data-active`, `aria-selected` hoặc `.Mui-selected`; input vẫn giữ viền và focus ring để nhận biết tương tác.
- **Active tabs:** đã kiểm tra các route mobile đã chụp; tab MUI, toggle và tab báo cáo dùng nền xanh primary đặc cùng chữ trắng. Ảnh báo cáo mobile cho thấy trạng thái chọn dễ phân biệt.
- **Font và định dạng tiền:** app dùng stack Be Vietnam Pro/Inter đồng bộ; tiền hiển thị theo định dạng Việt Nam. Tài khoản test đang bật che số dư nên ảnh không thể dùng để đánh giá trực quan độ rõ của các con số tiền thật.
- **Padding / nhịp layout:** KPI và card báo cáo có padding gọn, mobile không tràn ngang trong sweep 390px. Vẫn còn các màn dài do nhiều module xếp nối tiếp; đây là vấn đề thứ bậc/mật độ nội dung, không nên giải quyết bằng cách nén padding đồng loạt.
- **Giới hạn review:** đã kiểm tra ảnh các route overview, giao dịch, tài khoản, tài sản, thu nhập, lương, danh mục, ngân sách, tiết kiệm, nợ, báo cáo, cài đặt, giá, lịch và định kỳ. Các trạng thái mở dialog, focus/keyboard, dữ liệu nhiều điểm trên chart và giá trị tiền không bị che chưa được xác nhận trong bộ ảnh này.

**Xác nhận sau patch:** `pnpm build` thành công; đã chụp lại production routes ở 1440/768/390 và các màn mobile trong `.taste-skill/review-round-2/`. Các tab được chọn trên routes đã đo có nền `#335D4E`, chữ trắng, font IBM Plex Sans; màn 390px không có overflow ngang. Inputs vẫn giữ fill, border và focus affordance. Lượt screenshot guest không đăng nhập nên các route đã xác nhận layout/active state chứ không xác nhận chart có dữ liệu; ảnh tài khoản test ở trên xác nhận chart có series thật nhưng khoảng ngày chỉ có một mốc. Build có cảnh báo môi trường Node 20.18 thấp hơn mức Vite khuyến nghị, annotation Zod và chunk JS lớn; không làm build thất bại.

### Review vòng 3 — bề mặt card, badge và số liệu trên toàn app (08-12-2026)

Đọc lại phản hồi mới nhất và dùng `ui-ux-pro-max` cùng `design-taste-frontend` cho app screens. Đã tra skills.sh; hai skill phù hợp đã có trong workspace nên không cài thêm. UI Pro Max xác nhận chip cần nền/độ tương phản đủ và giữ nhãn trên một dòng; hướng neumorphism/glass được giới hạn vào highlight inset + shadow lồi 3 lớp người dùng đã chỉ định. Không dùng backdrop blur trên số liệu để tránh hiệu ứng phủ mờ.

- **Dashboard và gauge:** KPI light dùng tone riêng cho tài sản, thu nhập, chi tiêu, dòng tiền, tiết kiệm, ngân sách và nợ. Nhóm số liệu phụ có nền paper, padding đồng bộ và độ nổi cùng hệ. Card gauge có nền riêng; từng yếu tố sức khỏe nằm trên hàng nền nổi nhẹ, badge kết quả dùng nền semantic đặc/chữ trắng, value và recommendation có nền rõ, không còn chỉ dựa vào chữ màu.
- **Badge xuyên màn:** status badge dạng outline đổi sang nền semantic không viền; MUI outlined chip mặc định có nền trung tính. Selected controls vẫn là xanh primary cùng chữ trắng. Bộ chọn chu kỳ giá được chuẩn hóa theo trạng thái này.
- **Tài khoản/giao dịch/danh mục:** card CSS dùng chung bỏ viền, có nền và shadow; số liệu tổng giao dịch được tách bằng nền xanh/đỏ/xanh lá thay vì viền xám. Tổng thu/chi trong danh mục dùng nền semantic và bỏ outline. Giá trị tiền ở các summary đã giảm weight để tránh đậm quá.
- **Empty state:** Ngân sách, Tiết kiệm và Nợ dùng surface paper với padding ngắn hơn, tách khỏi canvas.
- **Rà route:** đã chụp mobile các module overview, transactions, accounts, assets, income, payroll, categories, budgets, savings, debts, reports, settings, pricing; calendar và recurring được kiểm tra qua các tab chuyển hướng trong Transactions. Overview/Reports cũng có ảnh 1440/768/390; cụm sức khỏe đã được xem lại ở ảnh desktop sau build cuối (`health-final-1440.png`). Ảnh đang lưu ở `.taste-skill/review-round-2/`.
- **Vấn đề còn lại nhìn thấy trong dữ liệu test:** kỳ báo cáo có một ngày dữ liệu nên biểu đồ dòng tiền chỉ có một cột; tài khoản bật ẩn số dư nên không thể kết luận độ rõ của giá trị tiền thật. Các bảng giữ đường phân cách hàng/cột để khả năng quét dữ liệu không giảm.
- **Kiểm tra:** `pnpm build` thành công sau thay đổi cuối; đã chụp lại sweep 19 route/viewport trong `.taste-skill/review-round-2/` và xác nhận nút chu kỳ giá có chữ trắng trên nền xanh (`pricing-390.png`). Taste lint 13 tệp liên quan: 0 FAIL, 47 WARN (20 shadow theo hiệu ứng nổi đã yêu cầu; 27 màu framework còn trong trạng thái/biểu đồ hiện có). `git diff --check` sạch. Build vẫn in cảnh báo Node 20.18 dưới mức Vite khuyến nghị và bundle JS lớn.

**Kết luận vòng này:** các phần người dùng gọi là nhạt—KPI tiền, chip/badge sức khỏe, hàng yếu tố gauge, card tài khoản/giao dịch và empty states—đã có bề mặt màu phân biệt, không cần dựa vào outline. Các đường trong bảng/lịch tiếp tục tồn tại như dấu phân cách dữ liệu.

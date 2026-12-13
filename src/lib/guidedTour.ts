import { driver, type Config } from 'driver.js';
import 'driver.js/dist/driver.css';

export type TourPageKey =
  | 'dashboard'
  | 'assets'
  | 'transactions'
  | 'budgets'
  | 'settings'
  | 'reports'
  | 'payroll'
  | 'savings'
  | 'debts'
  | 'recurring'
  | 'adminUsers'
  | 'adminHealth';

const TOUR_CONFIGS: Record<TourPageKey, Config['steps']> = {
  dashboard: [
    {
      element: '#tour-privacy-toggle',
      popover: {
        title: 'Ẩn hoặc hiện số tiền',
        description: 'Chạm biểu tượng con mắt trên thanh đầu trang để ẩn hoặc hiện số dư trên các màn hình tài chính.',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-net-worth-card',
      popover: {
        title: '7 chỉ số tài chính tổng quan',
        description: 'Theo dõi tài sản ròng, thu nhập, chi tiêu, dòng tiền, tỷ lệ tiết kiệm, mức sử dụng ngân sách và nghĩa vụ nợ. Các số liệu được cập nhật theo tháng đang chọn.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-gauges-cluster',
      popover: {
        title: 'Các chỉ số sức khỏe tài chính',
        description: 'Xem các chỉ số đánh giá sức khỏe tài chính và mức độ rủi ro dựa trên dữ liệu hiện có trong sổ.',
        side: 'top',
        align: 'center'
      }
    },
    {
      element: '#tour-quick-bar',
      popover: {
        title: 'Nhập giao dịch nhanh',
        description: 'Nhập nội dung giao dịch bằng câu tự nhiên hoặc mở biểu mẫu để kiểm tra, chọn danh mục và tài khoản trước khi lưu.',
        side: 'bottom',
        align: 'start'
      }
    }
  ],

  assets: [
    {
      element: '#tour-add-asset-btn',
      popover: {
        title: 'Nút Thêm Mục Đầu Tư Mới',
        description: 'Bấm nút này để khai báo các tài sản mới: Cổ phiếu, Vàng, Bất động sản, Tiết kiệm hoặc Crypto.',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-asset-net-worth',
      popover: {
        title: 'Bảng Điều Khiển Tổng Tài Sản & Safe Mode',
        description: 'Xem rõ ràng tiền mặt thực có, vốn đã bỏ ra và vốn chưa thu hồi. Có thể bật công tắc [Thận trọng (Safe Mode)] để loại trừ tài sản rủi ro cao.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-market-sync-btn',
      popover: {
        title: 'Cập nhật giá thị trường',
        description: 'Dùng thao tác này để làm mới dữ liệu giá thị trường cho các tài sản được hỗ trợ. Giá có thể trễ hoặc không có sẵn tùy mã và nguồn dữ liệu.',
        side: 'bottom',
        align: 'center'
      }
    },
    {
      element: '#tour-asset-tabs',
      popover: {
        title: '4 Thẻ Phân Hệ Quản Trị Tài Sản',
        description: 'Dễ dàng chuyển đổi giữa: Dự phóng tương lai (3 kịch bản), Sổ theo dõi vốn & thu hồi, Vị thế danh mục và Sổ cái giao dịch.',
        side: 'bottom',
        align: 'start'
      }
    }
  ],

  transactions: [
    {
      element: '#tour-tx-add-btn',
      popover: {
        title: 'Nút Thêm Giao Dịch Mới',
        description: 'Bấm nút này để mở form chi tiết: chọn ví nguồn, danh mục thu/chi, đính kèm hóa đơn và ghi chú.',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-tx-quick-bar',
      popover: {
        title: 'Tùy chọn giao dịch',
        description: 'Mở dấu ba chấm để quét hóa đơn, nhập sao kê, xuất CSV hoặc quản lý danh mục.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-tx-subtabs',
      popover: {
        title: 'Chuyển Đổi Góc Nhìn Quản Lý',
        description: 'Xem cùng sổ giao dịch dưới dạng danh sách, bảng hoặc lịch. Dùng mục Định kỳ để thiết lập các khoản lặp lại.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-tx-table',
      popover: {
        title: 'Sổ Nhật Ký & Bộ Lọc Đa Chiều',
        description: 'Lọc nhanh theo ví, danh mục, thời gian; mở menu trên từng giao dịch để xem, sửa hoặc xóa.',
        side: 'top',
        align: 'center'
      }
    }
  ],

  budgets: [
    {
      element: '#tour-budget-month',
      popover: {
        title: 'Chọn Tháng Tài Chính',
        description: 'Chọn tháng bạn muốn lập kế hoạch và theo dõi hạn mức chi tiêu.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-budget-add-btn',
      popover: {
        title: 'Nút Tạo Ngân Sách Mới',
        description: 'Bấm vào đây để thiết lập hạn mức chi tối đa cho từng nhóm như Ăn uống, Mua sắm, Nhà ở...',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-budget-progress',
      popover: {
        title: 'Theo Dõi Tiến Độ & Cảnh Báo Vượt Chi',
        description: 'Thanh tiến độ phản ánh số tiền đã tiêu so với định mức. Hệ thống sẽ cảnh báo khi bạn chi tiêu chạm ngưỡng nguy hiểm.',
        side: 'top',
        align: 'center'
      }
    }
  ],

  settings: [
    {
      element: '#tour-settings-profile',
      popover: {
        title: 'Thông Tin Cá Nhân & Chu Kỳ Tài Chính',
        description: 'Cập nhật thông tin tài khoản và chọn ngày bắt đầu tháng tài chính trùng với ngày nhận lương hàng tháng.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-settings-favs',
      popover: {
        title: 'Tùy Chỉnh Mục Yêu Thích Trên Sidebar',
        description: 'Bấm tích chọn các tính năng bạn thường xuyên sử dụng nhất để ghim lên đầu Menu Sidebar, giúp thao tác tiện lợi và không phải tìm kiếm.',
        side: 'top',
        align: 'start'
      }
    },
    {
      element: '#tour-settings-pro',
      popover: {
        title: 'Quản Lý Gói Cước & Dev Mode',
        description: 'Tra cứu hạn dùng gói VIP Gold hoặc dùng công tắc Dev Mode để linh hoạt chuyển đổi qua lại giữa bản Free và Pro.',
        side: 'bottom',
        align: 'start'
      }
    }
  ],

  reports: [
    {
      element: '#tour-reports-timeframe',
      popover: {
        title: 'Chọn Khung Thời Gian Báo Cáo',
        description: 'Chuyển đổi linh hoạt giữa 7 ngày qua, 30 ngày qua, Tháng này, Năm nay hoặc Tùy chỉnh khoảng ngày mong muốn.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-reports-kpi',
      popover: {
        title: 'Các chỉ số trong kỳ báo cáo',
        description: 'Xem tổng thu, tổng chi, dòng tiền ròng và tỷ lệ tiết kiệm trong khoảng thời gian đã chọn.',
        side: 'bottom',
        align: 'center'
      }
    },
    {
      element: '#tour-reports-charts',
      popover: {
        title: 'Biểu đồ dòng tiền và chi tiêu',
        description: 'So sánh thu, chi và dòng tiền ròng theo thời gian; xem thêm phân bổ chi tiêu theo danh mục.',
        side: 'top',
        align: 'center'
      }
    }
  ],

  payroll: [
    {
      element: '#tour-payroll-inputs',
      popover: {
        title: 'Nhập Lương Gross & Phụ Cấp',
        description: 'Điền mức lương hợp đồng và các khoản phụ cấp miễn thuế để tính toán theo quy định bảo hiểm và thuế Việt Nam mới nhất.',
        side: 'bottom',
        align: 'start'
      }
    },
    {
      element: '#tour-payroll-net',
      popover: {
        title: 'Lương thực nhận ước tính',
        description: 'Xem khoản lương sau các khoản khấu trừ được khai báo trong biểu mẫu. Kết quả phụ thuộc thông tin và thiết lập bạn nhập.',
        side: 'bottom',
        align: 'center'
      }
    },
    {
      element: '#tour-payroll-sync-btn',
      popover: {
        title: 'Ghi nhận khoản lương',
        description: 'Dùng thao tác ghi nhận để tạo giao dịch thu nhập từ phiếu lương; kiểm tra ngày và tài khoản nhận trước khi xác nhận.',
        side: 'top',
        align: 'end'
      }
    }
  ],

  savings: [
    {
      element: '#tour-savings-add-btn',
      popover: {
        title: 'Tạo Mục Tiêu Tiết Kiệm Mới',
        description: 'Thiết lập quỹ khẩn cấp, mua nhà, đổi xe hoặc du lịch với số tiền mục tiêu và hạn hoàn thành cụ thể.',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-savings-list',
      popover: {
        title: 'Theo Dõi Tiến Độ Tích Lũy',
        description: 'Quan sát thanh tiến độ % hoàn thành và phân bổ nguồn tiền tích lũy mỗi khi nhận lương hoặc tiền thưởng.',
        side: 'top',
        align: 'center'
      }
    }
  ],

  debts: [
    {
      element: '#tour-debts-add-btn',
      popover: {
        title: 'Ghi Khoản Nợ Phải Trả Hoặc Cho Vay',
        description: 'Quản lý các khoản nợ tín dụng, trả góp ngân hàng hoặc tiền cho bạn bè mượn kèm ngày đến hạn.',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-debts-summary',
      popover: {
        title: 'Bảng Tổng Hợp Nghĩa Vụ Tài Chính',
        description: 'Xem rõ tổng tiền đang nợ và tổng tiền đang cho vay để lên kế hoạch trả nợ thông minh (Snowball / Avalanche).',
        side: 'top',
        align: 'center'
      }
    }
  ],

  recurring: [
    {
      element: '#tour-recurring-add-btn',
      popover: {
        title: 'Thêm Giao Dịch Định Kỳ Mới',
        description: 'Lên lịch cho tiền thuê nhà, internet, gói Netflix hoặc tiền đóng học phí để hệ thống tự động ghi chép.',
        side: 'bottom',
        align: 'end'
      }
    },
    {
      element: '#tour-recurring-table',
      popover: {
        title: 'Danh sách giao dịch định kỳ',
        description: 'Theo dõi số tiền, chu kỳ và ngày đến kỳ tiếp theo. Bạn có thể ghi nhận kỳ này hoặc thêm giao dịch chờ xử lý.',
        side: 'top',
        align: 'center'
      }
    }
  ],

  adminUsers: [
    {
      element: '#tour-admin-users-table',
      popover: {
        title: 'Quản Trị Người Dùng & Gói Cước',
        description: 'Tra cứu danh sách khách hàng, trạng thái tài khoản, thời hạn gói Pro và lịch sử hoạt động bảo mật.',
        side: 'bottom'
      }
    }
  ],

  adminHealth: [
    {
      element: '#tour-admin-system-metrics',
      popover: {
        title: 'Giám Sát Sức Khỏe Hệ Thống',
        description: 'Theo dõi thời gian phản hồi API, trạng thái kết nối Finnhub/MCP, tỷ lệ lỗi và tài nguyên vận hành 24/7.',
        side: 'bottom'
      }
    }
  ]
};

export function startGuidedTour(pageKey: TourPageKey) {
  const steps = TOUR_CONFIGS[pageKey];
  if (!steps || steps.length === 0) return;

  const driverObj = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    overlayOpacity: 0.65,
    stagePadding: 6,
    stageRadius: 8,
    nextBtnText: 'Tiếp theo',
    prevBtnText: 'Quay lại',
    doneBtnText: 'Hoàn tất',
    steps
  });

  driverObj.drive();
}

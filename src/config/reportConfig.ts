/**
 * Cấu hình duy nhất cho nguồn dữ liệu và ngưỡng quy tắc của MT5 XAU/XAG Cockpit Report.
 *
 * Cách trỏ sang API JSON thật:
 * - Cách 1 (trực tiếp trong mã nguồn): gán URL đầy đủ cho `REPORT_API_URL`, ví dụ:
 *   `export const REPORT_API_URL = 'https://api.example.com/mt5/cockpit-report.json';`
 * - Cách 2 (qua biến môi trường khi build): đặt `NEXT_PUBLIC_REPORT_API_URL`.
 *
 * Khi `REPORT_API_URL` rỗng (''), ứng dụng tự động đọc tệp dữ liệu mẫu tích hợp
 * (`DEFAULT_SAMPLE_URL`) và gắn nhãn rõ ràng là DỮ LIỆU MẪU (DEMO).
 */

export const REPORT_API_URL: string =
  process.env.NEXT_PUBLIC_REPORT_API_URL?.trim() || '';

export const DEFAULT_SAMPLE_URL = '/data/sample-report.json';

export const COCKPIT_RULES = {
  /** Ngưỡng điểm tối thiểu (thang 0–100) để tín hiệu đủ điều kiện kích hoạt */
  SCORE_THRESHOLD: 65,
  /** Ngưỡng điểm mạnh (MẠNH) theo quy ước hệ thống */
  SCORE_STRONG: 80,
  /** Ngưỡng điểm yếu (YẾU) theo quy ước hệ thống */
  SCORE_WEAK: 50,
  /** Điểm thô tối đa của 3 yếu tố (EMA20: 20 + ROC10: 20 + Phiên: 5 = 45) */
  SCORE_RAW_MAX: 45,
  /** Tỷ lệ R:R tối thiểu (cả kế hoạch và trực tiếp tại giá hiện tại) */
  MIN_RR: 1.6,
  /** Ngưỡng FOMO: giá đã chạy quá 0.5×ATR khỏi Entry theo hướng tín hiệu */
  FOMO_ATR_MULTIPLIER: 0.5,
  /** Số giây tối đa cho phép độ tuổi dữ liệu (< 60s; bằng hoặc vượt sẽ bị chặn Stale) */
  STALE_THRESHOLD_SECONDS: 60,
  /** Sai số đồng hồ tương lai tối đa cho phép (giây); vượt quá bị chặn fail-closed */
  FUTURE_CLOCK_SKEW_SECONDS: 5,
  /** Số mẫu lịch sử tối thiểu để thống kê KPI có ý nghĩa */
  MIN_MEANINGFUL_SAMPLE: 10,
  /** Múi giờ hiển thị chuẩn Việt Nam */
  VN_TIMEZONE: 'Asia/Ho_Chi_Minh',
  /** Chu kỳ tự làm mới khi kết nối nguồn dữ liệu trực tiếp (giây) */
  AUTO_REFRESH_SECONDS: 30,
} as const;

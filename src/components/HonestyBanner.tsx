'use client';

import { AlertTriangle, FlaskConical, ShieldAlert } from 'lucide-react';

interface HonestyBannerProps {
  isSample: boolean;
  accountMode: string;
}

export function HonestyBanner({ isSample, accountMode }: HonestyBannerProps) {
  return (
    <footer className="mt-8 rounded-xl border border-terminal-border bg-terminal-panel/90 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-terminal-border pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            Tuyên bố minh bạch &amp; Giới hạn thống kê
          </h3>
        </div>
        <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-300">
          {isSample
            ? 'NGUỒN DỮ LIỆU MẪU (DEMO)'
            : `CHẾ ĐỘ TÀI KHOẢN: ${accountMode}`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-terminal-border bg-terminal-bg/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            Kết quả lịch sử không phải cam kết lợi nhuận
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Mọi số liệu tỷ lệ thắng, kỳ vọng (Expectancy R), tổng R và Profit Factor chỉ phản ánh quá khứ trên bộ dữ liệu đã chọn, không bảo đảm kết quả trong tương lai. Giao dịch vàng/bạc ký quỹ có rủi ro mất vốn cao.
          </p>
        </div>

        <div className="rounded-lg border border-terminal-border bg-terminal-bg/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <FlaskConical className="h-3.5 w-3.5 text-sky-400" />
            Phân định rõ kết quả Demo / Dữ liệu mẫu
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Mọi bản ghi chạy trên tài khoản mô phỏng đều được gắn nhãn <strong className="font-mono text-amber-300">DEMO</strong> hoặc <strong className="font-mono text-amber-300">PAPER</strong>. Kết quả Demo không phản ánh đầy đủ trượt giá, giãn spread giờ tin và tâm lý tiền thật.
          </p>
        </div>

        <div className="rounded-lg border border-terminal-border bg-terminal-bg/60 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
            Lệnh đóng thủ công không phải hiệu suất bot
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Các lệnh gắn nhãn <strong className="text-amber-300">Thủ công / Ngoài hệ thống</strong> là lệnh do người dùng tự đóng trên MT5 hoặc can thiệp ngoài quy tắc. Bật bộ lọc loại trừ lệnh thủ công khi cần đánh giá riêng kỷ luật vận hành của bot.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-terminal-border pt-3 text-[11px] text-slate-500">
        <span>
          MT5 XAU/XAG Cockpit Report · Module web độc lập (không phụ thuộc cloud, không theo dõi người dùng, không lưu khóa bí mật).
        </span>
        <span className="font-mono">
          Khung M15 · Múi giờ VN (Asia/Ho_Chi_Minh) · Ngưỡng điểm 65 · RR ≥ 1,6 · Tuổi dữ liệu &lt; 60s
        </span>
      </div>
    </footer>
  );
}

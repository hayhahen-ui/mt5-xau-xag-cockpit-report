# MT5 XAU/XAG Cockpit Report

Module báo cáo tín hiệu giao dịch **Vàng (`XAUUSD`)** và **Bạc (`XAGUSD`)** khung **M15** được thiết kế độc lập, sẵn sàng xuất mã nguồn (ZIP / GitHub) và chạy trên mọi máy chủ tĩnh hoặc Node.js.

- **Không phụ thuộc nền tảng độc quyền**, không lưu khóa bí mật, không cài mã theo dõi (analytics), không yêu cầu backend hay đăng nhập.
- Giao diện tiếng Việt tối ưu theo phong cách trading terminal nền tối, hỗ trợ đầy đủ màn hình desktop và di động.

---

## Tính năng chính

1. **Hai bảng tín hiệu trực tiếp `XAUUSD` & `XAGUSD` (M15)**:
   - Hướng tín hiệu (`BUY` / `SELL` / `WAIT`), trạng thái cổng (`ACTIVE` / `WAIT` / `BLOCKED`).
   - Thanh đo điểm **0–100** kèm vạch ngưỡng **65**, phân rã rõ 3 thành phần có trọng số:
     - **Xu hướng EMA20** (tối đa 20 điểm)
     - **Động lượng ROC(10)** (tối đa 20 điểm)
     - **Phiên giao dịch** (tối đa 5 điểm)
     - Tổng thô tối đa 45 điểm → chuẩn hóa về thang 0–100.
   - **RSI(14)** hiển thị rõ giá trị tham khảo với **0 điểm (trọng số 0)**.
   - Mức giá kế hoạch (`Entry`, `SL`, `TP1`, `TP2`), thanh đo **RR kế hoạch** và **RR trực tiếp** kèm vạch ngưỡng **1,6R**.
   - Độ tuổi dữ liệu (giây) tự cập nhật mỗi giây.
   - Liệt kê chi tiết toàn bộ **lý do bị chặn / chưa kích hoạt**: điểm thấp (`< 65`), RR thấp (`< 1,6`), cảnh báo FOMO (`> 0,5×ATR` so với Entry), chặn tin kinh tế mạnh (`HIGH`), dữ liệu cũ (`Stale`).
   - Trạng thái `WAIT` sử dụng tông trung tính tách biệt hoàn toàn để không bao giờ gây nhầm lẫn với tín hiệu vào lệnh.
2. **Đồng hồ phiên giao dịch giờ Việt Nam (`Asia/Ho_Chi_Minh`)**:
   - Hiển thị giờ VN, giờ UTC, tên phiên đang mở (`Sydney`, `Tokyo`, `London`, `New York`, vùng giao thoa) và trạng thái 4 phiên quốc tế.
   - Bộ đếm ngược thời gian đóng nến **M15** bám chuẩn mốc 15 phút theo **UTC** (`:00`, `:15`, `:30`, `:45`).
3. **Lịch sử kế hoạch & KPI động**:
   - Toàn bộ KPI (`n`, `Tỷ lệ thắng`, `Expectancy R`, `Tổng R`, `Profit Factor`) và đường cong R tích lũy được tính trực tiếp từ dữ liệu đã lọc, **không gán cứng giá trị**.
   - Tự động bật cảnh báo khi cỡ mẫu nhỏ (**`n < 10`** — chưa đủ ý nghĩa thống kê).
   - Phân biệt rõ nhãn đóng lệnh: **`Bot đóng`**, **`Broker TP/SL`** và **`Thủ công / Ngoài hệ thống`** (có công tắc loại lệnh thủ công khỏi KPI để đánh giá riêng hiệu suất bot).
4. **Tầng dữ liệu một cấu hình duy nhất + dữ liệu mẫu tích hợp**:
   - Mặc định đọc `public/data/sample-report.json` (88 bản ghi lịch sử + ảnh chụp hiện tại cho XAUUSD & XAGUSD, gắn nhãn rõ **DỮ LIỆU MẪU · DEMO**).
   - Hỗ trợ đầy đủ trạng thái Đang tải, Trống và Lỗi bằng tiếng Việt.

---

## 1. Chạy cục bộ (Local)

Yêu cầu: **Node.js 18+** (khuyên dùng Node 20+) và `npm` hoặc `pnpm`.

```bash
# Cài phụ thuộc
npm install
# hoặc: pnpm install

# Chạy máy chủ phát triển (mặc định http://localhost:3000)
npm run dev

# Kiểm tra kiểu TypeScript
npm run typecheck

# Build bản production tĩnh (xuất ra thư mục out/)
npm run build
```

Sau khi chạy `npm run build`, thư mục `out/` chứa toàn bộ HTML/CSS/JS tĩnh có thể triển khai trực tiếp lên **Nginx, Cloudflare Pages, Netlify, Vercel, Render Static Site** hoặc bất kỳ máy chủ tĩnh nào mà không cần runtime Node.

---

## 2. Trỏ cấu hình URL về API JSON thật

Mở duy nhất tệp cấu hình: **`src/config/reportConfig.ts`**:

```ts
export const REPORT_API_URL: string =
  'https://your-domain.com/api/mt5-cockpit-report.json';
```

Hoặc giữ nguyên mã nguồn và truyền biến môi trường lúc build:

```bash
NEXT_PUBLIC_REPORT_API_URL="https://your-domain.com/api/mt5-cockpit-report.json" npm run build
```

> Lưu ý: Nếu API nằm khác tên miền với trang báo cáo, hãy bật header CORS (`Access-Control-Allow-Origin`) trên máy chủ API. Khi `REPORT_API_URL` để rỗng (`''`), giao diện tự động tải dữ liệu mẫu tại `/data/sample-report.json`.

### Định dạng JSON yêu cầu từ API

```json
{
  "schemaVersion": "1.0",
  "generatedAt": "2026-12-22T06:45:00Z",
  "isSample": false,
  "accountMode": "DEMO",
  "sourceLabel": "MT5 M15 API",
  "staleThresholdSec": 180,
  "symbols": {
    "XAUUSD": {
      "symbol": "XAUUSD",
      "displayName": "Vàng giao ngay / USD",
      "digits": 2,
      "timeframe": "M15",
      "direction": "BUY",
      "currentPrice": 2664.8,
      "change24hPct": 0.74,
      "atr": 4.2,
      "entry": 2664.2,
      "sl": 2657.9,
      "tp1": 2676.5,
      "tp2": 2683.1,
      "scoreComponents": {
        "ema20": { "points": 17, "maxPoints": 20, "emaValue": 2660.45, "detail": "Giá trên EMA20" },
        "roc10": { "points": 15, "maxPoints": 20, "rocPct": 0.42, "detail": "Động lượng mua duy trì" },
        "session": { "points": 5, "maxPoints": 5, "sessionName": "London + New York", "detail": "Thanh khoản cao" },
        "rsi14": { "value": 61.4, "points": 0, "maxPoints": 0, "note": "Trọng số 0 — chỉ tham khảo" }
      },
      "newsBlocked": false,
      "newsDetail": null,
      "updatedAt": "2026-12-22T06:44:48Z",
      "dataSourceLabel": "Gold-API M15",
      "accountMode": "DEMO"
    },
    "XAGUSD": { "...": "cùng cấu trúc như XAUUSD, digits: 3" }
  },
  "history": [
    {
      "id": "PLN-20261221-088",
      "timeUtc": "2026-12-21T12:15:00Z",
      "symbol": "XAUUSD",
      "direction": "BUY",
      "score": 84,
      "entry": 2648.5,
      "sl": 2642.2,
      "tp": 2660.8,
      "planRR": 1.95,
      "outcomeR": 1.92,
      "closeType": "BROKER_TP",
      "closeLabel": "Sàn khớp TP1",
      "session": "London + New York",
      "accountMode": "DEMO"
    }
  ]
}
```

Các giá trị hợp lệ cho `closeType`:
- `BOT_CLOSED`: Bot tự đóng lệnh theo quy tắc hệ thống.
- `BROKER_TP`: Sàn khớp chốt lời TP.
- `BROKER_SL`: Sàn khớp cắt lỗ SL.
- `MANUAL_EXTERNAL`: Người dùng đóng thủ công hoặc can thiệp ngoài hệ thống (được gắn nhãn riêng, không tính là hiệu suất bot).

---

## 3. Nhúng vào website có sẵn

### Cách A — Nhúng qua `<iframe>` (nhanh nhất, áp dụng cho mọi website)

1. Build bản tĩnh bằng `npm run build` và tải thư mục `out/` lên subdomain hoặc đường dẫn riêng (ví dụ `https://report.your-site.com/`).
2. Chèn vào trang hiện có:

```html
<iframe
  src="https://report.your-site.com/"
  title="MT5 XAU/XAG Cockpit Report"
  style="width: 100%; min-height: 1100px; border: 0; border-radius: 12px; background: #080b10;"
  loading="lazy"
></iframe>
```

### Cách B — Nhúng trực tiếp dưới dạng React/Next.js component

1. Sao chép các thư mục `src/config/`, `src/types/`, `src/lib/`, `src/components/` và tệp `public/data/sample-report.json` vào dự án React/Next.js có sẵn (đảm bảo đã cài `lucide-react` và Tailwind CSS).
2. Nhập và truyền `apiUrl` trực tiếp:

```tsx
import { CockpitReport } from '@/components/CockpitReport';

export default function TradingReportPage() {
  return <CockpitReport apiUrl="https://your-domain.com/api/mt5-cockpit-report.json" />;
}
```

---

## Cấu trúc thư mục

```text
├── public/data/sample-report.json   # Dữ liệu mẫu tích hợp (88 lịch sử + snapshot XAU/XAG)
├── src/
│   ├── app/
│   │   ├── globals.css              # Giao diện nền tối trading terminal
│   │   ├── layout.tsx               # Font Inter & JetBrains Mono (hỗ trợ tiếng Việt) + SEO meta
│   │   └── page.tsx                 # Trang chính hiển thị CockpitReport
│   ├── config/
│   │   └── reportConfig.ts          # Cấu hình duy nhất: URL API + các ngưỡng quy tắc
│   ├── types/
│   │   └── cockpit.ts               # Định nghĩa kiểu TypeScript cho toàn bộ báo cáo
│   ├── lib/
│   │   ├── scoring.ts               # Chấm điểm chuẩn hóa /100, RR, FOMO, Stale & cổng rủi ro
│   │   ├── sessions.ts              # Đồng hồ phiên giờ VN & đếm ngược nến M15 theo UTC
│   │   ├── kpi.ts                   # Tính động KPI (n, WR, Expectancy R, Total R, PF) & đường cong R
│   │   ├── dataLoader.ts            # Tải & kiểm tra tính hợp lệ của JSON nguồn
│   │   └── sampleScenarios.ts       # Kịch bản chuyển đổi cho chế độ dữ liệu mẫu
│   └── components/
│       ├── CockpitReport.tsx        # Module gốc có thể export & nhúng
│       ├── SessionClockBar.tsx      # Đồng hồ giờ VN + đếm ngược nến M15
│       ├── SymbolCockpitPanel.tsx   # Bảng tín hiệu chi tiết cho XAUUSD / XAGUSD
│       ├── ScoreAndRrGauges.tsx     # Thanh đo điểm (ngưỡng 65) & RR (ngưỡng 1,6)
│       ├── KpiHeaderAndCurve.tsx    # Thanh KPI động + cảnh báo n < 10 + biểu đồ R tích lũy
│       ├── HistorySection.tsx       # Bộ lọc + bảng lịch sử kế hoạch giao dịch
│       └── HonestyBanner.tsx        # Tuyên bố minh bạch & giới hạn thống kê
├── next.config.mjs                  # Cấu hình static export (output: 'export')
├── tailwind.config.js
└── tsconfig.json
```

---

## Tuyên bố minh bạch

- **Kết quả lịch sử không phải là lời hứa hay cam kết lợi nhuận trong tương lai.**
- **Mọi kết quả Demo / dữ liệu mẫu đều được gắn nhãn rõ ràng (`DEMO` / `DỮ LIỆU MẪU`)** và không đại diện cho kết quả giao dịch tài khoản tiền thật.
- **Lệnh đóng thủ công / ngoài hệ thống (`MANUAL_EXTERNAL`) không phải hiệu suất của bot.**

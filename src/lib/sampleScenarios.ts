import type { CockpitReportPayload } from '@/types/cockpit';

export type DemoScenarioId = 'default' | 'blocked_gates' | 'all_wait';

export interface DemoScenarioOption {
  id: DemoScenarioId;
  label: string;
  description: string;
}

export const DEMO_SCENARIOS: DemoScenarioOption[] = [
  {
    id: 'default',
    label: 'Mặc định (XAU ACTIVE · XAG WAIT)',
    description: 'XAUUSD đủ toàn bộ cổng kích hoạt; XAGUSD ở trạng thái đứng ngoài WAIT.',
  },
  {
    id: 'blocked_gates',
    label: 'Chặn cổng (FOMO · RR thấp · Tin HIGH · Stale)',
    description: 'Mô phỏng XAUUSD bị chặn FOMO + RR trực tiếp thấp và XAGUSD bị chặn tin mạnh + dữ liệu cũ (≥ 60s).',
  },
  {
    id: 'all_wait',
    label: 'Cả 2 mã WAIT (Trung lập)',
    description: 'Cả vàng và bạc đều không có tín hiệu — kiểm tra giao diện WAIT trung tính.',
  },
];

export function applyDemoScenario(
  base: CockpitReportPayload,
  scenario: DemoScenarioId
): CockpitReportPayload {
  if (scenario === 'default') return base;

  if (scenario === 'blocked_gates') {
    return {
      ...base,
      symbols: {
        XAUUSD: {
          ...base.symbols.XAUUSD,
          direction: 'BUY',
          // Price drifted +2.90 (> 0.5 * 4.20 = 2.10) above entry 2664.20 -> triggers FOMO + live RR drops below 1.6
          currentPrice: 2667.10,
          entry: 2664.20,
          sl: 2657.90,
          tp1: 2676.50,
          tp2: 2683.10,
          scoreComponents: {
            ...base.symbols.XAUUSD.scoreComponents,
            ema20: {
              ...base.symbols.XAUUSD.scoreComponents.ema20,
              points: 16,
              detail: 'Giá 2667.10 vượt xa EMA20 (2660.45) — có dấu hiệu chạy đuổi',
            },
            roc10: {
              ...base.symbols.XAUUSD.scoreComponents.roc10,
              points: 15,
              rocPct: 0.56,
              detail: 'ROC(10) = +0,56% nhưng giá đã trượt khỏi Entry kế hoạch',
            },
          },
          scoreNormalized: 80, // (16+15+5)/45*100 = 80
          fomo: true,
          newsBlocked: false,
          newsDetail: null,
          sampleInitialAgeSec: 16,
          notes: 'Giá đã chạy vượt quá 0,5×ATR khỏi Entry — kích hoạt cổng chặn FOMO và làm giảm RR trực tiếp.',
        },
        XAGUSD: {
          ...base.symbols.XAGUSD,
          direction: 'SELL',
          currentPrice: 31.490,
          entry: 31.500,
          sl: 31.720,
          tp1: 31.110,
          tp2: 30.890,
          scoreComponents: {
            ema20: {
              points: 14,
              maxPoints: 20,
              emaValue: 31.640,
              detail: 'Giá 31.490 nằm dưới EMA20 (31.640) — xu hướng giảm ngắn hạn',
            },
            roc10: {
              points: 13,
              maxPoints: 20,
              rocPct: -0.36,
              detail: 'ROC(10) = -0,36% — áp lực bán tăng',
            },
            session: {
              points: 5,
              maxPoints: 5,
              sessionName: 'London + New York',
              detail: 'Phiên giao thoa thanh khoản cao (5/5 điểm)',
            },
            rsi14: {
              value: 38.6,
              points: 0,
              maxPoints: 0,
              note: 'Trọng số 0 điểm — chỉ tham khảo áp lực bán',
            },
          },
          scoreNormalized: 71, // (14+13+5)/45*100 = 71.1 -> 71
          fomo: false,
          newsBlocked: true,
          newsDetail: 'US Core CPI (USD · HIGH) còn 18 phút',
          sampleInitialAgeSec: 95, // >= 60s -> triggers Stale!
          notes: 'Tín hiệu bị chặn cứng bởi cửa sổ tin mạnh HIGH và dữ liệu báo giá cũ (Stale ≥ 60s).',
        },
      },
    };
  }

  // all_wait
  return {
    ...base,
    symbols: {
      XAUUSD: {
        ...base.symbols.XAUUSD,
        direction: 'WAIT',
        currentPrice: 2661.10,
        scoreComponents: {
          ema20: {
            points: 11,
            maxPoints: 20,
            emaValue: 2661.40,
            detail: 'Giá 2661.10 dao động quanh EMA20 (2661.40) — chưa thoát vùng tích lũy',
          },
          roc10: {
            points: 10,
            maxPoints: 20,
            rocPct: 0.03,
            detail: 'ROC(10) = +0,03% — thiếu động lượng xác nhận',
          },
          session: {
            points: 3,
            maxPoints: 5,
            sessionName: 'Tokyo',
            detail: 'Phiên Tokyo — biên độ trung bình (3/5 điểm)',
          },
          rsi14: {
            value: 50.8,
            points: 0,
            maxPoints: 0,
            note: 'Trọng số 0 điểm — vùng cân bằng',
          },
        },
        scoreNormalized: 53, // (11+10+3)/45*100 = 53.3 -> 53
        fomo: false,
        newsBlocked: false,
        newsDetail: null,
        sampleInitialAgeSec: 15,
        notes: 'Không có lợi thế xác suất rõ ràng. Đứng ngoài chờ nến M15 đóng xác nhận.',
      },
      XAGUSD: base.symbols.XAGUSD,
    },
  };
}

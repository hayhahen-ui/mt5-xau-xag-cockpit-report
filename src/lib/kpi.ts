import { COCKPIT_RULES } from '@/config/reportConfig';
import type { CloseLabelType, HistoryPlanRecord, KpiSummary } from '@/types/cockpit';

export interface EquityPoint {
  index: number;
  id: string;
  timeUtc: string;
  symbol: string;
  outcomeR: number;
  cumulativeR: number;
  closeType: CloseLabelType;
}

/**
 * Tính toàn bộ chỉ số KPI trực tiếp từ danh sách bản ghi lịch sử đã lọc.
 * Không sử dụng bất kỳ hằng số KPI gán cứng nào.
 */
export function computeKpiSummary(records: HistoryPlanRecord[]): KpiSummary {
  const sampleSize = records.length;
  const closeTypeCounts: Record<CloseLabelType, number> = {
    BOT_CLOSED: 0,
    BROKER_TP: 0,
    BROKER_SL: 0,
    MANUAL_EXTERNAL: 0,
  };

  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let grossProfitR = 0;
  let grossLossR = 0;
  let totalR = 0;

  for (const r of records) {
    closeTypeCounts[r.closeType] = (closeTypeCounts[r.closeType] ?? 0) + 1;
    totalR += r.outcomeR;
    if (r.outcomeR > 0.0001) {
      wins += 1;
      grossProfitR += r.outcomeR;
    } else if (r.outcomeR < -0.0001) {
      losses += 1;
      grossLossR += Math.abs(r.outcomeR);
    } else {
      breakevens += 1;
    }
  }

  const winRatePct = sampleSize > 0 ? (wins / sampleSize) * 100 : 0;
  const expectancyR = sampleSize > 0 ? totalR / sampleSize : 0;
  const avgWinR = wins > 0 ? grossProfitR / wins : 0;
  const avgLossR = losses > 0 ? grossLossR / losses : 0;

  let profitFactor: number | null = null;
  if (grossLossR > 0) {
    profitFactor = grossProfitR / grossLossR;
  } else if (grossProfitR > 0) {
    profitFactor = Infinity;
  }

  return {
    sampleSize,
    isSmallSample: sampleSize < COCKPIT_RULES.MIN_MEANINGFUL_SAMPLE,
    wins,
    losses,
    breakevens,
    winRatePct,
    expectancyR,
    totalR,
    profitFactor,
    grossProfitR,
    grossLossR,
    avgWinR,
    avgLossR,
    closeTypeCounts,
  };
}

/**
 * Dựng chuỗi đường cong R tích lũy theo thứ tự thời gian tăng dần.
 */
export function computeEquityCurve(records: HistoryPlanRecord[]): EquityPoint[] {
  const chronological = [...records].sort(
    (a, b) => Date.parse(a.timeUtc) - Date.parse(b.timeUtc)
  );
  let running = 0;
  return chronological.map((r, idx) => {
    running = Number((running + r.outcomeR).toFixed(3));
    return {
      index: idx + 1,
      id: r.id,
      timeUtc: r.timeUtc,
      symbol: r.symbol,
      outcomeR: r.outcomeR,
      cumulativeR: running,
      closeType: r.closeType,
    };
  });
}

export function formatSignedR(value: number): string {
  const abs = Math.abs(value).toFixed(2);
  if (value > 0.0001) return `+${abs}R`;
  if (value < -0.0001) return `-${abs}R`;
  return `0.00R`;
}

export function formatProfitFactor(pf: number | null): string {
  if (pf === null) return '—';
  if (!Number.isFinite(pf)) return '∞';
  return pf.toFixed(2);
}

import { COCKPIT_RULES } from '@/config/reportConfig';
import type {
  AccountMode,
  CloseLabelType,
  HistoryPlanRecord,
  KpiSummary,
} from '@/types/cockpit';

export const KNOWN_CLOSE_TYPES: readonly CloseLabelType[] = [
  'BOT_CLOSED',
  'BROKER_TP',
  'BROKER_SL',
  'MANUAL_EXTERNAL',
] as const;

export const KNOWN_ACCOUNT_MODES: readonly AccountMode[] = [
  'REAL',
  'DEMO',
  'PAPER',
] as const;

export interface EquityPoint {
  index: number;
  id: string;
  timeUtc: string;
  symbol: string;
  outcomeR: number;
  cumulativeR: number;
  closeType: CloseLabelType;
}

export function normalizeCloseType(raw: unknown): CloseLabelType | 'UNKNOWN' {
  if (
    raw === 'BOT_CLOSED' ||
    raw === 'BROKER_TP' ||
    raw === 'BROKER_SL' ||
    raw === 'MANUAL_EXTERNAL'
    ) {
      return raw;
    }
    if (raw === 'bot_soft_close') return 'BOT_CLOSED';
    if (raw === 'broker_tp') return 'BROKER_TP';
    if (raw === 'broker_sl') return 'BROKER_SL';
    if (raw === 'manual_or_external') return 'MANUAL_EXTERNAL';
    return 'UNKNOWN';
}

export function normalizeAccountMode(raw: unknown): AccountMode | 'UNKNOWN' {
  if (raw === 'REAL' || raw === 'DEMO' || raw === 'PAPER') {
    return raw;
  }
  return 'UNKNOWN';
}

function isValidOutcomeR(raw: unknown): raw is number {
  return typeof raw === 'number' && Number.isFinite(raw);
}

/**
 * Tính toàn bộ chỉ số KPI trực tiếp từ danh sách bản ghi lịch sử đã lọc.
 * - Loại bỏ và đếm riêng mọi bản ghi có `closeType` không xác định (UNKNOWN).
 * - Loại bỏ và đếm riêng mọi bản ghi có `accountMode` không xác định (UNKNOWN) hoặc `outcomeR` lỗi.
 * - Tuyệt đối không trộn lẫn bản ghi REAL, DEMO và PAPER trong cùng một KPI.
 */
export function computeKpiSummary(records: HistoryPlanRecord[]): KpiSummary {
  const closeTypeCounts: Record<CloseLabelType, number> = {
    BOT_CLOSED: 0,
    BROKER_TP: 0,
    BROKER_SL: 0,
    MANUAL_EXTERNAL: 0,
  };

  const accountModeCounts: Record<AccountMode | 'UNKNOWN', number> = {
    REAL: 0,
    DEMO: 0,
    PAPER: 0,
    UNKNOWN: 0,
  };

  let unknownCloseTypeCount = 0;
  let unknownAccountModeCount = 0;
  let invalidOutcomeCount = 0;

  const eligible: Array<{ record: HistoryPlanRecord; closeType: CloseLabelType; mode: AccountMode }> = [];
  const presentModesSet = new Set<AccountMode>();

  const seenIds = new Set<string>();
    for (const r of records) {
      if (r.symbol !== 'XAUUSD' && r.symbol !== 'XAGUSD') continue;
      if (r.id && seenIds.has(r.id)) continue;
      if (r.id) seenIds.add(r.id);
      const mode = normalizeAccountMode(r.accountMode);
    accountModeCounts[mode] += 1;

    const closeType = normalizeCloseType(r.closeType);
    const hasValidOutcome = isValidOutcomeR(r.outcomeR);

    if (closeType === 'UNKNOWN') {
      unknownCloseTypeCount += 1;
      continue;
    }

    if (mode === 'UNKNOWN') {
      unknownAccountModeCount += 1;
      continue;
    }

    if (!hasValidOutcome) {
      invalidOutcomeCount += 1;
      continue;
    }

    presentModesSet.add(mode);
    eligible.push({ record: r, closeType, mode });
  }

  const presentAccountModes = Array.from(presentModesSet);
  const isMixedAccountModes = presentAccountModes.length > 1;

  if (isMixedAccountModes) {
    return {
      sampleSize: 0,
      filteredTotalRecords: records.length,
      unknownCloseTypeCount,
      unknownAccountModeCount,
      invalidOutcomeCount,
      isMixedAccountModes: true,
      presentAccountModes,
      kpiAccountMode: null,
      accountModeCounts,
      isSmallSample: false,
      wins: 0,
      losses: 0,
      breakevens: 0,
      winRatePct: 0,
      expectancyR: 0,
      totalR: 0,
      profitFactor: null,
      grossProfitR: 0,
      grossLossR: 0,
      avgWinR: 0,
      avgLossR: 0,
      closeTypeCounts,
    };
  }

  const sampleSize = eligible.length;
  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let grossProfitR = 0;
  let grossLossR = 0;
  let totalR = 0;

  for (const item of eligible) {
    closeTypeCounts[item.closeType] += 1;
    const outcome = item.record.outcomeR;
    totalR += outcome;
    if (outcome > 0.0001) {
      wins += 1;
      grossProfitR += outcome;
    } else if (outcome < -0.0001) {
      losses += 1;
      grossLossR += Math.abs(outcome);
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
    filteredTotalRecords: records.length,
    unknownCloseTypeCount,
    unknownAccountModeCount,
    invalidOutcomeCount,
    isMixedAccountModes: false,
    presentAccountModes,
    kpiAccountMode: presentAccountModes[0] ?? null,
    accountModeCounts,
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
 * Dựng chuỗi đường cong R tích lũy chỉ từ bản ghi hợp lệ cùng một chế độ tài khoản.
 * Trả về mảng rỗng nếu dữ liệu bị trộn REAL/DEMO/PAPER.
 */
export function computeEquityCurve(records: HistoryPlanRecord[]): EquityPoint[] {
  const validItems: Array<{ record: HistoryPlanRecord; closeType: CloseLabelType; mode: AccountMode }> = [];
  const modes = new Set<AccountMode>();

  const seenIds2 = new Set<string>();
    for (const r of records) {
      if (r.symbol !== 'XAUUSD' && r.symbol !== 'XAGUSD') continue;
      if (r.id && seenIds2.has(r.id)) continue;
      if (r.id) seenIds2.add(r.id);
      const closeType = normalizeCloseType(r.closeType);
    const mode = normalizeAccountMode(r.accountMode);
    if (closeType === 'UNKNOWN' || mode === 'UNKNOWN' || !isValidOutcomeR(r.outcomeR)) {
      continue;
    }
    modes.add(mode);
    validItems.push({ record: r, closeType, mode });
  }

  if (modes.size > 1) {
    return [];
  }

  const chronological = validItems.sort(
    (a, b) => (Date.parse(a.record.timeUtc) || 0) - (Date.parse(b.record.timeUtc) || 0)
  );
  let running = 0;
  return chronological.map((item, idx) => {
    running = Number((running + item.record.outcomeR).toFixed(3));
    return {
      index: idx + 1,
      id: item.record.id,
      timeUtc: item.record.timeUtc,
      symbol: item.record.symbol,
      outcomeR: item.record.outcomeR,
      cumulativeR: running,
      closeType: item.closeType,
    };
  });
}

export function formatSignedR(value: number): string {
  if (!Number.isFinite(value)) return '—';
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

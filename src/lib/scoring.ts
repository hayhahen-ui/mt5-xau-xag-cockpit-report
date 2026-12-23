import { COCKPIT_RULES } from '@/config/reportConfig';
import type {
  BlockingReason,
  EvaluatedDirection,
  EvaluatedSymbolPlan,
  PlanStatus,
  ScoreVerdict,
  SymbolCode,
  SymbolSnapshot,
} from '@/types/cockpit';

const ISO_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;

const FP_EPS = 1e-9;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositiveFinite(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

/**
 * Chuẩn hóa hướng tín hiệu theo nguyên tắc fail-closed:
 * CHỈ chấp nhận 'BUY', 'SELL', 'WAIT' chính xác. Mọi giá trị khác => 'UNKNOWN' (tuyệt đối không gán thành SELL).
 */
export function parseStrictDirection(raw: unknown): EvaluatedDirection {
  if (raw === 'BUY') return 'BUY';
  if (raw === 'SELL') return 'SELL';
  if (raw === 'WAIT') return 'WAIT';
  return 'UNKNOWN';
}

export function parseStrictIsoTimestampMs(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!ISO_WITH_TZ_REGEX.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function getScoreVerdict(score: number | null): ScoreVerdict {
  if (score === null || !Number.isFinite(score)) return 'KHÔNG HỢP LỆ';
  if (score >= COCKPIT_RULES.SCORE_STRONG) return 'MẠNH';
  if (score >= COCKPIT_RULES.SCORE_THRESHOLD) return 'TRUNG BÌNH';
  if (score >= COCKPIT_RULES.SCORE_WEAK) return 'YẾU';
  return 'BỎ';
}

/**
 * Tính R:R một cách fail-closed. Chỉ tính khi direction là chính xác 'BUY' hoặc 'SELL'
 * và toàn bộ mức giá hữu hạn, dương, đúng chiều rủi ro/lợi nhuận.
 */
export function computeRR(
  direction: unknown,
  price: unknown,
  sl: unknown,
  tp: unknown
): number | null {
  const dir = parseStrictDirection(direction);
  if (dir !== 'BUY' && dir !== 'SELL') return null;
  if (!isPositiveFinite(price) || !isPositiveFinite(sl) || !isPositiveFinite(tp)) {
    return null;
  }

  const side = dir === 'BUY' ? 1 : -1;
  const risk = side * (price - sl);
  const reward = side * (tp - price);
  if (risk <= 0 || reward <= 0) return null;
  return reward / risk;
}

export function getEffectiveStaleThresholdSec(configured?: unknown): number {
  if (isPositiveFinite(configured)) {
    return Math.min(COCKPIT_RULES.STALE_THRESHOLD_SECONDS, configured);
  }
  return COCKPIT_RULES.STALE_THRESHOLD_SECONDS;
}

function buildFallbackSnapshot(symbol: SymbolCode): SymbolSnapshot {
  return {
    symbol,
    displayName: symbol === 'XAUUSD' ? 'Vàng giao ngay / USD' : 'Bạc giao ngay / USD',
    digits: symbol === 'XAUUSD' ? 2 : 3,
    timeframe: 'M15',
    direction: 'WAIT',
    currentPrice: Number.NaN,
    change24hPct: Number.NaN,
    atr: Number.NaN,
    entry: null,
    sl: null,
    tp1: null,
    tp2: null,
    scoreComponents: {
      ema20: { points: Number.NaN, maxPoints: 20, emaValue: Number.NaN, detail: 'Thiếu dữ liệu' },
      roc10: { points: Number.NaN, maxPoints: 20, rocPct: Number.NaN, detail: 'Thiếu dữ liệu' },
      session: { points: Number.NaN, maxPoints: 5, sessionName: '—', detail: 'Thiếu dữ liệu' },
      rsi14: { value: Number.NaN, points: 0, maxPoints: 0, note: 'Thiếu dữ liệu' },
    },
    fomo: true,
    newsBlocked: true,
    newsDetail: null,
    updatedAt: '',
    dataSourceLabel: 'Thiếu dữ liệu',
    accountMode: 'DEMO',
  };
}

export function evaluateSymbolPlan(
  rawSnapshot: unknown,
  nowMs: number,
  loadedAtMs: number,
  isSample: boolean,
  configuredStaleThresholdSec?: unknown,
  expectedSymbol: SymbolCode = 'XAUUSD'
): EvaluatedSymbolPlan {
  const staleThresholdSec = getEffectiveStaleThresholdSec(configuredStaleThresholdSec);
  const blockingReasons: BlockingReason[] = [];

  if (!isRecord(rawSnapshot)) {
    blockingReasons.push({
      code: 'MISSING_SNAPSHOT',
      shortLabel: 'Thiếu dữ liệu mã',
      detail: `Không có dữ liệu snapshot hợp lệ cho ${expectedSymbol}. Hệ thống chặn an toàn (fail-closed).`,
    });
    return {
      symbol: expectedSymbol,
      snapshot: buildFallbackSnapshot(expectedSymbol),
      direction: 'UNKNOWN',
      rawScore: null,
      scoreNormalized: null,
      scoreValid: false,
      verdict: 'KHÔNG HỢP LỆ',
      planRR: null,
      liveRR: null,
      driftFromEntry: null,
      driftInAtr: null,
      isFomo: false,
      fomoValid: false,
      newsStatusValid: false,
      atrValid: false,
      timestampValid: false,
      isFutureTimestamp: false,
      futureSkewSec: 0,
      dataAgeSec: null,
      isStale: true,
      staleThresholdSec,
      status: 'BLOCKED',
      gates: {
        directionValid: false,
        scorePass: false,
        rrPass: false,
        noFomo: false,
        noNewsBlock: false,
        atrValid: false,
        freshData: false,
      },
      blockingReasons,
    };
  }

  const symbol: SymbolCode =
    rawSnapshot.symbol === 'XAUUSD' || rawSnapshot.symbol === 'XAGUSD'
      ? rawSnapshot.symbol
      : expectedSymbol;

  const snapshot = {
    ...buildFallbackSnapshot(symbol),
    ...rawSnapshot,
    symbol,
  } as SymbolSnapshot;

    // 0) Identity: symbol phai khop o hien thi va timeframe phai la M15 (P0-1)
      if (rawSnapshot.symbol !== expectedSymbol || rawSnapshot.timeframe !== 'M15') {
        blockingReasons.push({
          code: 'INVALID_IDENTITY',
          shortLabel: 'Sai mã/khung thời gian',
          detail: `Snapshot symbol="${String(rawSnapshot.symbol ?? 'thiếu')}" timeframe="${String(rawSnapshot.timeframe ?? 'thiếu')}" không khớp ${expectedSymbol}/M15. Chặn fail-closed.`,
        });
      }
  

  // 1) Strict direction check: ONLY 'BUY', 'SELL', 'WAIT'; anything else => 'UNKNOWN' -> BLOCKED
  const direction = parseStrictDirection(rawSnapshot.direction);
  const isTradeDirection = direction === 'BUY' || direction === 'SELL';
  const isWaitDirection = direction === 'WAIT';

  if (direction === 'UNKNOWN') {
    blockingReasons.push({
      code: 'INVALID_DIRECTION',
      shortLabel: 'Hướng không hợp lệ',
      detail: `Giá trị direction="${String(rawSnapshot.direction ?? 'thiếu')}" không hợp lệ (chỉ chấp nhận BUY/SELL/WAIT; tuyệt đối không mặc định thành SELL).`,
    });
  } else if (isWaitDirection) {
    blockingReasons.push({
      code: 'DIRECTION_WAIT',
      shortLabel: 'Trạng thái WAIT',
      detail: 'Chưa xác nhận hướng BUY/SELL rõ ràng trên M15 — đứng ngoài quan sát.',
    });
  }

  // 2) Strict spot price & ATR validation (ATR must be finite > 0)
  const priceValid = isPositiveFinite(rawSnapshot.currentPrice);
  if (!priceValid) {
    blockingReasons.push({
      code: 'INVALID_PRICE',
      shortLabel: 'Giá hiện tại không hợp lệ',
      detail: 'Thiếu hoặc sai định dạng giá Spot (currentPrice phải là số hữu hạn > 0).',
    });
  }

  const atrValid = isPositiveFinite(rawSnapshot.atr);
  if (!atrValid) {
    blockingReasons.push({
      code: 'INVALID_ATR',
      shortLabel: 'ATR không hợp lệ',
      detail: 'ATR(M15) bị thiếu, không phải số hữu hạn hoặc ≤ 0. Không thể đánh giá FOMO và độ biến động.',
    });
  }

  // 3) Strict score component validation
  const sc = isRecord(rawSnapshot.scoreComponents) ? rawSnapshot.scoreComponents : null;
  const emaObj = sc && isRecord(sc.ema20) ? sc.ema20 : null;
  const rocObj = sc && isRecord(sc.roc10) ? sc.roc10 : null;
  const sessObj = sc && isRecord(sc.session) ? sc.session : null;

  const emaPtsValid =
    emaObj !== null &&
    isFiniteNumber(emaObj.points) &&
    emaObj.points >= 0 &&
    emaObj.points <= 20;
  const rocPtsValid =
    rocObj !== null &&
    isFiniteNumber(rocObj.points) &&
    rocObj.points >= 0 &&
    rocObj.points <= 20;
  const sessPtsValid =
    sessObj !== null &&
    isFiniteNumber(sessObj.points) &&
    sessObj.points >= 0 &&
    sessObj.points <= 5;

  let rawScore: number | null = null;
  let scoreNormalized: number | null = null;
  let scoreValid = emaPtsValid && rocPtsValid && sessPtsValid;
  let scoreInvalidDetail = '';

  if (scoreValid) {
    rawScore =
      (emaObj!.points as number) +
      (rocObj!.points as number) +
      (sessObj!.points as number);
    scoreNormalized = Math.min(
      100,
      Math.max(0, Math.round((rawScore / COCKPIT_RULES.SCORE_RAW_MAX) * 100))
    );

    if (rawSnapshot.scoreNormalized !== undefined) {
      if (
        !isFiniteNumber(rawSnapshot.scoreNormalized) ||
        rawSnapshot.scoreNormalized < 0 ||
        rawSnapshot.scoreNormalized > 100
      ) {
        scoreValid = false;
        scoreInvalidDetail =
          'Trường scoreNormalized từ API không hợp lệ (ngoài phạm vi 0–100 hoặc không phải số).';
      } else if (Math.abs(rawSnapshot.scoreNormalized - scoreNormalized) > 1) {
        scoreValid = false;
        scoreInvalidDetail = `Điểm API (${rawSnapshot.scoreNormalized}) không khớp điểm tính lại từ 3 thành phần (${scoreNormalized}).`;
      }
    }
  } else {
    const badParts: string[] = [];
    if (!emaPtsValid) badParts.push('EMA20 (0–20)');
    if (!rocPtsValid) badParts.push('ROC10 (0–20)');
    if (!sessPtsValid) badParts.push('Phiên (0–5)');
    scoreInvalidDetail = `Thiếu hoặc sai điểm thành phần: ${badParts.join(', ')}.`;
  }

  const verdict = getScoreVerdict(scoreValid ? scoreNormalized : null);
  const scorePass =
    scoreValid &&
    scoreNormalized !== null &&
    scoreNormalized >= COCKPIT_RULES.SCORE_THRESHOLD;

  if (!scoreValid) {
    blockingReasons.push({
      code: 'INVALID_SCORE',
      shortLabel: 'Điểm không hợp lệ',
      detail: scoreInvalidDetail,
    });
  } else if (scoreNormalized !== null && scoreNormalized < COCKPIT_RULES.SCORE_THRESHOLD) {
    blockingReasons.push({
      code: 'LOW_SCORE',
      shortLabel: `Điểm thấp (${scoreNormalized} < ${COCKPIT_RULES.SCORE_THRESHOLD})`,
      detail: `Tổng điểm chuẩn hóa ${scoreNormalized}/100 chưa đạt ngưỡng kích hoạt tối thiểu ${COCKPIT_RULES.SCORE_THRESHOLD}/100.`,
    });
  }

  // 4) Strict trade plan levels & RR validation
  const entryValid = isPositiveFinite(rawSnapshot.entry);
  const slValid = isPositiveFinite(rawSnapshot.sl);
  const tp1Valid = isPositiveFinite(rawSnapshot.tp1);
  const planLevelsValid = entryValid && slValid && tp1Valid;

  const planRR = isTradeDirection
    ? computeRR(direction, rawSnapshot.entry, rawSnapshot.sl, rawSnapshot.tp1)
    : null;
  const liveRR = isTradeDirection
    ? computeRR(direction, rawSnapshot.currentPrice, rawSnapshot.sl, rawSnapshot.tp1)
    : null;

  if (isTradeDirection) {
    if (!planLevelsValid) {
      blockingReasons.push({
        code: 'INVALID_PLAN_LEVELS',
        shortLabel: 'Thiếu mức giá kế hoạch',
        detail: 'Entry, SL và TP1 đều phải là số hữu hạn > 0 để kích hoạt tín hiệu.',
      });
    } else {
      if (planRR === null) {
        blockingReasons.push({
          code: 'LOW_PLAN_RR',
          shortLabel: 'RR kế hoạch không hợp lệ',
          detail: `Cấu trúc Entry/SL/TP1 không đúng chiều ${direction} nên không thể tính RR kế hoạch.`,
        });
      } else if (planRR + FP_EPS < COCKPIT_RULES.MIN_RR) {
        blockingReasons.push({
          code: 'LOW_PLAN_RR',
          shortLabel: `RR kế hoạch < ${COCKPIT_RULES.MIN_RR}`,
          detail: `RR kế hoạch đạt ${planRR.toFixed(2)}R, thấp hơn ngưỡng tối thiểu ${COCKPIT_RULES.MIN_RR.toFixed(1)}R.`,
        });
      }

      if (liveRR === null) {
        blockingReasons.push({
          code: 'LOW_LIVE_RR',
          shortLabel: 'RR trực tiếp không hợp lệ',
          detail: `Tại giá hiện tại, SL/TP1 không hợp lệ cho hướng ${direction}.`,
        });
      } else if (liveRR + FP_EPS < COCKPIT_RULES.MIN_RR) {
        blockingReasons.push({
          code: 'LOW_LIVE_RR',
          shortLabel: `RR trực tiếp < ${COCKPIT_RULES.MIN_RR}`,
          detail: `Tại giá hiện tại, RR trực tiếp còn ${liveRR.toFixed(2)}R (yêu cầu ≥ ${COCKPIT_RULES.MIN_RR.toFixed(1)}R).`,
        });
      }
    }
  }

  const rrPass =
    isTradeDirection &&
    planLevelsValid &&
    planRR !== null &&
    liveRR !== null &&
    planRR + FP_EPS >= COCKPIT_RULES.MIN_RR &&
    liveRR + FP_EPS >= COCKPIT_RULES.MIN_RR;

  // 5) Strict FOMO check: API field MUST be explicitly boolean false, AND drift <= 0.5×ATR
  let driftFromEntry: number | null = null;
  let driftInAtr: number | null = null;
  if (isTradeDirection && priceValid && entryValid) {
    const side = direction === 'BUY' ? 1 : -1;
    driftFromEntry = side * ((rawSnapshot.currentPrice as number) - (rawSnapshot.entry as number));
    if (atrValid) {
      driftInAtr = driftFromEntry / (rawSnapshot.atr as number);
    }
  }

  const rawFomo = rawSnapshot.fomo;
  const fomoFieldIsBoolean = typeof rawFomo === 'boolean';
  const fomoComputed =
    isTradeDirection &&
    atrValid &&
    driftFromEntry !== null &&
    driftFromEntry > (rawSnapshot.atr as number) * COCKPIT_RULES.FOMO_ATR_MULTIPLIER + FP_EPS;

  const isFomo = rawFomo === true || fomoComputed;
  const fomoValid = fomoFieldIsBoolean;

  if (!fomoFieldIsBoolean) {
    blockingReasons.push({
      code: 'FOMO_INVALID',
      shortLabel: 'Thiếu trạng thái FOMO',
      detail: 'Trường fomo bắt buộc phải là boolean tường minh (false). Thiếu hoặc sai kiểu dữ liệu sẽ bị chặn.',
    });
  } else if (rawFomo === true && !fomoComputed) {
    blockingReasons.push({
      code: 'FOMO',
      shortLabel: 'Cảnh báo FOMO (API)',
      detail: 'Nguồn dữ liệu đánh dấu fomo=true — chặn đuổi giá.',
    });
  } else if (fomoComputed && driftInAtr !== null) {
    blockingReasons.push({
      code: 'FOMO',
      shortLabel: 'Cảnh báo FOMO',
      detail: `Giá đã chạy lệch +${driftInAtr.toFixed(2)}×ATR khỏi Entry theo hướng tín hiệu (vượt mức cho phép ${COCKPIT_RULES.FOMO_ATR_MULTIPLIER}×ATR).`,
    });
  }

  const noFomo = rawFomo === false && !fomoComputed && (isWaitDirection || (isTradeDirection && atrValid && entryValid && priceValid));

  // 6) Strict newsBlocked check: MUST be explicitly boolean false
  const rawNewsBlocked = rawSnapshot.newsBlocked;
  const newsStatusValid = typeof rawNewsBlocked === 'boolean';
  const noNewsBlock = rawNewsBlocked === false;

  if (!newsStatusValid) {
    blockingReasons.push({
      code: 'NEWS_STATUS_INVALID',
      shortLabel: 'Thiếu trạng thái tin HIGH',
      detail: 'Trường newsBlocked bắt buộc phải là boolean tường minh (false). Thiếu hoặc sai kiểu dữ liệu sẽ bị chặn.',
    });
  } else if (rawNewsBlocked === true) {
    blockingReasons.push({
      code: 'NEWS_BLOCK',
      shortLabel: 'Chặn tin mạnh (HIGH)',
      detail:
        typeof rawSnapshot.newsDetail === 'string' && rawSnapshot.newsDetail.trim()
          ? `Đang trong vùng chặn tin kinh tế mạnh: ${rawSnapshot.newsDetail.trim()}.`
          : 'Đang trong cửa sổ tin tức kinh tế mức HIGH ảnh hưởng tới USD/Kim loại.',
    });
  }

  // 7) Strict timestamp & freshness check (present, valid ISO+TZ, not in future > skew, age < 60s)
  const parsedUpdatedAtMs = parseStrictIsoTimestampMs(rawSnapshot.updatedAt);
  let timestampValid = parsedUpdatedAtMs !== null;
  let isFutureTimestamp = false;
  let futureSkewSec = 0;
  let dataAgeSec: number | null = null;
  let isStale = false;

  if (!timestampValid) {
    isStale = true;
    blockingReasons.push({
      code: 'TIMESTAMP_INVALID',
      shortLabel: 'Timestamp thiếu / không hợp lệ',
      detail: 'Thiếu hoặc sai định dạng thời gian updatedAt (yêu cầu ISO-8601 có múi giờ Z hoặc ±HH:MM).',
    });
  } else if (isSample && isFiniteNumber(rawSnapshot.sampleInitialAgeSec)) {
    const sampleAge = rawSnapshot.sampleInitialAgeSec;
    if (sampleAge < -COCKPIT_RULES.FUTURE_CLOCK_SKEW_SECONDS) {
      isFutureTimestamp = true;
      futureSkewSec = Math.ceil(Math.abs(sampleAge));
      isStale = true;
      blockingReasons.push({
        code: 'FUTURE_TIMESTAMP',
        shortLabel: `Thời gian ở tương lai (+${futureSkewSec}s)`,
        detail: `Mốc dữ liệu mẫu nằm ở tương lai vượt ngưỡng lệch đồng hồ (${COCKPIT_RULES.FUTURE_CLOCK_SKEW_SECONDS}s).`,
      });
    } else {
      const elapsedSinceLoad = Math.max(0, Math.floor((nowMs - loadedAtMs) / 1000));
      dataAgeSec = Math.max(0, Math.floor(sampleAge) + elapsedSinceLoad);
      isStale = dataAgeSec >= staleThresholdSec;
    }
  } else {
    const deltaSec = (nowMs - (parsedUpdatedAtMs as number)) / 1000;
    if (deltaSec < -COCKPIT_RULES.FUTURE_CLOCK_SKEW_SECONDS) {
      isFutureTimestamp = true;
      futureSkewSec = Math.ceil(Math.abs(deltaSec));
      isStale = true;
      blockingReasons.push({
        code: 'FUTURE_TIMESTAMP',
        shortLabel: `Thời gian ở tương lai (+${futureSkewSec}s)`,
        detail: `Mốc updatedAt sớm hơn đồng hồ hiện tại ${futureSkewSec}s (vượt sai số cho phép ${COCKPIT_RULES.FUTURE_CLOCK_SKEW_SECONDS}s).`,
      });
    } else {
      dataAgeSec = deltaSec < 0 ? 0 : Math.floor(deltaSec);
      isStale = dataAgeSec >= staleThresholdSec;
    }
  }

  if (timestampValid && !isFutureTimestamp && isStale && dataAgeSec !== null) {
    blockingReasons.push({
      code: 'STALE_DATA',
      shortLabel: `Dữ liệu cũ (${dataAgeSec}s ≥ ${staleThresholdSec}s)`,
      detail: `Độ trễ dữ liệu ${dataAgeSec} giây không còn tươi (yêu cầu < ${staleThresholdSec} giây).`,
    });
  }

  const freshData =
    timestampValid &&
    !isFutureTimestamp &&
    dataAgeSec !== null &&
    dataAgeSec >= 0 &&
    dataAgeSec < staleThresholdSec;

  // 8) Fail-closed final status
  const hasHardFailure = blockingReasons.some((r) => r.code !== 'DIRECTION_WAIT' && r.code !== 'LOW_SCORE');
  let status: PlanStatus;
  if (isWaitDirection && !hasHardFailure) {
    status = 'WAIT';
  } else if (
    isTradeDirection &&
    scorePass &&
    rrPass &&
    noFomo &&
    noNewsBlock &&
    atrValid &&
    priceValid &&
    freshData &&
    blockingReasons.length === 0
  ) {
    status = 'ACTIVE';
  } else {
    status = 'BLOCKED';
  }

  return {
    symbol,
    snapshot,
    direction,
    rawScore,
    scoreNormalized,
    scoreValid,
    verdict,
    planRR,
    liveRR,
    driftFromEntry,
    driftInAtr,
    isFomo,
    fomoValid,
    newsStatusValid,
    atrValid,
    timestampValid,
    isFutureTimestamp,
    futureSkewSec,
    dataAgeSec,
    isStale,
    staleThresholdSec,
    status,
    gates: {
      directionValid: isTradeDirection,
      scorePass,
      rrPass,
      noFomo,
      noNewsBlock,
      atrValid,
      freshData,
    },
    blockingReasons,
  };
}

export function formatPrice(value: number | null | undefined, digits: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function formatNumber(value: number | null | undefined, digits: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function formatAgeVi(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return 'Không xác định';
  if (seconds < 60) return `${seconds} giây trước`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}p ${String(secs).padStart(2, '0')}s trước`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}g ${remMins}p trước`;
}

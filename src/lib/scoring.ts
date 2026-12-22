import { COCKPIT_RULES } from '@/config/reportConfig';
import type {
  BlockingReason,
  EvaluatedSymbolPlan,
  PlanStatus,
  ScoreVerdict,
  SymbolSnapshot,
} from '@/types/cockpit';

export function getScoreVerdict(score: number): ScoreVerdict {
  if (score >= COCKPIT_RULES.SCORE_STRONG) return 'MẠNH';
  if (score >= COCKPIT_RULES.SCORE_THRESHOLD) return 'TRUNG BÌNH';
  if (score >= COCKPIT_RULES.SCORE_WEAK) return 'YẾU';
  return 'BỎ';
}

export function computeRR(
  direction: 'BUY' | 'SELL' | 'WAIT',
  price: number | null,
  sl: number | null,
  tp: number | null
): number {
  if (
    direction === 'WAIT' ||
    price === null ||
    sl === null ||
    tp === null ||
    !Number.isFinite(price) ||
    !Number.isFinite(sl) ||
    !Number.isFinite(tp)
  ) {
    return 0;
  }

  const side = direction === 'BUY' ? 1 : -1;
  const risk = side * (price - sl);
  const reward = side * (tp - price);
  if (risk <= 0 || reward <= 0) return 0;
  return reward / risk;
}

export function computeDataAgeSeconds(
  snapshot: SymbolSnapshot,
  nowMs: number,
  loadedAtMs: number,
  isSample: boolean
): number {
  if (isSample && typeof snapshot.sampleInitialAgeSec === 'number') {
    const elapsedSinceLoad = Math.max(0, Math.floor((nowMs - loadedAtMs) / 1000));
    return Math.max(0, snapshot.sampleInitialAgeSec + elapsedSinceLoad);
  }
  const parsed = Date.parse(snapshot.updatedAt);
  if (!Number.isFinite(parsed)) return 9999;
  return Math.max(0, Math.floor((nowMs - parsed) / 1000));
}

export function evaluateSymbolPlan(
  snapshot: SymbolSnapshot,
  nowMs: number,
  loadedAtMs: number,
  isSample: boolean,
  staleThresholdSec: number = COCKPIT_RULES.STALE_THRESHOLD_SECONDS
): EvaluatedSymbolPlan {
  const { ema20, roc10, session } = snapshot.scoreComponents;

  const emaPts = Math.min(20, Math.max(0, ema20.points));
  const rocPts = Math.min(20, Math.max(0, roc10.points));
  const sessPts = Math.min(5, Math.max(0, session.points));
  const rawScore = emaPts + rocPts + sessPts;
  const scoreNormalized = Math.min(
    100,
    Math.max(0, Math.round((rawScore / COCKPIT_RULES.SCORE_RAW_MAX) * 100))
  );

  const verdict = getScoreVerdict(scoreNormalized);

  const planRR = computeRR(snapshot.direction, snapshot.entry, snapshot.sl, snapshot.tp1);
  const liveRR = computeRR(
    snapshot.direction,
    snapshot.currentPrice,
    snapshot.sl,
    snapshot.tp1
  );

  const side = snapshot.direction === 'BUY' ? 1 : snapshot.direction === 'SELL' ? -1 : 0;
  const driftFromEntry =
    side !== 0 && snapshot.entry !== null ? side * (snapshot.currentPrice - snapshot.entry) : 0;
  const driftInAtr = snapshot.atr > 0 ? driftFromEntry / snapshot.atr : 0;

  const eps = 1e-9;
  const isFomo =
    snapshot.direction !== 'WAIT' &&
    snapshot.atr > 0 &&
    driftFromEntry > snapshot.atr * COCKPIT_RULES.FOMO_ATR_MULTIPLIER + eps;

  const dataAgeSec = computeDataAgeSeconds(snapshot, nowMs, loadedAtMs, isSample);
  const isStale = dataAgeSec > staleThresholdSec;

  const scorePass = scoreNormalized >= COCKPIT_RULES.SCORE_THRESHOLD;
  const rrPass =
    snapshot.direction !== 'WAIT' &&
    planRR + eps >= COCKPIT_RULES.MIN_RR &&
    liveRR + eps >= COCKPIT_RULES.MIN_RR;
  const noFomo = !isFomo;
  const noNewsBlock = !snapshot.newsBlocked;
  const freshData = !isStale;

  const blockingReasons: BlockingReason[] = [];

  if (snapshot.direction === 'WAIT') {
    blockingReasons.push({
      code: 'DIRECTION_WAIT',
      shortLabel: 'Trạng thái WAIT',
      detail: 'Chưa xác nhận hướng BUY/SELL rõ ràng trên M15 — đứng ngoài quan sát.',
    });
  }

  if (!scorePass) {
    blockingReasons.push({
      code: 'LOW_SCORE',
      shortLabel: `Điểm thấp (${scoreNormalized} < ${COCKPIT_RULES.SCORE_THRESHOLD})`,
      detail: `Tổng điểm chuẩn hóa ${scoreNormalized}/100 chưa đạt ngưỡng kích hoạt tối thiểu ${COCKPIT_RULES.SCORE_THRESHOLD}/100.`,
    });
  }

  if (snapshot.direction !== 'WAIT' && planRR + eps < COCKPIT_RULES.MIN_RR) {
    blockingReasons.push({
      code: 'LOW_PLAN_RR',
      shortLabel: `RR kế hoạch < ${COCKPIT_RULES.MIN_RR}`,
      detail: `RR kế hoạch đạt ${planRR.toFixed(2)}R, thấp hơn ngưỡng tối thiểu ${COCKPIT_RULES.MIN_RR.toFixed(1)}R.`,
    });
  }

  if (snapshot.direction !== 'WAIT' && liveRR + eps < COCKPIT_RULES.MIN_RR) {
    blockingReasons.push({
      code: 'LOW_LIVE_RR',
      shortLabel: `RR trực tiếp < ${COCKPIT_RULES.MIN_RR}`,
      detail: `Tại giá hiện tại, RR trực tiếp còn ${liveRR.toFixed(2)}R (yêu cầu ≥ ${COCKPIT_RULES.MIN_RR.toFixed(1)}R).`,
    });
  }

  if (isFomo) {
    blockingReasons.push({
      code: 'FOMO',
      shortLabel: 'Cảnh báo FOMO',
      detail: `Giá đã chạy lệch +${driftInAtr.toFixed(2)}×ATR khỏi Entry theo hướng tín hiệu (vượt mức cho phép ${COCKPIT_RULES.FOMO_ATR_MULTIPLIER}×ATR).`,
    });
  }

  if (snapshot.newsBlocked) {
    blockingReasons.push({
      code: 'NEWS_BLOCK',
      shortLabel: 'Chặn tin mạnh (HIGH)',
      detail: snapshot.newsDetail
        ? `Đang trong vùng chặn tin kinh tế mạnh: ${snapshot.newsDetail}.`
        : 'Đang trong cửa sổ tin tức kinh tế mức HIGH ảnh hưởng tới USD/Kim loại.',
    });
  }

  if (isStale) {
    blockingReasons.push({
      code: 'STALE_DATA',
      shortLabel: `Dữ liệu cũ (${dataAgeSec}s)`,
      detail: `Độ trễ dữ liệu ${dataAgeSec} giây vượt ngưỡng tươi ${staleThresholdSec} giây.`,
    });
  }

  let status: PlanStatus;
  if (snapshot.direction === 'WAIT') {
    status = 'WAIT';
  } else if (blockingReasons.length > 0) {
    status = 'BLOCKED';
  } else {
    status = 'ACTIVE';
  }

  return {
    snapshot,
    rawScore,
    scoreNormalized,
    verdict,
    planRR,
    liveRR,
    driftFromEntry,
    driftInAtr,
    isFomo,
    dataAgeSec,
    isStale,
    status,
    gates: {
      scorePass,
      rrPass,
      noFomo,
      noNewsBlock,
      freshData,
    },
    blockingReasons,
  };
}

export function formatPrice(value: number | null, digits: number): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function formatAgeVi(seconds: number): string {
  if (seconds < 60) return `${seconds} giây trước`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}p ${String(secs).padStart(2, '0')}s trước`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}g ${remMins}p trước`;
}

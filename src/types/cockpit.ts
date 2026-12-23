export type SymbolCode = 'XAUUSD' | 'XAGUSD';

export type TradeDirection = 'BUY' | 'SELL' | 'WAIT';

export type EvaluatedDirection = TradeDirection | 'UNKNOWN';

export type PlanStatus = 'ACTIVE' | 'WAIT' | 'BLOCKED';

export type CloseLabelType =
  | 'BOT_CLOSED'
  | 'BROKER_TP'
  | 'BROKER_SL'
  | 'MANUAL_EXTERNAL';

export type CloseFilterValue = 'ALL' | CloseLabelType | 'UNKNOWN';

export type AccountMode = 'DEMO' | 'PAPER' | 'REAL';

export type AccountModeFilterValue = 'ALL' | AccountMode | 'UNKNOWN';

export type ScoreVerdict = 'MẠNH' | 'TRUNG BÌNH' | 'YẾU' | 'BỎ' | 'KHÔNG HỢP LỆ';

export type BlockingReasonCode =
  | 'MISSING_SNAPSHOT'
  | 'INVALID_IDENTITY'
  | 'DIRECTION_WAIT'
  | 'INVALID_DIRECTION'
  | 'INVALID_PRICE'
  | 'INVALID_ATR'
  | 'INVALID_PLAN_LEVELS'
  | 'INVALID_SCORE'
  | 'LOW_SCORE'
  | 'LOW_PLAN_RR'
  | 'LOW_LIVE_RR'
  | 'FOMO'
  | 'FOMO_INVALID'
  | 'NEWS_BLOCK'
  | 'NEWS_STATUS_INVALID'
  | 'TIMESTAMP_INVALID'
  | 'FUTURE_TIMESTAMP'
  | 'STALE_DATA';

export interface BlockingReason {
  code: BlockingReasonCode;
  shortLabel: string;
  detail: string;
}

export interface ScoreComponents {
  ema20: {
    points: number;
    maxPoints: 20;
    emaValue: number;
    detail: string;
  };
  roc10: {
    points: number;
    maxPoints: 20;
    rocPct: number;
    detail: string;
  };
  session: {
    points: number;
    maxPoints: 5;
    sessionName: string;
    detail: string;
  };
  rsi14: {
    value: number;
    points: 0;
    maxPoints: 0;
    note: string;
  };
}

export interface SymbolSnapshot {
  symbol: SymbolCode;
  displayName: string;
  digits: number;
  timeframe: 'M15';
  direction: TradeDirection;
  currentPrice: number;
  change24hPct: number;
  atr: number;
  entry: number | null;
  sl: number | null;
  tp1: number | null;
  tp2: number | null;
  scoreComponents: ScoreComponents;
  /** Tuỳ chọn từ API; nếu có phải khớp công thức chuẩn hóa từ 3 yếu tố chấm điểm */
  scoreNormalized?: number;
  /** Bắt buộc phải là boolean false tường minh để vượt cổng FOMO (thiếu/sai => BLOCKED) */
  fomo: boolean;
  /** Bắt buộc phải là boolean false tường minh để vượt cổng tin mạnh (thiếu/sai => BLOCKED) */
  newsBlocked: boolean;
  newsDetail?: string | null;
  /** ISO timestamp (có múi giờ Z hoặc ±HH:MM) lần cập nhật giá/tín hiệu gần nhất */
  updatedAt: string;
  /** Tuỳ chọn cho dữ liệu mẫu để hiển thị độ trễ thực tế tương đối lúc mở trang */
  sampleInitialAgeSec?: number;
  dataSourceLabel: string;
  accountMode: AccountMode;
  notes?: string;
}

export interface EvaluatedSymbolPlan {
  symbol: SymbolCode;
  snapshot: SymbolSnapshot;
  direction: EvaluatedDirection;
  rawScore: number | null;
  scoreNormalized: number | null;
  scoreValid: boolean;
  verdict: ScoreVerdict;
  planRR: number | null;
  liveRR: number | null;
  driftFromEntry: number | null;
  driftInAtr: number | null;
  isFomo: boolean;
  fomoValid: boolean;
  newsStatusValid: boolean;
  atrValid: boolean;
  timestampValid: boolean;
  isFutureTimestamp: boolean;
  futureSkewSec: number;
  dataAgeSec: number | null;
  isStale: boolean;
  staleThresholdSec: number;
  status: PlanStatus;
  gates: {
    directionValid: boolean;
    scorePass: boolean;
    rrPass: boolean;
    noFomo: boolean;
    noNewsBlock: boolean;
    atrValid: boolean;
    freshData: boolean;
  };
  blockingReasons: BlockingReason[];
}

export interface HistoryPlanRecord {
  id: string;
  timeUtc: string;
  symbol: SymbolCode;
  direction: 'BUY' | 'SELL' | string;
  score: number;
  entry: number;
  sl: number;
  tp: number;
  tp2?: number;
  planRR: number;
  outcomeR: number;
  closeType: CloseLabelType | string;
  closeLabel: string;
  session: string;
  accountMode: AccountMode | string;
  note?: string;
}

export interface HistoryFilterState {
  symbol: 'ALL' | SymbolCode;
  direction: 'ALL' | 'BUY' | 'SELL';
  outcome: 'ALL' | 'WIN' | 'LOSS' | 'BE';
  closeType: CloseFilterValue;
  accountMode: AccountModeFilterValue;
  excludeManual: boolean;
  searchQuery: string;
  pageSize: number;
}

export interface CockpitReportPayload {
  schemaVersion: '1.0';
  generatedAt: string;
  isSample: boolean;
  accountMode: AccountMode;
  sourceLabel: string;
  staleThresholdSec?: number;
  symbols: Record<SymbolCode, SymbolSnapshot>;
  history: HistoryPlanRecord[];
}

export interface KpiSummary {
  /** Số bản ghi hợp lệ được đưa vào tính KPI (đã loại UNKNOWN closeType/accountMode & outcomeR lỗi) */
  sampleSize: number;
  /** Tổng số bản ghi sau bộ lọc trước khi loại trừ dữ liệu không hợp lệ */
  filteredTotalRecords: number;
  /** Số bản ghi có closeType không xác định (bị loại khỏi KPI và đếm riêng) */
  unknownCloseTypeCount: number;
  /** Số bản ghi có accountMode không xác định (bị loại khỏi KPI và đếm riêng) */
  unknownAccountModeCount: number;
  /** Số bản ghi có outcomeR thiếu hoặc không hữu hạn (bị loại khỏi KPI) */
  invalidOutcomeCount: number;
  /** True nếu tập bản ghi hợp lệ chứa nhiều hơn 1 chế độ tài khoản (VD: trộn REAL và DEMO) */
  isMixedAccountModes: boolean;
  /** Danh sách chế độ tài khoản hợp lệ đang xuất hiện */
  presentAccountModes: AccountMode[];
  /** Chế độ tài khoản duy nhất đang được tính KPI (null nếu trống hoặc bị trộn) */
  kpiAccountMode: AccountMode | null;
  /** Đếm số bản ghi theo chế độ tài khoản trên tập đã lọc */
  accountModeCounts: Record<AccountMode | 'UNKNOWN', number>;
  isSmallSample: boolean;
  wins: number;
  losses: number;
  breakevens: number;
  winRatePct: number;
  expectancyR: number;
  totalR: number;
  profitFactor: number | null;
  grossProfitR: number;
  grossLossR: number;
  avgWinR: number;
  avgLossR: number;
  closeTypeCounts: Record<CloseLabelType, number>;
}

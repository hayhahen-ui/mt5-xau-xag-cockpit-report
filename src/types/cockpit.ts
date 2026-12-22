export type SymbolCode = 'XAUUSD' | 'XAGUSD';

export type TradeDirection = 'BUY' | 'SELL' | 'WAIT';

export type PlanStatus = 'ACTIVE' | 'WAIT' | 'BLOCKED';

export type CloseLabelType =
  | 'BOT_CLOSED'
  | 'BROKER_TP'
  | 'BROKER_SL'
  | 'MANUAL_EXTERNAL';

export type AccountMode = 'DEMO' | 'PAPER' | 'REAL';

export type ScoreVerdict = 'MẠNH' | 'TRUNG BÌNH' | 'YẾU' | 'BỎ';

export type BlockingReasonCode =
  | 'DIRECTION_WAIT'
  | 'LOW_SCORE'
  | 'LOW_PLAN_RR'
  | 'LOW_LIVE_RR'
  | 'FOMO'
  | 'NEWS_BLOCK'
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
  /** Tuỳ chọn từ API; hệ thống luôn tính lại từ 3 yếu tố chấm điểm */
  scoreNormalized?: number;
  newsBlocked: boolean;
  newsDetail?: string | null;
  /** ISO timestamp lần cập nhật giá/tín hiệu gần nhất từ nguồn dữ liệu */
  updatedAt: string;
  /** Tuỳ chọn cho dữ liệu mẫu để hiển thị độ trễ thực tế tương đối lúc mở trang */
  sampleInitialAgeSec?: number;
  dataSourceLabel: string;
  accountMode: AccountMode;
  notes?: string;
}

export interface EvaluatedSymbolPlan {
  snapshot: SymbolSnapshot;
  rawScore: number;
  scoreNormalized: number;
  verdict: ScoreVerdict;
  planRR: number;
  liveRR: number;
  driftFromEntry: number;
  driftInAtr: number;
  isFomo: boolean;
  dataAgeSec: number;
  isStale: boolean;
  status: PlanStatus;
  gates: {
    scorePass: boolean;
    rrPass: boolean;
    noFomo: boolean;
    noNewsBlock: boolean;
    freshData: boolean;
  };
  blockingReasons: BlockingReason[];
}

export interface HistoryPlanRecord {
  id: string;
  timeUtc: string;
  symbol: SymbolCode;
  direction: 'BUY' | 'SELL';
  score: number;
  entry: number;
  sl: number;
  tp: number;
  tp2?: number;
  planRR: number;
  outcomeR: number;
  closeType: CloseLabelType;
  closeLabel: string;
  session: string;
  accountMode: AccountMode;
  note?: string;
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
  sampleSize: number;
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

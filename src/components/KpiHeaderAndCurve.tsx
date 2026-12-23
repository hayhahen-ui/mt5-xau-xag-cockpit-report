'use client';

import { AlertTriangle, BarChart3, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import { COCKPIT_RULES } from '@/config/reportConfig';
import {
  formatProfitFactor,
  formatSignedR,
  type EquityPoint,
} from '@/lib/kpi';
import type { AccountMode, KpiSummary } from '@/types/cockpit';

interface KpiHeaderAndCurveProps {
  kpi: KpiSummary;
  curve: EquityPoint[];
  isSample: boolean;
  excludeManual: boolean;
  onSelectAccountMode: (mode: AccountMode) => void;
}

export function KpiHeaderAndCurve({
  kpi,
  curve,
  isSample,
  excludeManual,
  onSelectAccountMode,
}: KpiHeaderAndCurveProps) {
  const manualCount = kpi.closeTypeCounts.MANUAL_EXTERNAL;
  const botCount = kpi.closeTypeCounts.BOT_CLOSED;
  const brokerCount =
    kpi.closeTypeCounts.BROKER_TP + kpi.closeTypeCounts.BROKER_SL;

  const totalExcluded =
    kpi.unknownCloseTypeCount + kpi.unknownAccountModeCount + kpi.invalidOutcomeCount;

  // Build SVG path for cumulative R curve
  const width = 640;
  const height = 112;
  const padX = 10;
  const padY = 14;

  const values = [0, ...curve.map((p) => p.cumulativeR)];
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(0.5, ...values);
  const range = Math.max(1, maxVal - minVal);

  const toX = (idx: number) => {
    if (values.length <= 1) return padX;
    return padX + (idx / (values.length - 1)) * (width - padX * 2);
  };
  const toY = (val: number) => {
    return height - padY - ((val - minVal) / range) * (height - padY * 2);
  };

  const zeroY = toY(0);
  const linePath = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
    .join(' ');
  const areaPath =
    values.length > 1
      ? `${linePath} L ${toX(values.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${toX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`
      : '';

  const isNetPositive = kpi.totalR >= 0;
  const canShowMetrics = !kpi.isMixedAccountModes && kpi.sampleSize > 0;

  return (
    <div className="space-y-3">
      {/* Mixed REAL/DEMO/PAPER blocking warning */}
      {kpi.isMixedAccountModes && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/45 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div>
                <div className="font-semibold text-rose-200">
                  Đã chặn tính KPI: phát hiện trộn lẫn nhiều chế độ tài khoản ({kpi.presentAccountModes.join(' + ')}).
                </div>
                <p className="mt-0.5 text-rose-200/80">
                  Hệ thống tuyệt đối không trộn bản ghi REAL và DEMO/PAPER trong cùng một thống kê hiệu suất. Hãy chọn riêng một chế độ để xem KPI chính xác.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {kpi.presentAccountModes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSelectAccountMode(mode)}
                  className="rounded-md border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 font-mono text-[11px] font-semibold text-rose-100 hover:bg-rose-500/35"
                >
                  Chỉ xem {mode} ({kpi.accountModeCounts[mode]})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Excluded unknown closeType / accountMode / invalid outcomeR notice */}
      {totalExcluded > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-950/25 px-3.5 py-2 text-xs text-violet-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-violet-300" />
          <span>
            Đã loại khỏi KPI và đếm riêng:{' '}
            {kpi.unknownCloseTypeCount > 0 && (
              <strong className="mr-2 font-mono text-violet-100">
                closeType UNKNOWN = {kpi.unknownCloseTypeCount}
              </strong>
            )}
            {kpi.unknownAccountModeCount > 0 && (
              <strong className="mr-2 font-mono text-violet-100">
                accountMode UNKNOWN = {kpi.unknownAccountModeCount}
              </strong>
            )}
            {kpi.invalidOutcomeCount > 0 && (
              <strong className="font-mono text-violet-100">
                outcomeR lỗi = {kpi.invalidOutcomeCount}
              </strong>
            )}
          </span>
        </div>
      )}

      {/* Small sample warning (n < 10) */}
      {!kpi.isMixedAccountModes && kpi.isSmallSample && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 rounded-lg border border-amber-500/45 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong className="font-semibold">
              Cỡ mẫu nhỏ (n = {kpi.sampleSize} &lt; {COCKPIT_RULES.MIN_MEANINGFUL_SAMPLE}) — Chưa có ý nghĩa thống kê.
            </strong>{' '}
            Tỷ lệ thắng, kỳ vọng R và Profit Factor có thể biến động mạnh trên tập mẫu ít hơn {COCKPIT_RULES.MIN_MEANINGFUL_SAMPLE} lệnh.
          </span>
        </div>
      )}

      {/* 5 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {/* Sample size n */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Cỡ mẫu hợp lệ (n)
            </span>
            {kpi.isMixedAccountModes ? (
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                TRỘN
              </span>
            ) : (
              kpi.isSmallSample && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  n &lt; 10
                </span>
              )
            )}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {kpi.isMixedAccountModes ? '—' : kpi.sampleSize}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {kpi.isMixedAccountModes
              ? 'Chọn 1 chế độ tài khoản'
              : `${kpi.wins}W · ${kpi.losses}L · ${kpi.breakevens}BE`}
          </div>
        </div>

        {/* Win Rate */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Tỷ lệ thắng
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {canShowMetrics ? `${kpi.winRatePct.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {canShowMetrics
              ? `TB thắng +${kpi.avgWinR.toFixed(2)}R / thua -${kpi.avgLossR.toFixed(2)}R`
              : 'Chưa đủ dữ liệu hợp lệ'}
          </div>
        </div>

        {/* Expectancy R */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Kỳ vọng (Expectancy)
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              !canShowMetrics
                ? 'text-slate-400'
                : kpi.expectancyR >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
            }`}
          >
            {canShowMetrics ? formatSignedR(kpi.expectancyR) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Trung bình mỗi lệnh</div>
        </div>

        {/* Total R */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Tổng R
            </span>
            {canShowMetrics &&
              (kpi.totalR >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
              ))}
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              !canShowMetrics
                ? 'text-slate-400'
                : kpi.totalR >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
            }`}
          >
            {canShowMetrics ? formatSignedR(kpi.totalR) : '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {canShowMetrics
              ? `+${kpi.grossProfitR.toFixed(1)}R / -${kpi.grossLossR.toFixed(1)}R`
              : '—'}
          </div>
        </div>

        {/* Profit Factor */}
        <div className="col-span-2 rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3 sm:col-span-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Profit Factor
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              !canShowMetrics || kpi.profitFactor === null
                ? 'text-slate-400'
                : kpi.profitFactor >= 1.2
                  ? 'text-emerald-400'
                  : kpi.profitFactor >= 1.0
                    ? 'text-amber-300'
                    : 'text-rose-400'
            }`}
          >
            {canShowMetrics ? formatProfitFactor(kpi.profitFactor) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {kpi.isMixedAccountModes
              ? 'Chặn trộn REAL/DEMO'
              : kpi.kpiAccountMode
                ? `Chế độ: ${kpi.kpiAccountMode}${isSample ? ' (mẫu)' : ''}`
                : 'Tính từ lịch sử lọc'}
          </div>
        </div>
      </div>

      {/* Close-Source Breakdown Strip + Cumulative R Curve */}
      <div className="rounded-lg border border-terminal-border bg-terminal-bg/70 p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="h-4 w-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-200">
              {kpi.isMixedAccountModes
                ? 'Đường cong R tích lũy bị tạm ẩn do trộn chế độ tài khoản'
                : `Đường cong R tích lũy theo bộ lọc (${curve.length} lệnh hợp lệ)`}
            </span>
            {!kpi.isMixedAccountModes && kpi.kpiAccountMode && (
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  kpi.kpiAccountMode === 'REAL'
                    ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                }`}
              >
                {kpi.kpiAccountMode}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span>
              Bot đóng: <strong className="font-mono text-sky-300">{botCount}</strong>
            </span>
            <span>·</span>
            <span>
              Broker TP/SL: <strong className="font-mono text-emerald-300">{brokerCount}</strong>
            </span>
            <span>·</span>
            <span>
              Thủ công:{' '}
              <strong className="font-mono text-amber-300">
                {excludeManual ? '0 (đã lọc)' : manualCount}
              </strong>
            </span>
            <span>·</span>
            <span>
              Không xác định (loại KPI):{' '}
              <strong
                className={`font-mono ${
                  kpi.unknownCloseTypeCount > 0 ? 'text-violet-300' : 'text-slate-300'
                }`}
              >
                {kpi.unknownCloseTypeCount}
              </strong>
            </span>
          </div>
        </div>

        {!kpi.isMixedAccountModes && curve.length > 1 && (
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-28 w-full"
              role="img"
              aria-label="Biểu đồ đường cong R tích lũy"
            >
              <defs>
                <linearGradient id="equityFillPos" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="equityFillNeg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Zero baseline */}
              <line
                x1={padX}
                y1={zeroY}
                x2={width - padX}
                y2={zeroY}
                stroke="#334155"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={padX + 2}
                y={Math.max(11, zeroY - 4)}
                fill="#64748B"
                fontSize="10"
                fontFamily="monospace"
              >
                0R
              </text>

              {/* Area */}
              <path
                d={areaPath}
                fill={isNetPositive ? 'url(#equityFillPos)' : 'url(#equityFillNeg)'}
              />

              {/* Curve */}
              <path
                d={linePath}
                fill="none"
                stroke={isNetPositive ? '#10B981' : '#F43F5E'}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Endpoint dot */}
              <circle
                cx={toX(values.length - 1)}
                cy={toY(values[values.length - 1])}
                r="3.5"
                fill={isNetPositive ? '#34D399' : '#FB7185'}
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

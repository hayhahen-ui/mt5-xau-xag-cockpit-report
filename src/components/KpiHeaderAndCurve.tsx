'use client';

import { AlertTriangle, BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { COCKPIT_RULES } from '@/config/reportConfig';
import {
  formatProfitFactor,
  formatSignedR,
  type EquityPoint,
} from '@/lib/kpi';
import type { KpiSummary } from '@/types/cockpit';

interface KpiHeaderAndCurveProps {
  kpi: KpiSummary;
  curve: EquityPoint[];
  isSample: boolean;
  excludeManual: boolean;
}

export function KpiHeaderAndCurve({
  kpi,
  curve,
  isSample,
  excludeManual,
}: KpiHeaderAndCurveProps) {
  const manualCount = kpi.closeTypeCounts.MANUAL_EXTERNAL;
  const botCount = kpi.closeTypeCounts.BOT_CLOSED;
  const brokerCount =
    kpi.closeTypeCounts.BROKER_TP + kpi.closeTypeCounts.BROKER_SL;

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

  return (
    <div className="space-y-3">
      {/* Small sample warning (n < 10) */}
      {kpi.isSmallSample && (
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
              Cỡ mẫu (n)
            </span>
            {kpi.isSmallSample && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                n &lt; 10
              </span>
            )}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {kpi.sampleSize}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {kpi.wins}W · {kpi.losses}L · {kpi.breakevens}BE
          </div>
        </div>

        {/* Win Rate */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Tỷ lệ thắng
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {kpi.sampleSize > 0 ? `${kpi.winRatePct.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            TB thắng +{kpi.avgWinR.toFixed(2)}R / thua -{kpi.avgLossR.toFixed(2)}R
          </div>
        </div>

        {/* Expectancy R */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Kỳ vọng (Expectancy)
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              kpi.sampleSize === 0
                ? 'text-slate-400'
                : kpi.expectancyR >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
            }`}
          >
            {kpi.sampleSize > 0 ? formatSignedR(kpi.expectancyR) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Trung bình mỗi lệnh</div>
        </div>

        {/* Total R */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Tổng R
            </span>
            {kpi.sampleSize > 0 &&
              (kpi.totalR >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
              ))}
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              kpi.sampleSize === 0
                ? 'text-slate-400'
                : kpi.totalR >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
            }`}
          >
            {kpi.sampleSize > 0 ? formatSignedR(kpi.totalR) : '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            +{kpi.grossProfitR.toFixed(1)}R / -{kpi.grossLossR.toFixed(1)}R
          </div>
        </div>

        {/* Profit Factor */}
        <div className="col-span-2 rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3 sm:col-span-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Profit Factor
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              kpi.profitFactor === null
                ? 'text-slate-400'
                : kpi.profitFactor >= 1.2
                  ? 'text-emerald-400'
                  : kpi.profitFactor >= 1.0
                    ? 'text-amber-300'
                    : 'text-rose-400'
            }`}
          >
            {formatProfitFactor(kpi.profitFactor)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {isSample ? 'Tính từ mẫu DEMO' : 'Tính từ lịch sử lọc'}
          </div>
        </div>
      </div>

      {/* Cumulative R Curve & Close-Source Breakdown */}
      {curve.length > 1 && (
        <div className="rounded-lg border border-terminal-border bg-terminal-bg/70 p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-slate-400" />
              <span className="text-xs font-semibold text-slate-200">
                Đường cong R tích lũy theo bộ lọc ({curve.length} lệnh)
              </span>
              {isSample && (
                <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  DEMO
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
            </div>
          </div>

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
        </div>
      )}
    </div>
  );
}

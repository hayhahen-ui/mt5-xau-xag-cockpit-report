'use client';

import { COCKPIT_RULES } from '@/config/reportConfig';
import type { EvaluatedSymbolPlan } from '@/types/cockpit';

interface ScoreAndRrGaugesProps {
  plan: EvaluatedSymbolPlan;
}

const RR_MAX_SCALE = 3.2;

export function ScoreAndRrGauges({ plan }: ScoreAndRrGaugesProps) {
  const {
    scoreNormalized,
    rawScore,
    scoreValid,
    verdict,
    planRR,
    liveRR,
    status,
    direction,
  } = plan;
  const isWait = status === 'WAIT' && direction === 'WAIT';
  const isUnknownDir = direction === 'UNKNOWN';
  const isActive = status === 'ACTIVE';

  const scoreThresholdPct = COCKPIT_RULES.SCORE_THRESHOLD; // 65%
  const rrThresholdPct = (COCKPIT_RULES.MIN_RR / RR_MAX_SCALE) * 100; // 50%

  const validScoreValue =
    scoreValid && scoreNormalized !== null && Number.isFinite(scoreNormalized)
      ? Math.min(100, Math.max(0, scoreNormalized))
      : null;
  const validPlanRR =
    planRR !== null && Number.isFinite(planRR) && planRR > 0 ? planRR : null;
  const validLiveRR =
    liveRR !== null && Number.isFinite(liveRR) && liveRR > 0 ? liveRR : null;

  const planRrPct =
    validPlanRR !== null ? Math.min(100, Math.max(0, (validPlanRR / RR_MAX_SCALE) * 100)) : 0;
  const liveRrPct =
    validLiveRR !== null ? Math.min(100, Math.max(0, (validLiveRR / RR_MAX_SCALE) * 100)) : 0;

  const scoreFillClass =
    validScoreValue === null
      ? 'bg-rose-500/40'
      : isWait
        ? 'bg-slate-500'
        : validScoreValue >= COCKPIT_RULES.SCORE_THRESHOLD
          ? isActive
            ? 'bg-emerald-500'
            : 'bg-amber-400'
          : 'bg-rose-500/85';

  const scoreValueClass =
    validScoreValue === null
      ? 'text-rose-400'
      : isWait
        ? 'text-slate-300'
        : validScoreValue >= COCKPIT_RULES.SCORE_THRESHOLD
          ? isActive
            ? 'text-emerald-400'
            : 'text-amber-300'
          : 'text-rose-400';

  const liveRrFillClass =
    isWait || isUnknownDir || validLiveRR === null
      ? 'bg-slate-600'
      : validLiveRR >= COCKPIT_RULES.MIN_RR
        ? isActive
          ? 'bg-emerald-500'
          : 'bg-amber-400'
        : 'bg-rose-500/85';

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {/* Score Gauge (0-100 with threshold at 65) */}
      <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Điểm tín hiệu
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className={`font-mono text-2xl font-bold tabular-nums ${scoreValueClass}`}>
                {validScoreValue !== null ? validScoreValue : '—'}
              </span>
              <span className="font-mono text-xs text-slate-500">/100</span>
              <span className="ml-1 rounded bg-terminal-bg px-1.5 py-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                {rawScore !== null && Number.isFinite(rawScore) ? rawScore : '—'}/
                {COCKPIT_RULES.SCORE_RAW_MAX} gốc
              </span>
            </div>
          </div>
          <span
            className={`rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
              validScoreValue === null
                ? 'border border-rose-500/45 bg-rose-500/15 text-rose-300'
                : isWait
                  ? 'border border-slate-600/60 bg-slate-800/80 text-slate-300'
                  : validScoreValue >= COCKPIT_RULES.SCORE_STRONG
                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : validScoreValue >= COCKPIT_RULES.SCORE_THRESHOLD
                      ? 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border border-rose-500/40 bg-rose-500/15 text-rose-300'
            }`}
          >
            {verdict}
          </span>
        </div>

        {/* Bar with 65 threshold marker */}
        <div className="relative mt-3 pt-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/95">
            {validScoreValue !== null && (
              <div
                className={`h-full rounded-full transition-all duration-500 ${scoreFillClass}`}
                style={{ width: `${validScoreValue}%` }}
              />
            )}
          </div>
          {/* Threshold pin at 65 */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 flex flex-col items-center"
            style={{ left: `${scoreThresholdPct}%` }}
          >
            <div className="h-5 w-0.5 bg-slate-100 shadow-[0_0_6px_rgba(255,255,255,0.65)]" />
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500 tabular-nums">
          <span>0</span>
          <span className="font-semibold text-slate-300">
            Ngưỡng {COCKPIT_RULES.SCORE_THRESHOLD}
          </span>
          <span>100</span>
        </div>
      </div>

      {/* RR Gauge (Plan RR & Live RR with threshold at 1.6) */}
      <div className="rounded-lg border border-terminal-border bg-terminal-elevated/60 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Tỷ lệ R:R (TP1)
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  isWait || isUnknownDir
                    ? 'text-slate-400'
                    : validLiveRR === null
                      ? 'text-rose-400'
                      : validLiveRR >= COCKPIT_RULES.MIN_RR
                        ? isActive
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                        : 'text-rose-400'
                }`}
              >
                {isWait || isUnknownDir || validLiveRR === null
                  ? '—'
                  : `${validLiveRR.toFixed(2)}R`}
              </span>
              <span className="text-[11px] text-slate-400">trực tiếp</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              RR kế hoạch
            </div>
            <div className="font-mono text-xs font-semibold text-slate-300 tabular-nums">
              {isWait
                ? 'Chờ tín hiệu'
                : isUnknownDir || validPlanRR === null
                  ? '—'
                  : `${validPlanRR.toFixed(2)}R`}
            </div>
          </div>
        </div>

        {/* Bar with 1.6 threshold marker & Plan RR tick */}
        <div className="relative mt-3 pt-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/95">
            {!isWait && !isUnknownDir && validLiveRR !== null && (
              <div
                className={`h-full rounded-full transition-all duration-500 ${liveRrFillClass}`}
                style={{ width: `${liveRrPct}%` }}
              />
            )}
          </div>

          {/* Plan RR marker */}
          {!isWait && !isUnknownDir && validPlanRR !== null && (
            <div
              title={`RR kế hoạch: ${validPlanRR.toFixed(2)}R`}
              className="pointer-events-none absolute top-1.5 h-3.5 w-1 -translate-x-1/2 rounded-sm bg-sky-400/90"
              style={{ left: `${planRrPct}%` }}
            />
          )}

          {/* Threshold pin at 1.6R */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 flex flex-col items-center"
            style={{ left: `${rrThresholdPct}%` }}
          >
            <div className="h-5 w-0.5 bg-slate-100 shadow-[0_0_6px_rgba(255,255,255,0.65)]" />
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500 tabular-nums">
          <span>0.0R</span>
          <span className="font-semibold text-slate-300">
            Ngưỡng {COCKPIT_RULES.MIN_RR.toFixed(1)}R
          </span>
          <span>{RR_MAX_SCALE.toFixed(1)}R</span>
        </div>
      </div>
    </div>
  );
}

'use client';

import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Info,
  Minus,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { COCKPIT_RULES } from '@/config/reportConfig';
import { formatAgeVi, formatPrice } from '@/lib/scoring';
import type { EvaluatedSymbolPlan } from '@/types/cockpit';
import { ScoreAndRrGauges } from './ScoreAndRrGauges';

interface SymbolCockpitPanelProps {
  plan: EvaluatedSymbolPlan;
  isSample: boolean;
}

export function SymbolCockpitPanel({ plan, isSample }: SymbolCockpitPanelProps) {
  const {
    snapshot,
    status,
    gates,
    blockingReasons,
    dataAgeSec,
    isStale,
    driftFromEntry,
    driftInAtr,
  } = plan;

  const isGold = snapshot.symbol === 'XAUUSD';
  const isWait = status === 'WAIT' || snapshot.direction === 'WAIT';
  const isActive = status === 'ACTIVE';
  const isBlocked = status === 'BLOCKED';

  // Panel border & surface treatment:
  // WAIT must NEVER look like a trade signal -> neutral slate border, dashed accent, no green/red highlight.
  const panelFrameClass = isWait
    ? 'border-dashed border-slate-700/90 bg-terminal-panel/85'
    : isActive
      ? 'border-emerald-500/40 bg-terminal-panel shadow-[0_0_0_1px_rgba(16,185,129,0.12)]'
      : 'border-amber-500/35 bg-terminal-panel';

  const statusBadge = isActive ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold tracking-wide text-emerald-300">
      <ShieldCheck className="h-3.5 w-3.5" />
      ACTIVE
    </span>
  ) : isBlocked ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/45 bg-rose-500/15 px-2.5 py-1 text-xs font-bold tracking-wide text-rose-300">
      <ShieldAlert className="h-3.5 w-3.5" />
      BLOCKED
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600 bg-slate-800/90 px-2.5 py-1 text-xs font-bold tracking-wide text-slate-300">
      <Minus className="h-3.5 w-3.5" />
      WAIT
    </span>
  );

  // Direction badge — muted neutral when WAIT or BLOCKED
  const directionBadge =
    snapshot.direction === 'WAIT' ? (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-mono text-xs font-semibold text-slate-300">
        <Minus className="h-3.5 w-3.5 text-slate-400" />
        WAIT · Đứng ngoài
      </span>
    ) : snapshot.direction === 'BUY' ? (
      <span
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-xs font-bold ${
          isActive
            ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
            : 'border border-slate-600 bg-slate-800/70 text-slate-300 line-through decoration-rose-400/80'
        }`}
      >
        <ArrowUpRight className="h-3.5 w-3.5" />
        BUY
      </span>
    ) : (
      <span
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-xs font-bold ${
          isActive
            ? 'border border-rose-500/50 bg-rose-500/20 text-rose-300'
            : 'border border-slate-600 bg-slate-800/70 text-slate-300 line-through decoration-rose-400/80'
        }`}
      >
        <ArrowDownRight className="h-3.5 w-3.5" />
        SELL
      </span>
    );

  const { ema20, roc10, session, rsi14 } = snapshot.scoreComponents;

  const gateItems = [
    { key: 'score', label: `Điểm ≥ ${COCKPIT_RULES.SCORE_THRESHOLD}`, ok: gates.scorePass },
    { key: 'rr', label: `RR ≥ ${COCKPIT_RULES.MIN_RR.toFixed(1)}`, ok: gates.rrPass },
    { key: 'fomo', label: 'Không FOMO', ok: gates.noFomo },
    { key: 'news', label: 'Không tin HIGH', ok: gates.noNewsBlock },
    { key: 'fresh', label: 'Dữ liệu tươi', ok: gates.freshData },
  ];

  return (
    <article
      className={`flex flex-col gap-4 rounded-xl border p-4 sm:p-5 transition-colors ${panelFrameClass}`}
    >
      {/* Top Header: Symbol, Spot Price, Direction & Status */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-terminal-border pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isGold ? 'bg-gold-400' : 'bg-silver-300'
              }`}
            />
            <h2 className="font-mono text-lg font-bold tracking-tight text-slate-100">
              {snapshot.symbol}
            </h2>
            <span className="rounded bg-terminal-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-400">
              {snapshot.timeframe}
            </span>
            <span className="rounded border border-terminal-border-strong bg-terminal-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300/90">
              {isSample ? 'MẪU · DEMO' : snapshot.accountMode}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">{snapshot.displayName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {directionBadge}
          {statusBadge}
        </div>
      </div>

      {/* Price Strip & Data Freshness */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Giá hiện tại (Spot)
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-bold tracking-tight text-slate-50 tabular-nums">
              {formatPrice(snapshot.currentPrice, snapshot.digits)}
            </span>
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                snapshot.change24hPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {snapshot.change24hPct >= 0 ? '+' : ''}
              {snapshot.change24hPct.toFixed(2)}% (24h)
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 text-right">
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs tabular-nums ${
              isStale
                ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                : dataAgeSec > COCKPIT_RULES.STALE_THRESHOLD_SECONDS * 0.65
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  : 'border-terminal-border bg-terminal-elevated text-slate-300'
            }`}
          >
            <Clock3 className="h-3.5 w-3.5" />
            <span>Tuổi dữ liệu: {formatAgeVi(dataAgeSec)}</span>
          </div>
          <span className="text-[11px] text-slate-500">
            ATR(M15): <strong className="font-mono text-slate-300">{snapshot.atr.toFixed(snapshot.digits)}</strong> · {snapshot.dataSourceLabel}
          </span>
        </div>
      </div>

      {/* Non-signal explicit banner for WAIT */}
      {isWait && (
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3.5 py-2.5 text-xs text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div>
            <span className="font-semibold text-slate-200">
              Trạng thái WAIT — KHÔNG phải tín hiệu giao dịch.
            </span>{' '}
            Hệ thống đứng ngoài quan sát cho đến khi xuất hiện hướng rõ ràng và vượt đủ toàn bộ cổng kiểm soát rủi ro.
          </div>
        </div>
      )}

      {/* Score & RR Gauges */}
      <ScoreAndRrGauges plan={plan} />

      {/* Trade Plan Levels (Entry / SL / TP1 / TP2) */}
      <div
        className={`rounded-lg border p-3 ${
          isWait
            ? 'border-dashed border-slate-700/80 bg-terminal-bg/50'
            : 'border-terminal-border bg-terminal-bg/80'
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {isWait
              ? 'Mức giá tham chiếu (Chưa kích hoạt — Không vào lệnh)'
              : isBlocked
                ? 'Kế hoạch giá (Đang bị chặn bởi cổng rủi ro)'
                : 'Kế hoạch vào lệnh M15 (ACTIVE)'}
          </span>
          {!isWait && snapshot.entry !== null && (
            <span
              className={`font-mono text-[11px] tabular-nums ${
                plan.isFomo ? 'font-semibold text-amber-300' : 'text-slate-400'
              }`}
            >
              Độ lệch Entry: {driftFromEntry >= 0 ? '+' : ''}
              {driftFromEntry.toFixed(snapshot.digits)} ({driftInAtr >= 0 ? '+' : ''}
              {driftInAtr.toFixed(2)}×ATR)
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-md border border-terminal-border bg-terminal-elevated/60 px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Entry</div>
            <div
              className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                isWait ? 'text-slate-500' : 'text-slate-100'
              }`}
            >
              {isWait ? '—' : formatPrice(snapshot.entry, snapshot.digits)}
            </div>
          </div>

          <div className="rounded-md border border-terminal-border bg-terminal-elevated/60 px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Cắt lỗ (SL)
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                isWait ? 'text-slate-500' : 'text-rose-300'
              }`}
            >
              {isWait ? '—' : formatPrice(snapshot.sl, snapshot.digits)}
            </div>
          </div>

          <div className="rounded-md border border-terminal-border bg-terminal-elevated/60 px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Chốt lời TP1
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                isWait ? 'text-slate-500' : 'text-emerald-300'
              }`}
            >
              {isWait ? '—' : formatPrice(snapshot.tp1, snapshot.digits)}
            </div>
          </div>

          <div className="rounded-md border border-terminal-border bg-terminal-elevated/60 px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Chốt lời TP2
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                isWait ? 'text-slate-500' : 'text-emerald-300/90'
              }`}
            >
              {isWait ? '—' : formatPrice(snapshot.tp2, snapshot.digits)}
            </div>
          </div>
        </div>
      </div>

      {/* Component Score Breakdown (EMA20, ROC10, Session + RSI14 0-weight) */}
      <div className="rounded-lg border border-terminal-border bg-terminal-elevated/40 p-3">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Phân rã thành phần điểm (Chuẩn hóa từ 45 → 100)
          </span>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            Tổng thô: {plan.rawScore}/45
          </span>
        </div>

        <div className="space-y-2.5">
          {/* EMA20 */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">
                Xu hướng EMA20{' '}
                <span className="font-mono text-[11px] text-slate-400">
                  ({ema20.emaValue.toFixed(snapshot.digits)})
                </span>
              </span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums">
                {ema20.points}/{ema20.maxPoints}đ
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${isWait ? 'bg-slate-500' : 'bg-sky-400/90'}`}
                style={{ width: `${(ema20.points / ema20.maxPoints) * 100}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">{ema20.detail}</p>
          </div>

          {/* ROC10 */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">
                Động lượng ROC(10){' '}
                <span className="font-mono text-[11px] text-slate-400">
                  ({roc10.rocPct >= 0 ? '+' : ''}
                  {roc10.rocPct.toFixed(2)}%)
                </span>
              </span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums">
                {roc10.points}/{roc10.maxPoints}đ
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${isWait ? 'bg-slate-500' : 'bg-indigo-400/90'}`}
                style={{ width: `${(roc10.points / roc10.maxPoints) * 100}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">{roc10.detail}</p>
          </div>

          {/* Session */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">
                Phiên giao dịch{' '}
                <span className="text-[11px] text-slate-400">({session.sessionName})</span>
              </span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums">
                {session.points}/{session.maxPoints}đ
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${isWait ? 'bg-slate-500' : 'bg-gold-400/90'}`}
                style={{ width: `${(session.points / session.maxPoints) * 100}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">{session.detail}</p>
          </div>

          {/* RSI14 — explicitly 0 score weight */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-terminal-border bg-terminal-bg/75 px-2.5 py-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-300">RSI(14)</span>
                <span className="font-mono text-xs font-semibold text-slate-100 tabular-nums">
                  {rsi14.value.toFixed(1)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">{rsi14.note}</p>
            </div>
            <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-400">
              0 điểm · Trọng số 0
            </span>
          </div>
        </div>
      </div>

      {/* 5 Risk Gate Micro-Checks */}
      <div>
        <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Cổng kiểm soát kích hoạt (Phải đạt 5/5)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {gateItems.map((g) => (
            <span
              key={g.key}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                g.ok
                  ? isWait
                    ? 'border-slate-700 bg-slate-800/60 text-slate-300'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {g.ok ? (
                <CheckCircle2 className="h-3 w-3 shrink-0" />
              ) : (
                <XCircle className="h-3 w-3 shrink-0" />
              )}
              {g.label}
            </span>
          ))}
        </div>
      </div>

      {/* Blocking Reasons List when WAIT or BLOCKED */}
      {blockingReasons.length > 0 ? (
        <div
          className={`rounded-lg border p-3 ${
            isBlocked
              ? 'border-rose-500/40 bg-rose-950/25'
              : 'border-slate-700/80 bg-slate-900/60'
          }`}
        >
          <div
            className={`mb-2 flex items-center gap-1.5 text-xs font-semibold ${
              isBlocked ? 'text-rose-300' : 'text-slate-300'
            }`}
          >
            {isBlocked ? (
              <AlertOctagon className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-slate-400" />
            )}
            <span>
              {isBlocked
                ? `Lý do bị chặn (${blockingReasons.length})`
                : `Lý do chưa kích hoạt (${blockingReasons.length})`}
            </span>
          </div>
          <ul className="space-y-1.5">
            {blockingReasons.map((reason) => (
              <li key={reason.code} className="text-xs leading-relaxed text-slate-300">
                <span
                  className={`mr-1.5 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    isBlocked
                      ? 'bg-rose-500/20 text-rose-200'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {reason.shortLabel}
                </span>
                <span className="text-slate-400">{reason.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Đạt đủ 5/5 điều kiện cổng rủi ro (Điểm ≥ 65, RR trực tiếp ≥ 1,6, không FOMO, không tin mạnh, dữ liệu tươi).
          </span>
        </div>
      )}
    </article>
  );
}

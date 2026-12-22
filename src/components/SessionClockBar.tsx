'use client';

import { Clock, Globe2, Timer } from 'lucide-react';
import { formatDurationShort, type SessionClockSnapshot } from '@/lib/sessions';

interface SessionClockBarProps {
  clock: SessionClockSnapshot | null;
}

export function SessionClockBar({ clock }: SessionClockBarProps) {
  if (!clock) {
    return (
      <section
        aria-label="Đồng hồ phiên giao dịch Việt Nam"
        className="rounded-xl border border-terminal-border bg-terminal-panel/90 px-4 py-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 animate-pulse">
          <div className="h-10 w-64 rounded-lg bg-terminal-elevated" />
          <div className="h-10 w-56 rounded-lg bg-terminal-elevated" />
          <div className="h-10 w-72 rounded-lg bg-terminal-elevated" />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Đồng hồ phiên giao dịch Việt Nam và đếm ngược nến M15"
      className="rounded-xl border border-terminal-border bg-terminal-panel/95 p-4 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        {/* Vietnam Time & Active Session */}
        <div className="flex flex-wrap items-center gap-4 lg:col-span-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-terminal-border-strong bg-terminal-elevated text-gold-400">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold tracking-tight text-slate-100 tabular-nums">
                  {clock.vnTimeStr}
                </span>
                <span className="rounded bg-terminal-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-400">
                  VN · GMT+7
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {clock.vnDateStr} ·{' '}
                <span className="font-mono text-slate-500 tabular-nums">
                  UTC {clock.utcTimeStr}
                </span>
              </p>
            </div>
          </div>

          <div className="h-8 w-px bg-terminal-border hidden sm:block" />

          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Phiên hiện tại
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  clock.isMarketClosed
                    ? 'bg-slate-500'
                    : clock.activeSessionLabel === 'Nghỉ phiên'
                      ? 'bg-amber-400'
                      : 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.65)]'
                }`}
              />
              <span className="text-sm font-semibold text-slate-100">
                {clock.activeSessionLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">{clock.liquidityLabel}</p>
          </div>
        </div>

        {/* M15 Candle Countdown (UTC 15-min boundaries) */}
        <div className="rounded-lg border border-terminal-border bg-terminal-elevated/70 px-3.5 py-2.5 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <Timer className="h-3.5 w-3.5 text-gold-400" />
              Đóng nến M15 (UTC)
            </span>
            <span className="font-mono text-base font-bold text-gold-400 tabular-nums">
              {clock.m15Formatted}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500/80 to-gold-400 transition-all duration-500"
              style={{ width: `${clock.m15ProgressPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Mốc kế tiếp:</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {clock.nextM15BoundaryVn} VN ({clock.nextM15BoundaryUtc} UTC)
            </span>
          </div>
        </div>

        {/* 4 Global Sessions */}
        <div className="lg:col-span-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <Globe2 className="h-3.5 w-3.5" />
            Lịch phiên quốc tế (quy đổi giờ VN)
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {clock.sessions.map((s) => (
              <div
                key={s.id}
                className={`rounded-md border px-2 py-1.5 transition-colors ${
                  s.isOpen
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-terminal-border bg-terminal-bg/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-semibold ${
                      s.isOpen ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {s.label}
                  </span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      s.isOpen ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                  />
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                  {s.hoursVn}
                </div>
                <div className="text-[10px] text-slate-500">
                  {s.nextActionLabel} {formatDurationShort(s.minsToNext)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

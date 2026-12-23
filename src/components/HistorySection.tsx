'use client';

import { useMemo } from 'react';
import {
  AlertCircle,
  Bot,
  Filter,
  Hand,
  HelpCircle,
  RotateCcw,
  Search,
  Server,
} from 'lucide-react';
import {
  computeEquityCurve,
  computeKpiSummary,
  formatSignedR,
  normalizeAccountMode,
  normalizeCloseType,
} from '@/lib/kpi';
import { formatPrice, parseStrictDirection } from '@/lib/scoring';
import { formatVnTimestamp } from '@/lib/sessions';
import type {
  AccountMode,
  AccountModeFilterValue,
  CloseFilterValue,
  HistoryFilterState,
  HistoryPlanRecord,
} from '@/types/cockpit';
import { KpiHeaderAndCurve } from './KpiHeaderAndCurve';

export const DEFAULT_HISTORY_FILTERS: HistoryFilterState = {
  symbol: 'ALL',
  direction: 'ALL',
  outcome: 'ALL',
  closeType: 'ALL',
  accountMode: 'ALL',
  excludeManual: false,
  searchQuery: '',
  pageSize: 20,
};

interface HistorySectionProps {
  records: HistoryPlanRecord[];
  isSample: boolean;
  filters: HistoryFilterState;
  onFiltersChange: (next: HistoryFilterState) => void;
  onResetFilters: () => void;
}

function CloseTypeBadge({
  rawCloseType,
  closeLabel,
}: {
  rawCloseType: unknown;
  closeLabel: string;
}) {
  const closeType = normalizeCloseType(rawCloseType);

  if (closeType === 'BOT_CLOSED') {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
          <Bot className="h-3 w-3" />
          Bot đóng
        </span>
        <span className="text-[10px] text-slate-400">{closeLabel}</span>
      </div>
    );
  }

  if (closeType === 'BROKER_TP') {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
          <Server className="h-3 w-3" />
          Broker TP
        </span>
        <span className="text-[10px] text-slate-400">{closeLabel}</span>
      </div>
    );
  }

  if (closeType === 'BROKER_SL') {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
          <Server className="h-3 w-3" />
          Broker SL
        </span>
        <span className="text-[10px] text-slate-400">{closeLabel}</span>
      </div>
    );
  }

  if (closeType === 'MANUAL_EXTERNAL') {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span
          title="Lệnh đóng thủ công / ngoài hệ thống — không tính là hiệu suất bot"
          className="inline-flex items-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300"
        >
          <Hand className="h-3 w-3" />
          Thủ công / Ngoài bot
        </span>
        <span className="text-[10px] text-amber-200/75">
          {closeLabel} · Không tính hiệu suất bot
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-0.5">
      <span
        title="Loại đóng lệnh không xác định — bị loại khỏi KPI và đếm riêng"
        className="inline-flex items-center gap-1 rounded border border-violet-500/45 bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-300"
      >
        <HelpCircle className="h-3 w-3" />
        Không xác định (UNKNOWN)
      </span>
      <span className="text-[10px] text-violet-200/80">
        Giá trị gốc: {String(rawCloseType ?? 'thiếu')} · Loại khỏi KPI
      </span>
    </div>
  );
}

export function HistorySection({
  records,
  isSample,
  filters,
  onFiltersChange,
  onResetFilters,
}: HistorySectionProps) {
  const patchFilter = <K extends keyof HistoryFilterState>(
    key: K,
    value: HistoryFilterState[K]
  ) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const filtered = useMemo(() => {
    const q = filters.searchQuery.trim().toLowerCase();
    return records
      .filter((r) => {
        if (!r || typeof r !== 'object') return false;
        const normClose = normalizeCloseType(r.closeType);
        const normMode = normalizeAccountMode(r.accountMode);
        const normDir = parseStrictDirection(r.direction);
        const outcomeOk = typeof r.outcomeR === 'number' && Number.isFinite(r.outcomeR);

        if (filters.symbol !== 'ALL' && r.symbol !== filters.symbol) return false;
        if (filters.direction !== 'ALL' && normDir !== filters.direction) return false;
        if (filters.accountMode !== 'ALL' && normMode !== filters.accountMode) return false;
        if (filters.excludeManual && normClose === 'MANUAL_EXTERNAL') return false;
        if (filters.closeType !== 'ALL' && normClose !== filters.closeType) return false;
        if (filters.outcome === 'WIN' && (!outcomeOk || r.outcomeR <= 0.0001)) return false;
        if (filters.outcome === 'LOSS' && (!outcomeOk || r.outcomeR >= -0.0001)) return false;
        if (filters.outcome === 'BE' && (!outcomeOk || Math.abs(r.outcomeR) > 0.0001)) return false;
        if (q) {
          const hay = `${r.id ?? ''} ${r.symbol ?? ''} ${r.session ?? ''} ${r.closeLabel ?? ''} ${r.closeType ?? ''} ${r.accountMode ?? ''} ${r.note ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (Date.parse(b.timeUtc) || 0) - (Date.parse(a.timeUtc) || 0));
  }, [records, filters]);

  const kpi = useMemo(() => computeKpiSummary(filtered), [filtered]);
  const curve = useMemo(() => computeEquityCurve(filtered), [filtered]);

  const hasActiveFilter =
    filters.symbol !== 'ALL' ||
    filters.direction !== 'ALL' ||
    filters.outcome !== 'ALL' ||
    filters.closeType !== 'ALL' ||
    filters.accountMode !== 'ALL' ||
    filters.excludeManual ||
    filters.searchQuery.trim().length > 0;

  const visibleRows =
    filters.pageSize === 0 ? filtered : filtered.slice(0, filters.pageSize);

  return (
    <section
      aria-label="Lịch sử kế hoạch giao dịch và thống kê KPI"
      className="rounded-xl border border-terminal-border bg-terminal-panel/95 p-4 sm:p-5"
    >
      {/* Section Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-terminal-border pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold tracking-tight text-slate-100">
              Lịch sử kế hoạch giao dịch &amp; Thống kê hiệu suất
            </h2>
            <span className="rounded border border-terminal-border-strong bg-terminal-elevated px-2 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
              {filtered.length}/{records.length} bản ghi
            </span>
            {isSample && (
              <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                DỮ LIỆU MẪU (DEMO)
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            KPI chỉ tính từ bản ghi hợp lệ cùng một chế độ tài khoản (không trộn REAL/DEMO). Nhãn đóng lệnh UNKNOWN bị loại khỏi KPI và đếm riêng.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-terminal-border-strong bg-terminal-elevated px-3 py-1.5 text-xs text-slate-200 select-none hover:border-slate-500">
          <input
            type="checkbox"
            checked={filters.excludeManual}
            onChange={(e) => patchFilter('excludeManual', e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-600 bg-terminal-bg accent-amber-400"
          />
          <span>Loại lệnh thủ công khỏi KPI (chỉ tính Bot &amp; Broker TP/SL)</span>
        </label>
      </div>

      {/* Dynamic KPI Header & Cumulative Curve */}
      <KpiHeaderAndCurve
        kpi={kpi}
        curve={curve}
        isSample={isSample}
        excludeManual={filters.excludeManual}
        onSelectAccountMode={(mode: AccountMode) => patchFilter('accountMode', mode)}
      />

      {/* Filter Toolbar */}
      <div className="mt-5 rounded-lg border border-terminal-border bg-terminal-elevated/50 p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Filter className="h-3.5 w-3.5" />
            <span>Lọc:</span>
          </div>

          <select
            aria-label="Lọc theo chế độ tài khoản"
            value={filters.accountMode}
            onChange={(e) =>
              patchFilter('accountMode', e.target.value as AccountModeFilterValue)
            }
            className="rounded-md border border-terminal-border-strong bg-terminal-bg px-2.5 py-1.5 text-xs text-slate-200 focus:border-gold-400 focus:outline-none"
          >
            <option value="ALL">Mọi chế độ (chặn trộn KPI)</option>
            <option value="REAL">REAL (Tiền thật)</option>
            <option value="DEMO">DEMO (Mô phỏng)</option>
            <option value="PAPER">PAPER (Giấy)</option>
            <option value="UNKNOWN">Không xác định (UNKNOWN)</option>
          </select>

          <select
            aria-label="Lọc theo mã"
            value={filters.symbol}
            onChange={(e) =>
              patchFilter('symbol', e.target.value as HistoryFilterState['symbol'])
            }
            className="rounded-md border border-terminal-border-strong bg-terminal-bg px-2.5 py-1.5 text-xs text-slate-200 focus:border-gold-400 focus:outline-none"
          >
            <option value="ALL">Tất cả mã (XAU &amp; XAG)</option>
            <option value="XAUUSD">XAUUSD (Vàng)</option>
            <option value="XAGUSD">XAGUSD (Bạc)</option>
          </select>

          <select
            aria-label="Lọc theo hướng"
            value={filters.direction}
            onChange={(e) =>
              patchFilter('direction', e.target.value as HistoryFilterState['direction'])
            }
            className="rounded-md border border-terminal-border-strong bg-terminal-bg px-2.5 py-1.5 text-xs text-slate-200 focus:border-gold-400 focus:outline-none"
          >
            <option value="ALL">Mọi hướng</option>
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>

          <select
            aria-label="Lọc theo kết quả"
            value={filters.outcome}
            onChange={(e) =>
              patchFilter('outcome', e.target.value as HistoryFilterState['outcome'])
            }
            className="rounded-md border border-terminal-border-strong bg-terminal-bg px-2.5 py-1.5 text-xs text-slate-200 focus:border-gold-400 focus:outline-none"
          >
            <option value="ALL">Mọi kết quả</option>
            <option value="WIN">Thắng (&gt; 0R)</option>
            <option value="LOSS">Thua (&lt; 0R)</option>
            <option value="BE">Hòa vốn (0R)</option>
          </select>

          <select
            aria-label="Lọc theo loại đóng lệnh"
            value={filters.closeType}
            onChange={(e) => patchFilter('closeType', e.target.value as CloseFilterValue)}
            className="rounded-md border border-terminal-border-strong bg-terminal-bg px-2.5 py-1.5 text-xs text-slate-200 focus:border-gold-400 focus:outline-none"
          >
            <option value="ALL">Mọi nguồn đóng lệnh</option>
            <option value="BOT_CLOSED">Bot đóng</option>
            <option value="BROKER_TP">Broker TP</option>
            <option value="BROKER_SL">Broker SL</option>
            <option value="MANUAL_EXTERNAL">Thủ công / Ngoài hệ thống</option>
            <option value="UNKNOWN">Không xác định (UNKNOWN · loại KPI)</option>
          </select>

          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => patchFilter('searchQuery', e.target.value)}
              placeholder="Tìm mã lệnh, phiên, lý do đóng..."
              className="w-full rounded-md border border-terminal-border-strong bg-terminal-bg py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
            />
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {/* History Table or Empty State */}
      {filtered.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-terminal-border-strong bg-terminal-bg/60 px-6 py-12 text-center">
          <AlertCircle className="h-8 w-8 text-slate-500" />
          <p className="mt-2.5 text-sm font-semibold text-slate-200">
            {records.length === 0
              ? 'Chưa có bản ghi lịch sử nào từ nguồn dữ liệu.'
              : 'Không tìm thấy kế hoạch giao dịch nào khớp bộ lọc hiện tại.'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {records.length === 0
              ? 'Kiểm tra lại tệp JSON nguồn hoặc chờ hệ thống ghi nhận lệnh đầu tiên.'
              : 'Thử nới lỏng điều kiện lọc chế độ, mã, hướng lệnh hoặc nguồn đóng lệnh.'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-terminal-border-strong bg-terminal-elevated px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Xóa toàn bộ bộ lọc
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto rounded-lg border border-terminal-border">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-terminal-border bg-terminal-elevated/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2.5">Thời gian (VN)</th>
                  <th className="px-3 py-2.5">Mã / Chế độ</th>
                  <th className="px-3 py-2.5">Hướng</th>
                  <th className="px-3 py-2.5 text-right">Điểm</th>
                  <th className="px-3 py-2.5 text-right">Entry</th>
                  <th className="px-3 py-2.5 text-right">SL</th>
                  <th className="px-3 py-2.5 text-right">TP</th>
                  <th className="px-3 py-2.5 text-right">RR</th>
                  <th className="px-3 py-2.5 text-right">Kết quả (R)</th>
                  <th className="px-3 py-2.5">Nhãn đóng lệnh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-terminal-border/80 bg-terminal-bg/40">
                {visibleRows.map((row, idx) => {
                  const digits = row.symbol === 'XAUUSD' ? 2 : 3;
                  const normClose = normalizeCloseType(row.closeType);
                  const normMode = normalizeAccountMode(row.accountMode);
                  const normDir = parseStrictDirection(row.direction);
                  const isManual = normClose === 'MANUAL_EXTERNAL';
                  const isUnknownClose = normClose === 'UNKNOWN';
                  const outcomeOk =
                    typeof row.outcomeR === 'number' && Number.isFinite(row.outcomeR);
                  const scoreOk =
                    typeof row.score === 'number' && Number.isFinite(row.score);
                  const planRrOk =
                    typeof row.planRR === 'number' && Number.isFinite(row.planRR);

                  return (
                    <tr
                      key={row.id || `row-${idx}`}
                      className={`transition-colors hover:bg-terminal-elevated/60 ${
                        isUnknownClose
                          ? 'bg-violet-950/15'
                          : isManual
                            ? 'bg-amber-950/10'
                            : ''
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="font-mono text-slate-200 tabular-nums">
                          {formatVnTimestamp(row.timeUtc)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {row.id || '—'} · {row.session || '—'}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              row.symbol === 'XAUUSD' ? 'bg-gold-400' : 'bg-silver-300'
                            }`}
                          />
                          <span className="font-mono font-semibold text-slate-100">
                            {row.symbol || '—'}
                          </span>
                        </div>
                        <span
                          className={`mt-0.5 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            normMode === 'REAL'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : normMode === 'UNKNOWN'
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-terminal-elevated text-amber-300/90'
                          }`}
                        >
                          {normMode}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5">
                        {normDir === 'BUY' ? (
                          <span className="inline-block rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                            BUY
                          </span>
                        ) : normDir === 'SELL' ? (
                          <span className="inline-block rounded border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-300">
                            SELL
                          </span>
                        ) : (
                          <span className="inline-block rounded border border-slate-600 bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
                            {normDir === 'WAIT' ? 'WAIT' : 'UNKNOWN'}
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            !scoreOk
                              ? 'text-rose-300'
                              : row.score >= 80
                                ? 'text-emerald-300'
                                : row.score >= 65
                                  ? 'text-slate-100'
                                  : 'text-amber-300'
                          }`}
                        >
                          {scoreOk ? row.score : '—'}
                        </span>
                        <span className="text-slate-500">/100</span>
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                        {formatPrice(row.entry, digits)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-rose-300/90 tabular-nums">
                        {formatPrice(row.sl, digits)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-emerald-300/90 tabular-nums">
                        {formatPrice(row.tp, digits)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {planRrOk ? `${row.planRR.toFixed(2)}R` : '—'}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-sm font-bold tabular-nums">
                        <span
                          className={
                            !outcomeOk
                              ? 'text-rose-300'
                              : row.outcomeR > 0.0001
                                ? 'text-emerald-400'
                                : row.outcomeR < -0.0001
                                  ? 'text-rose-400'
                                  : 'text-slate-400'
                          }
                        >
                          {outcomeOk ? formatSignedR(row.outcomeR) : 'Lỗi'}
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <CloseTypeBadge
                          rawCloseType={row.closeType}
                          closeLabel={row.closeLabel || '—'}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Đang hiển thị{' '}
              <strong className="font-mono text-slate-200">{visibleRows.length}</strong> /{' '}
              <strong className="font-mono text-slate-200">{filtered.length}</strong> kế hoạch lịch sử
            </span>
            <div className="flex items-center gap-1.5">
              <span>Hiển thị:</span>
              {[20, 50, 0].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => patchFilter('pageSize', size)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                    filters.pageSize === size
                      ? 'border-gold-400/60 bg-gold-500/15 font-semibold text-gold-400'
                      : 'border-terminal-border bg-terminal-elevated text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {size === 0 ? `Tất cả (${filtered.length})` : size}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

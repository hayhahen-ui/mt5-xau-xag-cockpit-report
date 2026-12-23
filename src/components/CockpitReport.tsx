'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {
  COCKPIT_RULES,
  DEFAULT_SAMPLE_URL,
  REPORT_API_URL,
} from '@/config/reportConfig';
import {
  evaluateResponseFreshness,
  fetchCockpitReport,
  type AppliedReportWatermark,
} from '@/lib/dataLoader';
import {
  applyDemoScenario,
  DEMO_SCENARIOS,
  type DemoScenarioId,
} from '@/lib/sampleScenarios';
import { evaluateSymbolPlan } from '@/lib/scoring';
import { getSessionClockSnapshot, type SessionClockSnapshot } from '@/lib/sessions';
import type { CockpitReportPayload, HistoryFilterState } from '@/types/cockpit';
import { DEFAULT_HISTORY_FILTERS, HistorySection } from './HistorySection';
import { HonestyBanner } from './HonestyBanner';
import { SessionClockBar } from './SessionClockBar';
import { SymbolCockpitPanel } from './SymbolCockpitPanel';

export interface CockpitReportProps {
  /** Tùy chọn ghi đè URL API khi nhúng component vào website có sẵn */
  apiUrl?: string;
}

const EMPTY_WATERMARK: AppliedReportWatermark = {
  seq: 0,
  generatedAtMs: null,
  symbolUpdatedAtMs: {
    XAUUSD: null,
    XAGUSD: null,
  },
};

export function CockpitReport({ apiUrl }: CockpitReportProps) {
  const effectiveApiUrl = (apiUrl ?? REPORT_API_URL).trim();

  const [payload, setPayload] = useState<CockpitReportPayload | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [staleIgnoredCount, setStaleIgnoredCount] = useState<number>(0);

  const [resolvedUrl, setResolvedUrl] = useState<string>(
    effectiveApiUrl || DEFAULT_SAMPLE_URL
  );
  const [loadedAtMs, setLoadedAtMs] = useState<number>(Date.now());
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [clock, setClock] = useState<SessionClockSnapshot | null>(null);
  const [demoScenario, setDemoScenario] = useState<DemoScenarioId>('default');
  const [simulateEmptyHistory, setSimulateEmptyHistory] = useState<boolean>(false);

  // Lifted filter state — strictly preserved across manual/auto refreshes & retries
  const [filters, setFilters] = useState<HistoryFilterState>(DEFAULT_HISTORY_FILTERS);

  // Race-guard refs: sequence + timestamp watermark + abort controller + source tracking
  const latestRequestSeqRef = useRef<number>(0);
  const watermarkRef = useRef<AppliedReportWatermark>(EMPTY_WATERMARK);
  const activeAbortRef = useRef<AbortController | null>(null);
  const activeSourceUrlRef = useRef<string>(effectiveApiUrl || DEFAULT_SAMPLE_URL);
  const hasPayloadRef = useRef<boolean>(false);

  const loadData = useCallback(
    async (customUrl?: string, options?: { resetSource?: boolean }) => {
      const targetUrl = (customUrl ?? effectiveApiUrl).trim() || DEFAULT_SAMPLE_URL;
      const isSwitchingSource =
        Boolean(options?.resetSource) || targetUrl !== activeSourceUrlRef.current;

      if (isSwitchingSource) {
        activeSourceUrlRef.current = targetUrl;
        watermarkRef.current = EMPTY_WATERMARK;
        setStaleIgnoredCount(0);
      }

      // Abort any superseded in-flight request; race guard below also checks seq + timestamps
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortRef.current = controller;

      const requestSeq = ++latestRequestSeqRef.current;

      if (!hasPayloadRef.current) {
        setIsInitialLoading(true);
        setErrorMessage(null);
      } else {
        setIsRefreshing(true);
        setRefreshError(null);
      }

      try {
        const result = await fetchCockpitReport(customUrl ?? effectiveApiUrl, controller.signal);

        // Ignore response if source changed while this request was in flight
        if (result.resolvedUrl !== activeSourceUrlRef.current) {
          return;
        }

        // Race guard: reject out-of-order OR older-timestamp response so it can never overwrite newer BLOCKED state
        const guard = evaluateResponseFreshness(
          requestSeq,
          result.payload,
          watermarkRef.current
        );

        if (!guard.apply) {
          setStaleIgnoredCount((prev) => prev + 1);
          return;
        }

        watermarkRef.current = guard.nextWatermark;
        hasPayloadRef.current = true;
        const ts = Date.now();
        setPayload(result.payload);
        setResolvedUrl(result.resolvedUrl);
        setLoadedAtMs(ts);
        setNowMs(ts);
        setErrorMessage(null);
        setRefreshError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Ignore errors from stale requests superseded by a newer one
        if (requestSeq < latestRequestSeqRef.current) {
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Đã xảy ra lỗi không xác định khi tải dữ liệu.';
        if (!hasPayloadRef.current) {
          setErrorMessage(msg);
        } else {
          setRefreshError(msg);
        }
      } finally {
        if (requestSeq === latestRequestSeqRef.current) {
          setIsInitialLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [effectiveApiUrl]
  );

  useEffect(() => {
    void loadData();
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, [loadData]);

  // Live 1-second clock for Vietnam time, M15 UTC countdown, and data age ticking
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setNowMs(now.getTime());
      setClock(getSessionClockSnapshot(now));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Periodic background refresh when connected to a real live API URL
  useEffect(() => {
    if (!effectiveApiUrl) return;
    const id = window.setInterval(() => {
      void loadData(effectiveApiUrl);
    }, COCKPIT_RULES.AUTO_REFRESH_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [effectiveApiUrl, loadData]);

  const activePayload = useMemo(() => {
    if (!payload) return null;
    if (!payload.isSample) return payload;
    const withScenario = applyDemoScenario(payload, demoScenario);
    if (simulateEmptyHistory) {
      return { ...withScenario, history: [] };
    }
    return withScenario;
  }, [payload, demoScenario, simulateEmptyHistory]);

  const xauPlan = useMemo(() => {
    if (!activePayload) return null;
    return evaluateSymbolPlan(
      activePayload.symbols?.XAUUSD,
      nowMs,
      loadedAtMs,
      activePayload.isSample,
      activePayload.staleThresholdSec,
      'XAUUSD'
    );
  }, [activePayload, nowMs, loadedAtMs]);

  const xagPlan = useMemo(() => {
    if (!activePayload) return null;
    return evaluateSymbolPlan(
      activePayload.symbols?.XAGUSD,
      nowMs,
      loadedAtMs,
      activePayload.isSample,
      activePayload.staleThresholdSec,
      'XAGUSD'
    );
  }, [activePayload, nowMs, loadedAtMs]);

  const isSample = activePayload ? activePayload.isSample : !effectiveApiUrl;

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_HISTORY_FILTERS);
  }, []);

  return (
    <div className="min-h-screen bg-terminal-bg text-slate-100">
      {/* Sticky Top Terminal Navbar */}
      <header className="sticky top-0 z-30 border-b border-terminal-border bg-terminal-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold-500/35 bg-gradient-to-br from-gold-500/20 to-terminal-elevated text-gold-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-slate-50 sm:text-base">
                  MT5 XAU/XAG Cockpit Report
                </h1>
                <span className="rounded border border-terminal-border-strong bg-terminal-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                  M15
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Báo cáo tín hiệu Vàng &amp; Bạc · Điểm /100 · RR ≥ 1,6 · Độ tươi &lt; 60s
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {staleIgnoredCount > 0 && (
              <span
                title="Đã chặn phản hồi API cũ để bảo vệ trạng thái mới nhất"
                className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 font-mono text-[11px] text-sky-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Chặn phản hồi cũ: {staleIgnoredCount}
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                isSample
                  ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                  : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {isSample ? (
                <FlaskConical className="h-3.5 w-3.5" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              {isSample ? 'DỮ LIỆU MẪU · DEMO' : 'API TRỰC TIẾP'}
            </span>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isInitialLoading || isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-terminal-border-strong bg-terminal-elevated px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isInitialLoading || isRefreshing ? 'animate-spin' : ''}`}
              />
              {isRefreshing ? 'Đang cập nhật...' : 'Làm mới'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Session Clock & M15 Countdown */}
        <SessionClockBar clock={clock} />

        {/* Sample Data Notice + Scenario Switcher (only shown for bundled sample data) */}
        {activePayload?.isSample && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.06] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-100">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-semibold text-amber-300">
                    Đang hiển thị DỮ LIỆU MẪU tích hợp (DEMO)
                  </span>{' '}
                  từ{' '}
                  <code className="rounded bg-terminal-bg px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                    {resolvedUrl}
                  </code>
                  . Để kết nối dữ liệu thật, đặt URL JSON tại{' '}
                  <code className="rounded bg-terminal-bg px-1.5 py-0.5 font-mono text-[11px] text-slate-200">
                    src/config/reportConfig.ts
                  </code>
                  .
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {DEMO_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    title={sc.description}
                    onClick={() => {
                      setDemoScenario(sc.id);
                      setSimulateEmptyHistory(false);
                      setLoadedAtMs(Date.now());
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      demoScenario === sc.id && !simulateEmptyHistory
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-terminal-border-strong bg-terminal-bg/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSimulateEmptyHistory((prev) => !prev)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    simulateEmptyHistory
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                      : 'border-terminal-border-strong bg-terminal-bg/80 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {simulateEmptyHistory ? 'Khôi phục lịch sử' : 'Thử trạng thái Trống'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRefreshError(
                      'Mô phỏng lỗi kết nối API khi làm mới: Máy chủ trả về HTTP 503 (Service Unavailable). Dữ liệu cũ và bộ lọc vẫn được giữ nguyên.'
                    )
                  }
                  className="rounded-md border border-terminal-border-strong bg-terminal-bg/80 px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
                >
                  Thử trạng thái Lỗi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Non-destructive Refresh Error Banner (preserves mounted panels & user filters) */}
        {refreshError && activePayload && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/45 bg-rose-950/25 px-4 py-3 text-xs text-rose-200"
          >
            <div className="flex items-start gap-2.5">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <div>
                <span className="font-semibold">Lỗi làm mới dữ liệu:</span> {refreshError}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadData()}
                className="inline-flex items-center gap-1 rounded-md border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-100 hover:bg-rose-500/30"
              >
                <RefreshCw className="h-3 w-3" />
                Thử lại
              </button>
              <button
                type="button"
                onClick={() => setRefreshError(null)}
                className="rounded-md border border-terminal-border-strong bg-terminal-elevated px-2.5 py-1 text-slate-300 hover:bg-slate-800"
              >
                Ẩn thông báo
              </button>
            </div>
          </div>
        )}

        {/* INITIAL LOADING STATE (Vietnamese) */}
        {isInitialLoading && !activePayload && (
          <section aria-label="Đang tải dữ liệu báo cáo" className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-terminal-border bg-terminal-panel px-4 py-3 text-sm text-slate-300">
              <RefreshCw className="h-4 w-4 animate-spin text-gold-400" />
              <span>Đang tải dữ liệu báo cáo MT5 XAU/XAG...</span>
            </div>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="h-96 animate-pulse rounded-xl border border-terminal-border bg-terminal-panel/70" />
              <div className="h-96 animate-pulse rounded-xl border border-terminal-border bg-terminal-panel/70" />
            </div>
          </section>
        )}

        {/* INITIAL ERROR STATE (only when no payload has been loaded yet) */}
        {!isInitialLoading && errorMessage && !activePayload && (
          <section
            role="alert"
            className="rounded-xl border border-rose-500/45 bg-rose-950/25 p-6"
          >
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-300">
                  <WifiOff className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-rose-200">
                    Không thể tải dữ liệu báo cáo từ nguồn API
                  </h2>
                  <p className="mt-1 text-xs text-rose-200/80">{errorMessage}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Nguồn cấu hình: {resolvedUrl}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Thử tải lại
                </button>
                <button
                  type="button"
                  onClick={() => void loadData(DEFAULT_SAMPLE_URL, { resetSource: true })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-terminal-border-strong bg-terminal-elevated px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-amber-400" />
                  Dùng dữ liệu mẫu cục bộ
                </button>
              </div>
            </div>
          </section>
        )}

        {/* READY STATE: Always stays mounted during refreshes so user filters persist */}
        {activePayload && xauPlan && xagPlan && (
          <>
            <section aria-label="Bảng tín hiệu M15 XAUUSD và XAGUSD">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                    Bảng tín hiệu trực tiếp M15 (XAUUSD &amp; XAGUSD)
                  </h2>
                </div>
                <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  Fail-closed: chỉ ACTIVE khi đủ BUY/SELL, Điểm ≥ 65, RR ≥ 1,6, FOMO=false, Tin HIGH=false, ATR &gt; 0, tuổi dữ liệu &lt; 60s.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <SymbolCockpitPanel plan={xauPlan} isSample={activePayload.isSample} />
                <SymbolCockpitPanel plan={xagPlan} isSample={activePayload.isSample} />
              </div>
            </section>

            <HistorySection
              records={activePayload.history}
              isSample={activePayload.isSample}
              filters={filters}
              onFiltersChange={setFilters}
              onResetFilters={handleResetFilters}
            />

            <HonestyBanner
              isSample={activePayload.isSample}
              accountMode={activePayload.accountMode}
            />
          </>
        )}
      </main>
    </div>
  );
}

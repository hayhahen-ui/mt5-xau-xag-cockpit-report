'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  FlaskConical,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import {
  COCKPIT_RULES,
  DEFAULT_SAMPLE_URL,
  REPORT_API_URL,
} from '@/config/reportConfig';
import { fetchCockpitReport } from '@/lib/dataLoader';
import {
  applyDemoScenario,
  DEMO_SCENARIOS,
  type DemoScenarioId,
} from '@/lib/sampleScenarios';
import { evaluateSymbolPlan } from '@/lib/scoring';
import { getSessionClockSnapshot, type SessionClockSnapshot } from '@/lib/sessions';
import type { CockpitReportPayload } from '@/types/cockpit';
import { HistorySection } from './HistorySection';
import { HonestyBanner } from './HonestyBanner';
import { SessionClockBar } from './SessionClockBar';
import { SymbolCockpitPanel } from './SymbolCockpitPanel';

export interface CockpitReportProps {
  /** Tùy chọn ghi đè URL API khi nhúng component vào website có sẵn */
  apiUrl?: string;
}

type LoadStatus = 'loading' | 'ready' | 'error';

export function CockpitReport({ apiUrl }: CockpitReportProps) {
  const effectiveApiUrl = (apiUrl ?? REPORT_API_URL).trim();

  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [payload, setPayload] = useState<CockpitReportPayload | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string>(
    effectiveApiUrl || DEFAULT_SAMPLE_URL
  );
  const [loadedAtMs, setLoadedAtMs] = useState<number>(Date.now());
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [clock, setClock] = useState<SessionClockSnapshot | null>(null);
  const [demoScenario, setDemoScenario] = useState<DemoScenarioId>('default');
  const [simulateEmptyHistory, setSimulateEmptyHistory] = useState<boolean>(false);

  const loadData = useCallback(
    async (customUrl?: string) => {
      setLoadStatus('loading');
      setErrorMessage(null);
      try {
        const result = await fetchCockpitReport(customUrl ?? effectiveApiUrl);
        const ts = Date.now();
        setPayload(result.payload);
        setResolvedUrl(result.resolvedUrl);
        setLoadedAtMs(ts);
        setNowMs(ts);
        setSimulateEmptyHistory(false);
        setLoadStatus('ready');
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Đã xảy ra lỗi không xác định khi tải dữ liệu.'
        );
        setLoadStatus('error');
      }
    },
    [effectiveApiUrl]
  );

  useEffect(() => {
    void loadData();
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
      activePayload.symbols.XAUUSD,
      nowMs,
      loadedAtMs,
      activePayload.isSample,
      activePayload.staleThresholdSec ?? COCKPIT_RULES.STALE_THRESHOLD_SECONDS
    );
  }, [activePayload, nowMs, loadedAtMs]);

  const xagPlan = useMemo(() => {
    if (!activePayload) return null;
    return evaluateSymbolPlan(
      activePayload.symbols.XAGUSD,
      nowMs,
      loadedAtMs,
      activePayload.isSample,
      activePayload.staleThresholdSec ?? COCKPIT_RULES.STALE_THRESHOLD_SECONDS
    );
  }, [activePayload, nowMs, loadedAtMs]);

  const isSample = activePayload ? activePayload.isSample : !effectiveApiUrl;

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
                Báo cáo tín hiệu Vàng &amp; Bạc · Điểm chuẩn hóa /100 · Cổng rủi ro RR ≥ 1,6
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              disabled={loadStatus === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-terminal-border-strong bg-terminal-elevated px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadStatus === 'loading' ? 'animate-spin' : ''}`}
              />
              Làm mới
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Session Clock & M15 Countdown */}
        <SessionClockBar clock={clock} />

        {/* Sample Data Notice + Scenario Switcher (only shown for bundled sample data) */}
        {loadStatus === 'ready' && activePayload?.isSample && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.06] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-100">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-semibold text-amber-300">
                    Đang hiển thị DỮ LIỆU MẪU tích hợp (DEMO)
                  </span>{' '}
                  từ <code className="rounded bg-terminal-bg px-1.5 py-0.5 font-mono text-[11px] text-amber-200">{resolvedUrl}</code>. Để kết nối dữ liệu thật, đặt URL JSON tại{' '}
                  <code className="rounded bg-terminal-bg px-1.5 py-0.5 font-mono text-[11px] text-slate-200">
                    src/config/reportConfig.ts
                  </code>.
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
                  onClick={() => {
                    setErrorMessage(
                      'Mô phỏng lỗi kết nối API: Máy chủ trả về HTTP 503 (Service Unavailable).'
                    );
                    setLoadStatus('error');
                  }}
                  className="rounded-md border border-terminal-border-strong bg-terminal-bg/80 px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
                >
                  Thử trạng thái Lỗi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* LOADING STATE (Vietnamese) */}
        {loadStatus === 'loading' && (
          <section
            aria-label="Đang tải dữ liệu báo cáo"
            className="space-y-4"
          >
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

        {/* ERROR STATE (Vietnamese) */}
        {loadStatus === 'error' && (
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
                  <p className="mt-1 text-xs text-rose-200/80">
                    {errorMessage || 'Vui lòng kiểm tra kết nối mạng hoặc định dạng JSON của nguồn dữ liệu.'}
                  </p>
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
                  onClick={() => void loadData(DEFAULT_SAMPLE_URL)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-terminal-border-strong bg-terminal-elevated px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-amber-400" />
                  Dùng dữ liệu mẫu cục bộ
                </button>
              </div>
            </div>
          </section>
        )}

        {/* READY STATE: Dual Symbol Panels + History & KPIs */}
        {loadStatus === 'ready' && activePayload && xauPlan && xagPlan && (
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
                  Chỉ ACTIVE khi Điểm ≥ 65, RR trực tiếp ≥ 1,6, không FOMO, không tin mạnh, dữ liệu tươi.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <SymbolCockpitPanel
                  plan={xauPlan}
                  isSample={activePayload.isSample}
                />
                <SymbolCockpitPanel
                  plan={xagPlan}
                  isSample={activePayload.isSample}
                />
              </div>
            </section>

            <HistorySection
              records={activePayload.history}
              isSample={activePayload.isSample}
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

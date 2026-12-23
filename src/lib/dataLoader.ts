import { DEFAULT_SAMPLE_URL, REPORT_API_URL } from '@/config/reportConfig';
import { parseStrictIsoTimestampMs } from '@/lib/scoring';
import type { CockpitReportPayload } from '@/types/cockpit';

export interface LoadReportResult {
  payload: CockpitReportPayload;
  resolvedUrl: string;
  usedFallbackSample: boolean;
}

export interface AppliedReportWatermark {
  seq: number;
  generatedAtMs: number | null;
  symbolUpdatedAtMs: {
    XAUUSD: number | null;
    XAGUSD: number | null;
  };
}

export interface ResponseGuardDecision {
  apply: boolean;
  reason:
    | 'OK'
    | 'OUT_OF_ORDER_SEQUENCE'
    | 'MISSING_TIMESTAMP'
    | 'STALE_TIMESTAMP'
    | 'STALE_SYMBOL_TIMESTAMP';
  nextWatermark: AppliedReportWatermark;
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return data !== null && typeof data === 'object' && !Array.isArray(data);
}

/**
 * Chỉ kiểm tra khung phong bì tối thiểu (symbols object + history array) để
 * các trường bị thiếu/lỗi bên trong từng mã vẫn được nạp vào UI và fail-closed thành BLOCKED.
 */
function isValidPayloadEnvelope(data: unknown): data is CockpitReportPayload {
  if (!isRecord(data)) return false;
  if (!isRecord(data.symbols)) return false;
  if (!Array.isArray(data.history)) return false;
  return true;
}

export function extractSymbolUpdatedAtMs(
  payload: CockpitReportPayload
): { XAUUSD: number | null; XAGUSD: number | null } {
  const symbols: Record<string, unknown> = isRecord(payload.symbols)
    ? (payload.symbols as Record<string, unknown>)
    : {};
  const xau = isRecord(symbols.XAUUSD) ? symbols.XAUUSD : null;
  const xag = isRecord(symbols.XAGUSD) ? symbols.XAGUSD : null;
  return {
    XAUUSD: xau ? parseStrictIsoTimestampMs(xau.updatedAt) : null,
    XAGUSD: xag ? parseStrictIsoTimestampMs(xag.updatedAt) : null,
  };
}

export function extractPayloadTimestampMs(payload: CockpitReportPayload): number | null {
  const generatedMs = parseStrictIsoTimestampMs(payload.generatedAt);
  if (generatedMs !== null) return generatedMs;

  const symTs = extractSymbolUpdatedAtMs(payload);
  const candidates = [symTs.XAUUSD, symTs.XAGUSD].filter(
    (v): v is number => v !== null && Number.isFinite(v)
  );
  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

/**
 * Race guard: từ chối phản hồi API cũ hơn phản hồi mới nhất đã áp dụng
 * (kiểm tra đồng thời số thứ tự request VÀ mốc thời gian generatedAt/updatedAt).
 * Phản hồi cũ tuyệt đối không được ghi đè trạng thái BLOCKED mới hơn.
 */
export function evaluateResponseFreshness(
  incomingSeq: number,
  incomingPayload: CockpitReportPayload,
  current: AppliedReportWatermark
): ResponseGuardDecision {
  if (incomingSeq < current.seq) {
    return {
      apply: false,
      reason: 'OUT_OF_ORDER_SEQUENCE',
      nextWatermark: current,
    };
  }

  const incomingGenMs = extractPayloadTimestampMs(incomingPayload);
  const incomingSymMs = extractSymbolUpdatedAtMs(incomingPayload);

  if (current.generatedAtMs !== null) {
    if (incomingGenMs === null) {
      return {
        apply: false,
        reason: 'MISSING_TIMESTAMP',
        nextWatermark: current,
      };
    }
    if (incomingGenMs < current.generatedAtMs) {
      return {
        apply: false,
        reason: 'STALE_TIMESTAMP',
        nextWatermark: current,
      };
    }
  }

  if (
    current.symbolUpdatedAtMs.XAUUSD !== null &&
    incomingSymMs.XAUUSD !== null &&
    incomingSymMs.XAUUSD < current.symbolUpdatedAtMs.XAUUSD
  ) {
    return {
      apply: false,
      reason: 'STALE_SYMBOL_TIMESTAMP',
      nextWatermark: current,
    };
  }

  if (
    current.symbolUpdatedAtMs.XAGUSD !== null &&
    incomingSymMs.XAGUSD !== null &&
    incomingSymMs.XAGUSD < current.symbolUpdatedAtMs.XAGUSD
  ) {
    return {
      apply: false,
      reason: 'STALE_SYMBOL_TIMESTAMP',
      nextWatermark: current,
    };
  }

  return {
    apply: true,
    reason: 'OK',
    nextWatermark: {
      seq: incomingSeq,
      generatedAtMs:
        incomingGenMs !== null
          ? Math.max(incomingGenMs, current.generatedAtMs ?? incomingGenMs)
          : current.generatedAtMs,
      symbolUpdatedAtMs: {
        XAUUSD:
          incomingSymMs.XAUUSD !== null
            ? Math.max(
                incomingSymMs.XAUUSD,
                current.symbolUpdatedAtMs.XAUUSD ?? incomingSymMs.XAUUSD
              )
            : current.symbolUpdatedAtMs.XAUUSD,
        XAGUSD:
          incomingSymMs.XAGUSD !== null
            ? Math.max(
                incomingSymMs.XAGUSD,
                current.symbolUpdatedAtMs.XAGUSD ?? incomingSymMs.XAGUSD
              )
            : current.symbolUpdatedAtMs.XAGUSD,
      },
    },
  };
}

export async function fetchCockpitReport(
  overrideUrl?: string,
  signal?: AbortSignal
): Promise<LoadReportResult> {
  const configuredUrl = (overrideUrl ?? REPORT_API_URL).trim();
  const targetUrl = configuredUrl || DEFAULT_SAMPLE_URL;
  const usedFallbackSample = !configuredUrl;

  const response = await fetch(targetUrl, {
    cache: 'no-store',
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(
      `Máy chủ trả về mã HTTP ${response.status} (${response.statusText || 'Lỗi tải dữ liệu'}).`
    );
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new Error('Phản hồi từ nguồn dữ liệu không phải JSON hợp lệ.');
  }

  if (!isValidPayloadEnvelope(parsed)) {
    throw new Error(
      'Cấu trúc JSON không khớp lược đồ Cockpit Report (thiếu đối tượng symbols hoặc mảng history[]).'
    );
  }

  return {
    payload: parsed,
    resolvedUrl: targetUrl,
    usedFallbackSample,
  };
}

import { DEFAULT_SAMPLE_URL, REPORT_API_URL } from '@/config/reportConfig';
import type { CockpitReportPayload } from '@/types/cockpit';

export interface LoadReportResult {
  payload: CockpitReportPayload;
  resolvedUrl: string;
  usedFallbackSample: boolean;
}

function isValidPayload(data: unknown): data is CockpitReportPayload {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  const symbols = obj.symbols as Record<string, unknown> | undefined;
  return Boolean(
    symbols &&
      typeof symbols === 'object' &&
      symbols.XAUUSD &&
      symbols.XAGUSD &&
      Array.isArray(obj.history)
  );
}

export async function fetchCockpitReport(
  overrideUrl?: string
): Promise<LoadReportResult> {
  const configuredUrl = (overrideUrl ?? REPORT_API_URL).trim();
  const targetUrl = configuredUrl || DEFAULT_SAMPLE_URL;
  const usedFallbackSample = !configuredUrl;

  const response = await fetch(targetUrl, {
    cache: 'no-store',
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

  if (!isValidPayload(parsed)) {
    throw new Error(
      'Cấu trúc JSON không khớp lược đồ Cockpit Report (thiếu symbols.XAUUSD, symbols.XAGUSD hoặc history[]).'
    );
  }

  return {
    payload: parsed,
    resolvedUrl: targetUrl,
    usedFallbackSample,
  };
}

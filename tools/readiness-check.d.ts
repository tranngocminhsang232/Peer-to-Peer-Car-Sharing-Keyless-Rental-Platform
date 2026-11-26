export interface ReadinessCheckOptions {
  apiBaseUrl?: string;
  timeoutMs?: number;
  silent?: boolean;
}

export interface ReadinessCheckResult {
  ok: boolean;
  checks: {
    name: string;
    passed: boolean;
    detail?: string;
  }[];
  timestamp: string;
}

export function checkEnvironmentConfig(silent?: boolean): Promise<boolean>;
export function checkHealthEndpoint(
  baseUrl: string,
  timeoutMs?: number,
  silent?: boolean,
): Promise<{ ok: boolean; detail: string; requestId?: string }>;
export function checkErrorEnvelopeAndRequestId(
  baseUrl: string,
  timeoutMs?: number,
  silent?: boolean,
): Promise<{ ok: boolean; detail: string }>;
export function runReadinessCheck(options?: ReadinessCheckOptions): Promise<ReadinessCheckResult>;

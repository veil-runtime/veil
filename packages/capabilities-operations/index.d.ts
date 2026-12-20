import type { CapabilityModule } from '@veil-runtime/core';
export interface CheckResult { healthy: boolean; detail: string; }
export interface DiagnosticResult { status: string; detail: string; }
export interface OperationsOptions {
  checks?: Readonly<Record<string, (signal?: AbortSignal) => Promise<CheckResult>>>;
  diagnostics?: Readonly<Record<string, (signal?: AbortSignal) => Promise<DiagnosticResult>>>;
  metadata?: (signal?: AbortSignal) => Promise<Record<string, string>>;
}
export declare function createOperationsModule(options: OperationsOptions): CapabilityModule;

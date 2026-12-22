export interface IsolationProvider {
  readonly profile: { platform: 'linux'; command: string; args: readonly string[]; cwd: string; network: 'host' | 'none'; filesystem: 'cwd'; limits: Record<string, number>; maxMessageBytes: number; timeoutMs: number };
  run(input: unknown, options?: { signal?: AbortSignal }): Promise<unknown>;
}
export declare function createIsolationProvider(options: {
  command: string; args?: readonly string[]; cwd?: string; network?: 'host' | 'none'; filesystem?: 'cwd';
  cpuSeconds?: number; addressSpaceBytes?: number; maxProcesses?: number; maxOpenFiles?: number;
  maxMessageBytes?: number; timeoutMs?: number; prlimitPath?: string; unsharePath?: string;
  environment?: Readonly<Record<string, string>>;
}): IsolationProvider;

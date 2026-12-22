import type { CapabilityModule } from '@veil-runtime/core';
export interface TextMessageProvider { send(input: { destination: string; text: string }, signal?: AbortSignal): Promise<void>; }
export interface MailProvider { send(input: { to: string; subject: string; text: string }, signal?: AbortSignal): Promise<void>; close(): void; }
export declare function createSmtpProvider(options: {
  host: string; port: number; secure: boolean; from: string; allowedRecipients: readonly string[];
  auth?: { user: string; pass: string }; timeoutMs?: number;
}): MailProvider;
export declare function createCommunicationModule(options: {
  smtp?: MailProvider; slack?: TextMessageProvider; teams?: TextMessageProvider; sms?: TextMessageProvider;
}): CapabilityModule;

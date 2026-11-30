import { signal } from '@preact/signals';
import { getVaultStatus, loadApiKey, verifyPin, type VaultStatus } from '../db/vault';

export const vaultStatusSignal = signal<VaultStatus>({
  hasApiKey: false,
  hasPin: false,
  lockAppOnBoot: false
});

export const isAppLockedSignal = signal<boolean>(false);

// Kept strictly in JS memory during the active tab session; never persisted to Web Storage.
const sessionPinSignal = signal<string | null>(null);
const sessionApiKeySignal = signal<string | null>(null);

export async function initializeSecurityState(): Promise<void> {
  const status = await getVaultStatus();
  vaultStatusSignal.value = status;
  if (status.hasPin && status.lockAppOnBoot) {
    isAppLockedSignal.value = true;
  } else if (status.hasApiKey && !status.hasPin) {
    sessionApiKeySignal.value = await loadApiKey();
  }
}

export async function refreshVaultStatus(): Promise<VaultStatus> {
  const status = await getVaultStatus();
  vaultStatusSignal.value = status;
  if (!status.hasPin && status.hasApiKey) {
    sessionApiKeySignal.value = await loadApiKey();
  }
  if (!status.hasApiKey) {
    sessionApiKeySignal.value = null;
  }
  return status;
}

export async function unlockSessionWithPin(pin: string): Promise<boolean> {
  const ok = await verifyPin(pin);
  if (!ok) return false;

  sessionPinSignal.value = pin;
  isAppLockedSignal.value = false;

  const status = await getVaultStatus();
  vaultStatusSignal.value = status;
  if (status.hasApiKey) {
    sessionApiKeySignal.value = await loadApiKey(pin);
  }
  return true;
}

export function lockSessionNow(): void {
  sessionPinSignal.value = null;
  sessionApiKeySignal.value = null;
  if (vaultStatusSignal.value.hasPin) {
    isAppLockedSignal.value = true;
  }
}

export function getActiveSessionPin(): string | null {
  return sessionPinSignal.value;
}

export async function resolveUsableApiKey(): Promise<string | null> {
  if (sessionApiKeySignal.value) {
    return sessionApiKeySignal.value;
  }
  const status = await getVaultStatus();
  if (!status.hasApiKey) return null;
  if (!status.hasPin) {
    const key = await loadApiKey();
    sessionApiKeySignal.value = key;
    return key;
  }
  if (sessionPinSignal.value) {
    const key = await loadApiKey(sessionPinSignal.value);
    sessionApiKeySignal.value = key;
    return key;
  }
  return null;
}

export function setSessionCredentials(pin: string | null, apiKey?: string | null): void {
  if (pin !== undefined) sessionPinSignal.value = pin;
  if (apiKey !== undefined) sessionApiKeySignal.value = apiKey;
}

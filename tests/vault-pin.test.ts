import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbForTests } from '../src/db/schema';
import {
  disablePin,
  getVaultStatus,
  loadApiKey,
  saveApiKey,
  setupOrChangePin,
  verifyPin
} from '../src/db/vault';

describe('Vault Encryption & Leading-Zero PIN (PBKDF2 + AES-GCM)', () => {
  beforeEach(async () => {
    await resetDbForTests();
    indexedDB = new IDBFactory();
  });

  it('encrypts API key with device key, rotates to leading-zero PIN 0412, and verifies PIN', async () => {
    await saveApiKey('AIzaSyDummySecretKey123');
    const initialStatus = await getVaultStatus();
    expect(initialStatus.hasApiKey).toBe(true);
    expect(initialStatus.hasPin).toBe(false);
    expect(await loadApiKey()).toBe('AIzaSyDummySecretKey123');

    // Enable leading-zero PIN "0412"
    await setupOrChangePin('0412', true);
    const pinStatus = await getVaultStatus();
    expect(pinStatus.hasPin).toBe(true);
    expect(pinStatus.lockAppOnBoot).toBe(true);

    expect(await verifyPin('9999')).toBe(false);
    expect(await verifyPin('412')).toBe(false);
    expect(await verifyPin('0412')).toBe(true);

    // Loading without PIN or wrong PIN must fail
    await expect(loadApiKey()).rejects.toThrow();
    await expect(loadApiKey('1234')).rejects.toThrow();

    // Loading with exact leading-zero PIN succeeds
    expect(await loadApiKey('0412')).toBe('AIzaSyDummySecretKey123');

    // Rotate to 6-digit PIN and then disable
    await setupOrChangePin('085210', false, '0412');
    expect(await verifyPin('085210')).toBe(true);
    expect(await loadApiKey('085210')).toBe('AIzaSyDummySecretKey123');

    await disablePin('085210');
    const afterDisable = await getVaultStatus();
    expect(afterDisable.hasPin).toBe(false);
    expect(await loadApiKey()).toBe('AIzaSyDummySecretKey123');
  });
});

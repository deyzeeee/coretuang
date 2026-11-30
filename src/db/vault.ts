import { getDb, type SecretVaultRecord } from './schema';

const PIN_VERIFIER_MAGIC = 'CORETUANG_PIN_OK_V1';
const PBKDF2_ITERATIONS = 210_000;
const PIN_REGEX = /^\d{4,6}$/;

export interface VaultStatus {
  hasApiKey: boolean;
  hasPin: boolean;
  lockAppOnBoot: boolean;
}

export function isValidPinFormat(pin: string): boolean {
  return PIN_REGEX.test(pin);
}

async function derivePinAesKey(pin: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function generateDeviceKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function aesEncrypt(plaintext: string, key: CryptoKey): Promise<{ ciphertext: ArrayBuffer; iv: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoded);
  return { ciphertext, iv };
}

async function aesDecrypt(ciphertext: ArrayBuffer, iv: Uint8Array, key: CryptoKey): Promise<string> {
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ciphertext);
  return new TextDecoder('utf-8', { fatal: true }).decode(decrypted);
}

export async function getVaultStatus(): Promise<VaultStatus> {
  const db = await getDb();
  const [apiRec, pinRec] = await Promise.all([
    db.get('vault', 'gemini_api_key'),
    db.get('vault', 'pin_verifier')
  ]);
  return {
    hasApiKey: Boolean(apiRec),
    hasPin: Boolean(pinRec),
    lockAppOnBoot: Boolean(pinRec?.lockAppOnBoot)
  };
}

export async function verifyPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  const db = await getDb();
  const pinRec = await db.get('vault', 'pin_verifier');
  if (!pinRec || !pinRec.salt) return false;

  try {
    const key = await derivePinAesKey(pin, pinRec.salt, pinRec.iterations ?? PBKDF2_ITERATIONS);
    const text = await aesDecrypt(pinRec.ciphertext, pinRec.iv, key);
    return text === PIN_VERIFIER_MAGIC;
  } catch {
    return false;
  }
}

export async function setupOrChangePin(
  newPin: string,
  lockAppOnBoot: boolean,
  currentPin?: string
): Promise<void> {
  if (!isValidPinFormat(newPin)) {
    throw new Error('PIN harus terdiri dari 4 hingga 6 angka (0-9).');
  }

  const db = await getDb();
  const existingPin = await db.get('vault', 'pin_verifier');
  if (existingPin) {
    if (!currentPin || !(await verifyPin(currentPin))) {
      throw new Error('PIN lama tidak sesuai.');
    }
  }

  // Read any existing API key before rotating encryption mode
  let existingPlainApiKey: string | null = null;
  const existingApiRec = await db.get('vault', 'gemini_api_key');
  if (existingApiRec) {
    existingPlainApiKey = await loadApiKey(currentPin);
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const newKey = await derivePinAesKey(newPin, salt, PBKDF2_ITERATIONS);
  const verifierEnc = await aesEncrypt(PIN_VERIFIER_MAGIC, newKey);

  const verifierRecord: SecretVaultRecord = {
    keyId: 'pin_verifier',
    mode: 'pin_pbkdf2',
    ciphertext: verifierEnc.ciphertext,
    iv: verifierEnc.iv,
    salt,
    iterations: PBKDF2_ITERATIONS,
    lockAppOnBoot
  };
  await db.put('vault', verifierRecord);

  if (existingPlainApiKey) {
    const apiSalt = crypto.getRandomValues(new Uint8Array(16));
    const apiKeyCrypto = await derivePinAesKey(newPin, apiSalt, PBKDF2_ITERATIONS);
    const apiEnc = await aesEncrypt(existingPlainApiKey, apiKeyCrypto);
    await db.put('vault', {
      keyId: 'gemini_api_key',
      mode: 'pin_pbkdf2',
      ciphertext: apiEnc.ciphertext,
      iv: apiEnc.iv,
      salt: apiSalt,
      iterations: PBKDF2_ITERATIONS
    });
  }
}

export async function updateLockAppOnBoot(pin: string, lockAppOnBoot: boolean): Promise<void> {
  const db = await getDb();
  const pinRec = await db.get('vault', 'pin_verifier');
  if (!pinRec) {
    throw new Error('PIN belum diaktifkan.');
  }
  if (!(await verifyPin(pin))) {
    throw new Error('PIN tidak sesuai.');
  }
  await db.put('vault', {
    ...pinRec,
    lockAppOnBoot
  });
}

export async function disablePin(currentPin: string): Promise<void> {
  if (!(await verifyPin(currentPin))) {
    throw new Error('PIN salah, tidak dapat menonaktifkan kunci PIN.');
  }

  const db = await getDb();
  const existingApiKey = await loadApiKey(currentPin);
  await db.delete('vault', 'pin_verifier');

  if (existingApiKey) {
    const deviceKey = await generateDeviceKey();
    const enc = await aesEncrypt(existingApiKey, deviceKey);
    await db.put('vault', {
      keyId: 'gemini_api_key',
      mode: 'device_key',
      ciphertext: enc.ciphertext,
      iv: enc.iv,
      deviceKey
    });
  }
}

export async function saveApiKey(rawApiKey: string, pinIfEnabled?: string): Promise<void> {
  const trimmed = rawApiKey.trim();
  if (!trimmed) {
    throw new Error('API Key tidak boleh kosong.');
  }

  const db = await getDb();
  const pinRec = await db.get('vault', 'pin_verifier');

  if (pinRec) {
    if (!pinIfEnabled || !(await verifyPin(pinIfEnabled))) {
      throw new Error('Masukkan PIN yang benar untuk menyimpan API Key ke brankas.');
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await derivePinAesKey(pinIfEnabled, salt, PBKDF2_ITERATIONS);
    const enc = await aesEncrypt(trimmed, key);
    await db.put('vault', {
      keyId: 'gemini_api_key',
      mode: 'pin_pbkdf2',
      ciphertext: enc.ciphertext,
      iv: enc.iv,
      salt,
      iterations: PBKDF2_ITERATIONS
    });
    return;
  }

  const deviceKey = await generateDeviceKey();
  const enc = await aesEncrypt(trimmed, deviceKey);
  await db.put('vault', {
    keyId: 'gemini_api_key',
    mode: 'device_key',
    ciphertext: enc.ciphertext,
    iv: enc.iv,
    deviceKey
  });
}

export async function loadApiKey(pinIfEnabled?: string): Promise<string | null> {
  const db = await getDb();
  const rec = await db.get('vault', 'gemini_api_key');
  if (!rec) return null;

  if (rec.mode === 'device_key') {
    if (!rec.deviceKey) return null;
    return aesDecrypt(rec.ciphertext, rec.iv, rec.deviceKey);
  }

  if (!pinIfEnabled || !rec.salt) {
    throw new Error('PIN diperlukan untuk membuka API Key.');
  }
  const key = await derivePinAesKey(pinIfEnabled, rec.salt, rec.iterations ?? PBKDF2_ITERATIONS);
  try {
    return await aesDecrypt(rec.ciphertext, rec.iv, key);
  } catch (err) {
    throw new Error('PIN salah, gagal mendekripsi API Key.', { cause: err });
  }
}

export async function clearApiKey(): Promise<void> {
  const db = await getDb();
  await db.delete('vault', 'gemini_api_key');
}

// Browser-side WebCrypto AES-GCM encryption for guest API key convenience.
// Note: Browser-side encryption is weaker than server-side encryption because
// the wrapping key resides in the browser; sign in for server-side AES-256-GCM storage.

const GUEST_KEY_STORE = 'studyproject_guest_ai_cfg_v1';
const WRAP_KEY_DB = 'studyproject_ai_guest_wrap_v1';

export interface GuestEncryptedAIConfig {
  provider: 'gemini' | 'claude' | 'nvidia' | 'openai' | 'custom';
  model: string;
  baseUrl: string | null;
  keyHint: string;
  ivB64: string;
  cipherB64: string;
  updatedAt: string;
}

function getOrCreateWrappingKey(): Promise<CryptoKey> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(WRAP_KEY_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('keys')) {
        req.result.createObjectStore('keys');
      }
    };
    req.onsuccess = async () => {
      const db = req.result;
      const tx = db.transaction('keys', 'readwrite');
      const store = tx.objectStore('keys');
      const getReq = store.get('aes_wrap');
      getReq.onsuccess = async () => {
        if (getReq.result) {
          db.close();
          resolve(getReq.result as CryptoKey);
          return;
        }
        try {
          const key = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt'],
          );
          const putTx = db.transaction('keys', 'readwrite');
          putTx.objectStore('keys').put(key, 'aes_wrap');
          putTx.oncomplete = () => {
            db.close();
            resolve(key);
          };
          putTx.onerror = () => {
            db.close();
            reject(new Error('Failed to persist browser key.'));
          };
        } catch (err) {
          db.close();
          reject(err);
        }
      };
      getReq.onerror = () => {
        db.close();
        reject(new Error('Failed to read browser key.'));
      };
    };
    req.onerror = () => reject(new Error('IndexedDB unavailable for key storage.'));
  });
}

function toB64(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

function fromB64(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function maskGuestKey(key: string): string {
  const t = key.trim();
  if (t.length <= 8) return '••••••••';
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

export async function saveGuestEncryptedAIConfig(input: {
  provider: GuestEncryptedAIConfig['provider'];
  model: string;
  baseUrl?: string | null;
  apiKey: string;
}): Promise<GuestEncryptedAIConfig> {
  const key = await getOrCreateWrappingKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(input.apiKey.trim());
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded,
  );
  const payload: GuestEncryptedAIConfig = {
    provider: input.provider,
    model: input.model,
    baseUrl: input.baseUrl || null,
    keyHint: maskGuestKey(input.apiKey),
    ivB64: toB64(iv.buffer),
    cipherB64: toB64(cipher),
    updatedAt: new Date().toISOString(),
  };

  await new Promise<void>((resolve, reject) => {
    const req = window.indexedDB.open(WRAP_KEY_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('keys')) {
        req.result.createObjectStore('keys');
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('keys', 'readwrite');
      tx.objectStore('keys').put(payload, GUEST_KEY_STORE);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(new Error('Failed to save encrypted guest AI config.'));
      };
    };
    req.onerror = () => reject(new Error('IndexedDB unavailable.'));
  });

  return payload;
}

export async function loadGuestEncryptedAIConfig(): Promise<GuestEncryptedAIConfig | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    const req = window.indexedDB.open(WRAP_KEY_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('keys')) {
        req.result.createObjectStore('keys');
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('keys', 'readonly');
      const getReq = tx.objectStore('keys').get(GUEST_KEY_STORE);
      getReq.onsuccess = () => {
        db.close();
        resolve((getReq.result as GuestEncryptedAIConfig) || null);
      };
      getReq.onerror = () => {
        db.close();
        resolve(null);
      };
    };
    req.onerror = () => resolve(null);
  });
}

export async function decryptGuestApiKey(): Promise<{
  provider: GuestEncryptedAIConfig['provider'];
  model: string;
  baseUrl: string | null;
  apiKey: string;
} | null> {
  const cfg = await loadGuestEncryptedAIConfig();
  if (!cfg) return null;
  const wrapKey = await getOrCreateWrappingKey();
  const iv = fromB64(cfg.ivB64);
  const cipher = fromB64(cfg.cipherB64);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv) },
    wrapKey,
    new Uint8Array(cipher),
  );
  return {
    provider: cfg.provider,
    model: cfg.model,
    baseUrl: cfg.baseUrl,
    apiKey: new TextDecoder().decode(plainBuf),
  };
}

export async function removeGuestAIConfig(): Promise<void> {
  return new Promise((resolve) => {
    const req = window.indexedDB.open(WRAP_KEY_DB, 1);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('keys')) {
        db.close();
        resolve();
        return;
      }
      const tx = db.transaction('keys', 'readwrite');
      tx.objectStore('keys').delete(GUEST_KEY_STORE);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
    };
    req.onerror = () => resolve();
  });
}

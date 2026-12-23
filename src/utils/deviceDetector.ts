const DEVICE_ID_STORAGE_KEY = 'wh_device_tracking_id';
const DEVICE_ID_COOKIE_KEY = 'wh_did_v1';
const DEVICE_ID_DB_NAME = 'wh_device_meta_v1';
const DEVICE_ID_STORE_NAME = 'kv';
const DEVICE_ID_REGEX = /^dev_[a-f0-9]{16,64}$/;

function readCookieDeviceId(): string {
  try {
    if (typeof document === 'undefined' || !document.cookie) return '';
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${DEVICE_ID_COOKIE_KEY}=([^;]+)`));
    const val = match ? decodeURIComponent(match[1]) : '';
    return DEVICE_ID_REGEX.test(val) ? val : '';
  } catch {
    return '';
  }
}

function writeCookieDeviceId(deviceId: string): void {
  try {
    if (typeof document === 'undefined' || !DEVICE_ID_REGEX.test(deviceId)) return;
    document.cookie = `${DEVICE_ID_COOKIE_KEY}=${encodeURIComponent(deviceId)}; path=/; max-age=315360000; SameSite=Lax`;
  } catch {
    // Ignore cookie write errors
  }
}

function readIndexedDbDeviceId(): Promise<string> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve('');
        return;
      }
      const req = indexedDB.open(DEVICE_ID_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DEVICE_ID_STORE_NAME)) {
          db.createObjectStore(DEVICE_ID_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(DEVICE_ID_STORE_NAME, 'readonly');
          const getReq = tx.objectStore(DEVICE_ID_STORE_NAME).get(DEVICE_ID_STORAGE_KEY);
          getReq.onsuccess = () => {
            const val = typeof getReq.result === 'string' ? getReq.result : '';
            db.close();
            resolve(DEVICE_ID_REGEX.test(val) ? val : '');
          };
          getReq.onerror = () => {
            db.close();
            resolve('');
          };
        } catch {
          resolve('');
        }
      };
      req.onerror = () => resolve('');
    } catch {
      resolve('');
    }
  });
}

function writeIndexedDbDeviceId(deviceId: string): void {
  try {
    if (typeof indexedDB === 'undefined' || !DEVICE_ID_REGEX.test(deviceId)) return;
    const req = indexedDB.open(DEVICE_ID_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DEVICE_ID_STORE_NAME)) {
        db.createObjectStore(DEVICE_ID_STORE_NAME);
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(DEVICE_ID_STORE_NAME, 'readwrite');
        tx.objectStore(DEVICE_ID_STORE_NAME).put(deviceId, DEVICE_ID_STORAGE_KEY);
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
      } catch {
        // Ignore IDB transaction error
      }
    };
  } catch {
    // Ignore IDB open error
  }
}

function generateNewDeviceId(): string {
  let hex = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }

  if (!hex || hex.length < 24) {
    hex =
      Date.now().toString(16).padStart(12, '0') +
      Math.random().toString(16).slice(2).padEnd(16, '0').slice(0, 16) +
      Math.random().toString(16).slice(2).padEnd(8, '0').slice(0, 8);
  }

  return `dev_${hex.replace(/[^a-f0-9]/gi, '').toLowerCase().slice(0, 48)}`;
}

export function getOrCreatePersistentDeviceId(): string {
  try {
    const lsVal = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
    if (DEVICE_ID_REGEX.test(lsVal)) {
      writeCookieDeviceId(lsVal);
      return lsVal;
    }
  } catch {
    // Ignore storage read error
  }

  const cookieVal = readCookieDeviceId();
  if (cookieVal) {
    setPersistentDeviceId(cookieVal);
    return cookieVal;
  }

  const freshId = generateNewDeviceId();
  setPersistentDeviceId(freshId);
  return freshId;
}

export async function resolvePersistentDeviceId(): Promise<string> {
  try {
    const lsVal = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
    if (DEVICE_ID_REGEX.test(lsVal)) {
      writeCookieDeviceId(lsVal);
      writeIndexedDbDeviceId(lsVal);
      return lsVal;
    }
  } catch {
    // Ignore localStorage read error
  }

  const cookieVal = readCookieDeviceId();
  if (cookieVal) {
    setPersistentDeviceId(cookieVal);
    return cookieVal;
  }

  const idbVal = await readIndexedDbDeviceId();
  if (idbVal) {
    setPersistentDeviceId(idbVal);
    return idbVal;
  }

  const freshId = generateNewDeviceId();
  setPersistentDeviceId(freshId);
  return freshId;
}

export function setPersistentDeviceId(deviceId: string): void {
  if (!DEVICE_ID_REGEX.test(deviceId)) return;
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
  } catch {
    // Ignore storage write error
  }
  writeCookieDeviceId(deviceId);
  writeIndexedDbDeviceId(deviceId);
}

export function legacyDeviceIdForUid(uid: string): string {
  const clean = uid.trim();
  let hex = '';
  for (let i = 0; i < clean.length && hex.length < 56; i++) {
    hex += clean.charCodeAt(i).toString(16).padStart(2, '0');
  }
  while (hex.length < 24) {
    hex += '0';
  }
  return `dev_${hex.slice(0, 56)}`;
}

const KNOWN_MODEL_MAP: { prefix: RegExp; name: string }[] = [
  { prefix: /^SM-A14/i, name: 'Samsung Galaxy A14' },
  { prefix: /^SM-A15/i, name: 'Samsung Galaxy A15' },
  { prefix: /^SM-A16/i, name: 'Samsung Galaxy A16' },
  { prefix: /^SM-A05/i, name: 'Samsung Galaxy A05' },
  { prefix: /^SM-A04/i, name: 'Samsung Galaxy A04' },
  { prefix: /^SM-A03/i, name: 'Samsung Galaxy A03' },
  { prefix: /^SM-A24/i, name: 'Samsung Galaxy A24' },
  { prefix: /^SM-A25/i, name: 'Samsung Galaxy A25' },
  { prefix: /^SM-A34/i, name: 'Samsung Galaxy A34' },
  { prefix: /^SM-A35/i, name: 'Samsung Galaxy A35' },
  { prefix: /^SM-A54/i, name: 'Samsung Galaxy A54' },
  { prefix: /^SM-A55/i, name: 'Samsung Galaxy A55' },
  { prefix: /^SM-A12/i, name: 'Samsung Galaxy A12' },
  { prefix: /^SM-A13/i, name: 'Samsung Galaxy A13' },
  { prefix: /^SM-M14/i, name: 'Samsung Galaxy M14' },
  { prefix: /^SM-M15/i, name: 'Samsung Galaxy M15' },
  { prefix: /^SM-M34/i, name: 'Samsung Galaxy M34' },
  { prefix: /^SM-F14/i, name: 'Samsung Galaxy F14' },
  { prefix: /^SM-E14/i, name: 'Samsung Galaxy F14' },
  { prefix: /^SM-S92/i, name: 'Samsung Galaxy S24' },
  { prefix: /^SM-S91/i, name: 'Samsung Galaxy S23' },
  { prefix: /^SM-/i, name: 'Samsung Galaxy' },
  { prefix: /^RMX/i, name: 'Realme' },
  { prefix: /^CPH/i, name: 'Oppo' },
  { prefix: /^V2[0-9]{3}/i, name: 'Vivo' },
  { prefix: /^2[2-5][0-9]{2}/i, name: 'Xiaomi / Redmi' },
  { prefix: /^M2[01]/i, name: 'Xiaomi / Redmi' },
  { prefix: /^(Redmi|POCO|Xiaomi)/i, name: 'Xiaomi / Redmi' },
  { prefix: /^TECNO/i, name: 'Tecno' },
  { prefix: /^Infinix/i, name: 'Infinix' },
  { prefix: /^Pixel/i, name: 'Google Pixel' },
  { prefix: /^itel/i, name: 'Itel' },
  { prefix: /^Symphony/i, name: 'Symphony' },
  { prefix: /^Walton/i, name: 'Walton' },
];

function prettifyModelName(rawModel: string): string {
  const cleaned = rawModel.replace(/Build\/.*$/i, '').trim();
  if (!cleaned) return '';

  for (const entry of KNOWN_MODEL_MAP) {
    if (entry.prefix.test(cleaned)) {
      if (
        entry.name.startsWith('Samsung Galaxy A') ||
        entry.name.startsWith('Samsung Galaxy M') ||
        entry.name.startsWith('Samsung Galaxy F') ||
        entry.name.startsWith('Samsung Galaxy S')
      ) {
        return entry.name;
      }
      if (cleaned.toLowerCase().includes(entry.name.toLowerCase())) {
        return cleaned;
      }
      return `${entry.name} (${cleaned})`;
    }
  }

  return cleaned;
}

function hasTouchMobileSignals(): boolean {
  try {
    if (typeof navigator === 'undefined') return false;
    const platform = (navigator.platform || '').toLowerCase();
    if (/arm|aarch64|android|iphone|ipad/.test(platform)) return true;
    if ((navigator.maxTouchPoints || 0) > 1) {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
      return window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) >= 2;
    }
    return false;
  } catch {
    return false;
  }
}

function parseUserAgentModel(ua: string): string {
  if (!ua) return 'Unknown Device';

  if (/iPhone/i.test(ua)) return 'Apple iPhone';
  if (/iPad/i.test(ua)) return 'Apple iPad';

  // Android UA pattern: Android 13; SM-A145F Build/... or Android 13; Pixel 7
  const androidMatch = ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
  if (androidMatch && androidMatch[1]) {
    const raw = androidMatch[1].trim();
    if (raw && raw.toUpperCase() !== 'K' && !/^(Mobile|wv|Linux|U)$/i.test(raw)) {
      return prettifyModelName(raw);
    }
    return 'Android Phone';
  }

  if (/Android/i.test(ua)) return 'Android Phone';
  if (/Linux\s+(?:arm|aarch64)/i.test(ua) || (hasTouchMobileSignals() && /Linux/i.test(ua))) {
    return 'Android Phone';
  }
  if (/Windows NT/i.test(ua)) return 'Windows PC';
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return hasTouchMobileSignals() ? 'Apple iPad' : 'Mac Computer';
  }
  if (/CrOS/i.test(ua)) return 'Chromebook';
  if (/Linux/i.test(ua)) return 'Linux PC';

  return 'Web Device';
}

export async function detectDeviceName(): Promise<string> {
  if (typeof navigator === 'undefined') return 'Unknown Device';

  const navWithUAData = navigator as Navigator & {
    userAgentData?: {
      platform?: string;
      mobile?: boolean;
      getHighEntropyValues?: (hints: string[]) => Promise<{
        model?: string;
        platform?: string;
      }>;
    };
  };

  try {
    if (navWithUAData.userAgentData?.getHighEntropyValues) {
      const info = await navWithUAData.userAgentData.getHighEntropyValues(['model', 'platform']);
      const model = (info.model || '').trim();
      if (model) {
        return prettifyModelName(model).slice(0, 120);
      }
      if (info.platform === 'Android' || navWithUAData.userAgentData.mobile) {
        return 'Android Phone';
      }
      if (info.platform === 'Windows') return 'Windows PC';
      if (info.platform === 'macOS') return 'Mac Computer';
      if (info.platform === 'iOS') return 'Apple iPhone';
    }
  } catch {
    // Fallback to navigator.userAgent
  }

  return parseUserAgentModel(navigator.userAgent).slice(0, 120);
}

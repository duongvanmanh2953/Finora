import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

const PREFIX = 'tichsan_secure_v1';
const DATA_KEY_NAME = 'offline-data-key';
let prefixPromise: Promise<void> | null = null;
let dataKeyPromise: Promise<CryptoKey> | null = null;

export function isNativeSecureStorageAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

async function ensurePrefix(): Promise<void> {
  if (!prefixPromise) prefixPromise = SecureStorage.setKeyPrefix(PREFIX);
  await prefixPromise;
}

export async function getNativeSecret(key: string): Promise<string | null> {
  if (!isNativeSecureStorageAvailable()) return null;
  await ensurePrefix();
  return SecureStorage.getItem(key);
}

export async function setNativeSecret(key: string, value: string): Promise<void> {
  if (!isNativeSecureStorageAvailable()) return;
  await ensurePrefix();
  await SecureStorage.setItem(key, value);
}

export async function removeNativeSecret(key: string): Promise<void> {
  if (!isNativeSecureStorageAvailable()) return;
  await ensurePrefix();
  await SecureStorage.removeItem(key);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return Uint8Array.from(bytes).buffer as ArrayBuffer;
}

async function getNativeDataKey(): Promise<CryptoKey> {
  if (!dataKeyPromise) {
    dataKeyPromise = (async () => {
      let raw = await getNativeSecret(DATA_KEY_NAME);
      if (!raw) {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        raw = toBase64(bytes);
        await setNativeSecret(DATA_KEY_NAME, raw);
      }
      return crypto.subtle.importKey('raw', toArrayBuffer(fromBase64(raw)), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    })();
  }
  return dataKeyPromise;
}

interface EncryptedRecord {
  __finoraEncrypted: 1;
  iv: string;
  ciphertext: string;
}

export function isEncryptedRecord(value: unknown): value is EncryptedRecord {
  return Boolean(value && typeof value === 'object' && (value as EncryptedRecord).__finoraEncrypted === 1);
}

export async function encryptNativeRecord<T>(value: T): Promise<T | EncryptedRecord> {
  if (!isNativeSecureStorageAvailable()) return value;
  const key = await getNativeDataKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, toArrayBuffer(plaintext));
  return { __finoraEncrypted: 1, iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
}

export async function decryptNativeRecord<T>(value: T | EncryptedRecord): Promise<T> {
  if (!isEncryptedRecord(value)) return value as T;
  if (!isNativeSecureStorageAvailable()) throw new Error('Encrypted native data cannot be opened in a browser.');
  const key = await getNativeDataKey();
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64(value.iv)) }, key, toArrayBuffer(fromBase64(value.ciphertext))
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

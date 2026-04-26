export const STORAGE_KEYS = {
  walletId: "m2m-active-wallet-id",
  apiKey: "m2m-active-api-key"
} as const;

export function readStorage(key: string): string {
  if (typeof window === "undefined") return "";
  const storage = window.localStorage;
  if (!storage || typeof storage.getItem !== "function") return "";
  return storage.getItem(key) ?? "";
}

export function writeStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  const storage = window.localStorage;
  if (!storage || typeof storage.setItem !== "function") return;
  storage.setItem(key, value);
}

export function clearStorage(): void {
  if (typeof window === "undefined") return;
  const storage = window.localStorage;
  if (!storage || typeof storage.removeItem !== "function") return;
  Object.values(STORAGE_KEYS).forEach((k) => storage.removeItem(k));
}

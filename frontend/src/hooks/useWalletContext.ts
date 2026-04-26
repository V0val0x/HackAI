import { useState } from "react";
import { STORAGE_KEYS, readStorage, writeStorage } from "../lib/context";

export function useWalletContext() {
  const [activeWalletId, setActiveWalletIdState] = useState(() => readStorage(STORAGE_KEYS.walletId));
  const [activeApiKey, setActiveApiKeyState] = useState(() => readStorage(STORAGE_KEYS.apiKey));

  const setActiveWalletId = (id: string) => {
    writeStorage(STORAGE_KEYS.walletId, id);
    setActiveWalletIdState(id);
  };

  const setActiveApiKey = (key: string) => {
    writeStorage(STORAGE_KEYS.apiKey, key);
    setActiveApiKeyState(key);
  };

  return { activeWalletId, activeApiKey, setActiveWalletId, setActiveApiKey };
}

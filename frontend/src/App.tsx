import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { clearStorage } from "./lib/context";
import { ApiKeysPage } from "./pages/ApiKeysPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DemoPage } from "./pages/DemoPage";
import { LedgerPage } from "./pages/LedgerPage";
import { WalletsPage } from "./pages/WalletsPage";

function useFreshSessionWipe(): void {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("fresh")) return;

    clearStorage();
    window.dispatchEvent(new Event("m2m-context-cleared"));

    url.searchParams.delete("fresh");
    const search = url.searchParams.toString();
    const next = `${url.pathname}${search ? `?${search}` : ""}${url.hash}`;
    if (typeof window.history?.replaceState === "function") {
      window.history.replaceState({}, "", next);
    }
  }, []);
}

export default function App() {
  useFreshSessionWipe();
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/wallets" element={<WalletsPage />} />
        <Route path="/api-keys" element={<ApiKeysPage />} />
        <Route path="/ledger" element={<LedgerPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

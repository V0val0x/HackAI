import { exec } from "node:child_process";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { StackStatus } from "./types.js";

const execAsync = promisify(exec);

// stackManager.ts is compiled to <repo>/desktop/dist-electron/stackManager.js,
// so two levels up from __dirname is the repo root in dev mode. In a packaged
// build the operator can pin it via M2M_REPO_ROOT.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT =
  process.env.M2M_REPO_ROOT && process.env.M2M_REPO_ROOT.length > 0
    ? process.env.M2M_REPO_ROOT
    : path.resolve(__dirname, "..", "..");
const SHELL_PATH = "/bin/zsh";
const FIXED_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";

function readAdminTokenFromEnvFile(): string {
  // Best-effort: parse repo-root .env so the desktop "Reset" button keeps
  // working when an operator has switched to a real LN backend (and therefore
  // disabled the loopback+stub bypass on /v1/admin/reset).
  try {
    const raw = readFileSync(path.join(REPO_ROOT, ".env"), "utf-8");
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (key !== "ADMIN_TOKEN") continue;
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value;
    }
  } catch {
    // .env missing or unreadable — fall back to empty / process env.
  }
  return "";
}

function resolveAdminToken(): string {
  const fromEnv = process.env.ADMIN_TOKEN;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  return readAdminTokenFromEnvFile();
}

type ExecResult = { ok: true; output: string } | { ok: false; output: string };

async function runCommand(cmd: string): Promise<ExecResult> {
  try {
    const { stdout, stderr } = await execAsync(cmd, {
      cwd: REPO_ROOT,
      shell: SHELL_PATH,
      env: { ...process.env, PATH: FIXED_PATH }
    });
    return { ok: true, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const err = error as Error & { stdout?: string; stderr?: string };
    const body = [err.message, err.stdout, err.stderr].filter(Boolean).join("\n").trim();
    return { ok: false, output: body || "command failed" };
  }
}

async function runCompose(args: string): Promise<ExecResult> {
  return runCommand(`docker compose ${args}`);
}

async function dockerPreflight(): Promise<ExecResult> {
  return runCommand("docker --version");
}

function parseRunningServices(psOutput: string): string[] {
  return psOutput
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

async function getRunningServices(): Promise<string[]> {
  const result = await runCompose("ps --services --status running");
  if (!result.ok) return [];
  return parseRunningServices(result.output);
}

function hasService(services: string[], name: string): boolean {
  return services.includes(name);
}

function checkUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const req = request(url, { method: "GET", timeout: 2000 }, (res) => {
      resolve((res.statusCode ?? 500) < 500);
    });
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
    req.end();
  });
}

async function waitForBackend(timeoutMs = 30000, intervalMs = 500): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await checkUrl("http://127.0.0.1:8000/health")) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

export async function startStack(
  options: { resetOnStart?: boolean } = {}
): Promise<{ ok: boolean; message: string }> {
  const preflight = await dockerPreflight();
  if (!preflight.ok) {
    return { ok: false, message: `Docker not available.\n${preflight.output}` };
  }

  const result = await runCompose("up --build -d");
  if (!result.ok) {
    return { ok: false, message: result.output };
  }

  const baseMessage = result.output || "Stack started";

  if (options.resetOnStart === false) {
    return { ok: true, message: baseMessage };
  }

  const backendReady = await waitForBackend();
  if (!backendReady) {
    return {
      ok: true,
      message: `${baseMessage}\n(reset skipped: backend health-check timed out)`
    };
  }

  const reset = await postReset();
  if (!reset.ok) {
    return {
      ok: true,
      message: `${baseMessage}\n(reset skipped: ${reset.body || `status ${reset.status}`})`
    };
  }
  return { ok: true, message: `${baseMessage}\nDemo data wiped on start.` };
}

export async function stopStack(): Promise<{ ok: boolean; message: string }> {
  const result = await runCompose("down");
  if (!result.ok) {
    return { ok: false, message: result.output };
  }
  return { ok: true, message: result.output || "Stack stopped" };
}

export async function fetchLogs(): Promise<string> {
  const preflight = await dockerPreflight();
  if (!preflight.ok) {
    return `Docker is unavailable.\n${preflight.output}`;
  }

  const result = await runCompose("logs --tail=120");
  if (!result.ok) {
    return `Unable to fetch logs.\n${result.output}`;
  }
  return result.output || "No logs yet.";
}

export async function fetchStatus(): Promise<StackStatus> {
  const preflight = await dockerPreflight();
  if (!preflight.ok) {
    return { db: "down", backend: "down", frontend: "down", running: false };
  }

  const services = await getRunningServices();
  const running = services.length > 0;

  if (!running) {
    return { db: "unknown", backend: "unknown", frontend: "unknown", running: false };
  }

  const [backendUp, frontendUp] = await Promise.all([
    checkUrl("http://127.0.0.1:8000/health"),
    checkUrl("http://127.0.0.1:5173")
  ]);

  return {
    db: hasService(services, "db") ? "healthy" : "starting",
    backend: backendUp ? "healthy" : hasService(services, "backend") ? "starting" : "down",
    frontend: frontendUp ? "healthy" : hasService(services, "frontend") ? "starting" : "down",
    running
  };
}

export async function openDemoRoute(): Promise<{ ok: boolean; message: string }> {
  const up = await checkUrl("http://127.0.0.1:5173/demo");
  if (!up) {
    return { ok: false, message: "Frontend demo route is unavailable. Start stack first." };
  }
  return { ok: true, message: "Demo is ready at /demo" };
}

function postReset(): Promise<{ ok: boolean; status: number; body: string }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const adminToken = resolveAdminToken();
  if (adminToken) {
    // Loopback+stub backends accept the request without a token (Phase 2),
    // but real LN backends still require X-Admin-Token. Send it whenever we
    // have one so the same desktop button works in both modes.
    headers["X-Admin-Token"] = adminToken;
  }

  return new Promise((resolve) => {
    const req = request(
      "http://127.0.0.1:8000/v1/admin/reset",
      { method: "POST", timeout: 5000, headers },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf-8");
          const status = res.statusCode ?? 500;
          resolve({ ok: status >= 200 && status < 300, status, body });
        });
      }
    );
    req.on("timeout", () => {
      req.destroy();
      resolve({ ok: false, status: 0, body: "request timed out" });
    });
    req.on("error", (err) => resolve({ ok: false, status: 0, body: err.message }));
    req.end();
  });
}

export async function resetDemo(): Promise<{ ok: boolean; message: string }> {
  const backendUp = await checkUrl("http://127.0.0.1:8000/health");
  if (!backendUp) {
    return { ok: false, message: "Backend is not reachable on :8000. Start stack first." };
  }
  const result = await postReset();
  if (!result.ok) {
    return { ok: false, message: `Reset failed (status ${result.status}): ${result.body}` };
  }
  return { ok: true, message: `Demo data cleared. ${result.body}` };
}

import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import { join } from "path";

const AUTH_DIR = ".wwebjs_auth";
const SESSION_DIR = join(AUTH_DIR, "session");
const PID_FILE = join(AUTH_DIR, "whatat.pid");

const STALE_LOCK_FILES = [
  "SingletonLock",
  "SingletonCookie",
  "SingletonSocket",
  "DevToolsActivePort",
  "lockfile",
];

export function ensureAuthDir(): void {
  mkdirSync(AUTH_DIR, { recursive: true });
}

export function clearStaleBrowserLocks(): void {
  for (const file of STALE_LOCK_FILES) {
    try {
      const path = join(SESSION_DIR, file);
      if (existsSync(path)) unlinkSync(path);
    } catch {
      // Profile may be genuinely in use.
    }
  }

  try {
    const defaultLock = join(SESSION_DIR, "Default", "lockfile");
    if (existsSync(defaultLock)) unlinkSync(defaultLock);
  } catch {
    // Ignore if locked.
  }
}

function isProcessRunning(pid: number): boolean {
  if (!pid || Number.isNaN(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function assertSingleInstance(): void {
  ensureAuthDir();
  if (!existsSync(PID_FILE)) return;

  const pid = Number(readFileSync(PID_FILE, "utf8").trim());
  if (isProcessRunning(pid) && pid !== process.pid) {
    throw new Error(
      `whatat is already running (PID ${pid}). Close the other instance first.`,
    );
  }

  try {
    unlinkSync(PID_FILE);
  } catch {
    // Stale lock file; continue.
  }
}

export function writeAppLock(): void {
  ensureAuthDir();
  writeFileSync(PID_FILE, String(process.pid), "utf8");
}

export function removeAppLock(): void {
  try {
    if (existsSync(PID_FILE)) unlinkSync(PID_FILE);
  } catch {
    // Best effort cleanup.
  }
}

export function isAlreadyRunningError(error: unknown): boolean {
  const message = String(error instanceof Error ? error.message : error).toLowerCase();
  return (
    message.includes("already running") ||
    message.includes("browser is already running") ||
    message.includes("user data directory is already in use") ||
    message.includes("profile appears to be in use")
  );
}

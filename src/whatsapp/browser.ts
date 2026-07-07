import { existsSync } from "fs";
import { platform } from "os";
import { join } from "path";

function candidatePaths(): string[] {
  const envPaths = [process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH].filter(
    (value): value is string => Boolean(value),
  );

  if (platform() === "win32") {
    const localAppData = process.env.LOCALAPPDATA ?? "";
    const programFiles = process.env.ProgramFiles ?? "C:\\Program Files";
    const programFilesX86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";

    return [
      ...envPaths,
      join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
      join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
      join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
      join(programFiles, "Chromium", "Application", "chrome.exe"),
    ];
  }

  if (platform() === "darwin") {
    return [
      ...envPaths,
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
  }

  return [
    ...envPaths,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium",
  ];
}

export async function resolveBrowserExecutable(): Promise<string | undefined> {
  for (const candidate of candidatePaths()) {
    if (existsSync(candidate)) return candidate;
  }

  try {
    const puppeteer = await import("puppeteer");
    const bundled = await puppeteer.executablePath();
    if (bundled && existsSync(bundled)) return bundled;
  } catch {
    // Puppeteer's downloaded browser is unavailable.
  }

  return undefined;
}

export function browserInstallHint(): string {
  if (platform() === "win32") {
    return "Install Google Chrome or Microsoft Edge, or set CHROME_PATH to your browser executable.";
  }
  return "Install Chrome/Chromium or set CHROME_PATH to your browser executable.";
}

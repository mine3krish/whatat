import sharp from "sharp";

export interface DecodedImage {
  pixels: Uint8Array;
  width: number;
  height: number;
  bytesPerRow: number;
}

export async function decodeImageBase64(
  base64: string,
  maxCellWidth: number,
): Promise<DecodedImage> {
  const input = Buffer.from(base64, "base64");
  const meta = await sharp(input).metadata();
  let width = meta.width ?? 1;
  let height = meta.height ?? 1;

  if (width > maxCellWidth) {
    height = Math.max(1, Math.round((height * maxCellWidth) / width));
    width = maxCellWidth;
  }

  const { data, info } = await sharp(input)
    .resize(width, height, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return {
    pixels: new Uint8Array(data),
    width: Math.max(1, info.width ?? width),
    height: Math.max(1, info.height ?? height),
    bytesPerRow: Math.max(4, (info.width ?? width) * 4),
  };
}

const QR_MARGIN = 4;

function qrModuleAt(
  modules: { size: number; get: (x: number, y: number) => boolean },
  x: number,
  y: number,
): boolean {
  const innerX = x - QR_MARGIN;
  const innerY = y - QR_MARGIN;
  if (innerX < 0 || innerY < 0 || innerX >= modules.size || innerY >= modules.size) {
    return false;
  }
  return modules.get(innerX, innerY);
}

export async function qrToPngBase64(data: string): Promise<string> {
  const QRCode = await import("qrcode");
  const buffer = await QRCode.toBuffer(data, {
    type: "png",
    errorCorrectionLevel: "L",
    margin: QR_MARGIN,
    width: 640,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
  return buffer.toString("base64");
}

export async function saveQrImage(data: string): Promise<string> {
  const { mkdirSync } = await import("fs");
  const { join } = await import("path");

  const authDir = ".wwebjs_auth";
  const filePath = join(authDir, "login-qr.png");
  mkdirSync(authDir, { recursive: true });

  const QRCode = await import("qrcode");
  await QRCode.toFile(filePath, data, {
    errorCorrectionLevel: "L",
    margin: QR_MARGIN,
    width: 720,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });

  return filePath;
}

export async function openQrInViewer(data: string): Promise<string> {
  const { spawn } = await import("child_process");
  const filePath = await saveQrImage(data);

  if (process.platform === "win32") {
    spawn("cmd.exe", ["/c", "start", "", filePath], {
      detached: true,
      stdio: "ignore",
    }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [filePath], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [filePath], { detached: true, stdio: "ignore" }).unref();
  }

  return filePath;
}

/** Block-character fallback: black modules on white background. */
export async function qrToLines(data: string): Promise<string[]> {
  const QRCode = await import("qrcode");
  const qr = QRCode.create(data, { errorCorrectionLevel: "L" });
  const { modules } = qr;
  const size = modules.size + QR_MARGIN * 2;
  const lines: string[] = [];

  for (let y = 0; y < size; y++) {
    let line = "";
    for (let x = 0; x < size; x++) {
      line += qrModuleAt(modules, x, y) ? "██" : "  ";
    }
    lines.push(line);
    lines.push(line);
  }

  return lines;
}

import { TextAttributes } from "@opentui/core";
import { createSignal, createEffect, For, Show } from "solid-js";
import { qrCode } from "../state/app-store.ts";
import { openQrInViewer, qrToLines, qrToPngBase64, saveQrImage } from "../utils/image.ts";
import { colors } from "../utils/theme.ts";
import { TerminalImage } from "./TerminalImage.tsx";

export function QrLogin() {
  const [pngData, setPngData] = createSignal<string | null>(null);
  const [lines, setLines] = createSignal<string[]>([]);
  const [useFallback, setUseFallback] = createSignal(false);
  const [updatedAt, setUpdatedAt] = createSignal<string>("");
  let openedViewer = false;

  createEffect(() => {
    const qr = qrCode();
    if (!qr) {
      setPngData(null);
      setLines([]);
      openedViewer = false;
      return;
    }

    void (async () => {
      setUpdatedAt(new Date().toLocaleTimeString());
      try {
        setPngData(await qrToPngBase64(qr));
        setUseFallback(false);
      } catch {
        setPngData(null);
        setUseFallback(true);
        setLines(await qrToLines(qr));
      }

      try {
        await saveQrImage(qr);
        if (!openedViewer) {
          await openQrInViewer(qr);
          openedViewer = true;
        }
      } catch {
        // Viewer is optional; terminal QR still shown.
      }
    })();
  });

  return (
    <box flexGrow={1} justifyContent="center" alignItems="center" backgroundColor={colors.bg}>
      <box
        flexDirection="column"
        alignItems="center"
        gap={1}
        padding={2}
        borderStyle="rounded"
        borderColor={colors.accent}
        backgroundColor={colors.panel}
      >
        <ascii_font font="block" text="whatat" color={colors.accent} />
        <text fg={colors.text}>Scan with WhatsApp to sign in</text>
        <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
          WhatsApp → Linked Devices → Link a Device
        </text>

        <Show
          when={pngData() && !useFallback()}
          fallback={
            <Show
              when={lines().length > 0}
              fallback={<text fg={colors.warning}>Generating QR code…</text>}
            >
              <box flexDirection="column" padding={1} backgroundColor={colors.qrBg}>
                <For each={lines()}>{(line) => <text fg={colors.qrFg}>{line}</text>}</For>
              </box>
            </Show>
          }
        >
          <box
            flexDirection="column"
            alignItems="center"
            padding={1}
            backgroundColor={colors.qrBg}
            borderStyle="single"
            borderColor={colors.border}
          >
            <TerminalImage data={pngData()!} maxWidth={42} square />
          </box>
        </Show>

        <Show when={updatedAt()}>
          <text attributes={TextAttributes.DIM} fg={colors.textDim}>
            QR updated {updatedAt()} · refreshes every ~20s
          </text>
        </Show>

        <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
          Also saved to .wwebjs_auth/login-qr.png · Ctrl+O to reopen
        </text>
        <text attributes={TextAttributes.DIM} fg={colors.textDim}>
          Session saved locally · Ctrl+C to quit
        </text>
      </box>
    </box>
  );
}

export async function reopenQrViewer(): Promise<boolean> {
  const qr = qrCode();
  if (!qr) return false;
  await openQrInViewer(qr);
  return true;
}

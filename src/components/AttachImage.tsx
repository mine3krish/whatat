import { TextAttributes } from "@opentui/core";
import { useKeyboard } from "@opentui/solid";
import { createSignal } from "solid-js";
import { selectedChatId, setActivePane, setOverlay, showToast } from "../state/app-store.ts";
import { colors } from "../utils/theme.ts";
import { whatsapp } from "../whatsapp/service.ts";

export function AttachImage() {
  const [path, setPath] = createSignal("");
  const [caption, setCaption] = createSignal("");
  const [field, setField] = createSignal<"path" | "caption">("path");

  useKeyboard((key) => {
    if (key.eventType === "release") return;
    if (key.name === "tab") {
      setField((current) => (current === "path" ? "caption" : "path"));
    }
  });

  async function send() {
    const filePath = path().trim().replace(/^["']|["']$/g, "");
    const chatId = selectedChatId();
    if (!filePath || !chatId) {
      showToast("Enter an image path first");
      return;
    }

    setOverlay("none");
    setActivePane("input");
    try {
      await whatsapp.sendImage(chatId, filePath, caption().trim() || undefined);
      showToast("Image sent");
    } catch {
      showToast("Could not send image (check the path)");
    }
  }

  return (
    <box
      position="absolute"
      top={3}
      left={6}
      right={6}
      flexDirection="column"
      gap={1}
      padding={1}
      borderStyle="rounded"
      borderColor={colors.accent}
      backgroundColor={colors.panelAlt}
      zIndex={120}
    >
      <text fg={colors.accent}>📎 Send an image</text>
      <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
        Full path to a local image · Tab to switch field · Enter to send · Esc to cancel
      </text>

      <box flexDirection="row" gap={1} alignItems="center">
        <text fg={colors.textMuted}>Path</text>
        <input
          flexGrow={1}
          focused={field() === "path"}
          placeholder="C:\\path\\to\\photo.png"
          value={path()}
          onInput={setPath}
          onSubmit={() => void send()}
          backgroundColor={colors.panel}
          textColor={colors.text}
          placeholderColor={colors.textDim}
        />
      </box>

      <box flexDirection="row" gap={1} alignItems="center">
        <text fg={colors.textMuted}>Cap.</text>
        <input
          flexGrow={1}
          focused={field() === "caption"}
          placeholder="Optional caption"
          value={caption()}
          onInput={setCaption}
          onSubmit={() => void send()}
          backgroundColor={colors.panel}
          textColor={colors.text}
          placeholderColor={colors.textDim}
        />
      </box>
    </box>
  );
}


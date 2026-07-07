import { TextAttributes } from "@opentui/core";
import { createSignal } from "solid-js";
import { setOverlay, showToast } from "../state/app-store.ts";
import { colors } from "../utils/theme.ts";
import { whatsapp } from "../whatsapp/service.ts";

export function StatusEditor() {
  const [value, setValue] = createSignal("");

  async function save() {
    const text = value().trim();
    try {
      await whatsapp.setStatus(text);
      showToast("Status updated");
      setOverlay("none");
    } catch {
      showToast("Could not update status");
    }
  }

  return (
    <box
      position="absolute"
      top={2}
      left={8}
      right={8}
      flexDirection="column"
      gap={1}
      padding={1}
      borderStyle="rounded"
      borderColor={colors.accent}
      backgroundColor={colors.panelAlt}
      zIndex={100}
    >
      <text fg={colors.accent}>Set your WhatsApp status</text>
      <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
        Emojis supported · Enter to save · Esc to cancel
      </text>
      <input
        focused
        placeholder="What's on your mind?"
        value={value()}
        onInput={setValue}
        onSubmit={() => void save()}
        maxLength={139}
        backgroundColor={colors.panel}
        textColor={colors.text}
        placeholderColor={colors.textDim}
      />
    </box>
  );
}

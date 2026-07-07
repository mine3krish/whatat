import { TextAttributes } from "@opentui/core";
import { createSignal, Show } from "solid-js";
import {
  activePane,
  overlay,
  selectedChatId,
  setActivePane,
  setOverlay,
  showToast,
} from "../state/app-store.ts";
import { QUICK_EMOJIS } from "../utils/emojis.ts";
import { colors } from "../utils/theme.ts";
import { whatsapp } from "../whatsapp/service.ts";

export function MessageInput() {
  const [draft, setDraft] = createSignal("");

  async function send() {
    const text = draft().trim();
    const chatId = selectedChatId();
    if (!text || !chatId) return;
    setDraft("");
    try {
      await whatsapp.sendMessage(chatId, text);
    } catch {
      showToast("Failed to send message");
    }
  }

  function insertEmoji(emoji: string) {
    setDraft((prev) => prev + emoji);
    setOverlay("none");
    setActivePane("input");
  }

  return (
    <box flexDirection="column" backgroundColor={colors.panel} borderStyle="single" borderColor={colors.border}>
      <Show when={overlay() === "emoji"}>
        <box
          flexDirection="column"
          paddingX={1}
          paddingY={0}
          backgroundColor={colors.panelAlt}
          borderStyle="single"
          borderColor={colors.border}
        >
          <text fg={colors.accent}>Quick emojis · Enter pick · Esc close</text>
          <select
            focused
            options={QUICK_EMOJIS.map((emoji) => ({
              name: emoji,
              description: "Insert emoji",
              value: emoji,
            }))}
            wrapSelection
            showSelectionIndicator
            onSelect={(_, option) => {
              if (option?.value) insertEmoji(String(option.value));
            }}
          />
        </box>
      </Show>

      <box flexDirection="row" alignItems="center" paddingX={1} paddingY={0} gap={1}>
        <text fg={colors.textMuted}>❯</text>
        <input
          flexGrow={1}
          focused={activePane() === "input" && overlay() === "none"}
          placeholder={
            selectedChatId()
              ? "Type a message…  Ctrl+E emojis  Ctrl+I image  Enter send"
              : "Select a chat first"
          }
          value={draft()}
          onInput={setDraft}
          onSubmit={() => void send()}
          backgroundColor={colors.panel}
          focusedBackgroundColor={colors.panelAlt}
          textColor={colors.text}
          placeholderColor={colors.textDim}
        />
        <text attributes={TextAttributes.DIM} fg={colors.textDim}>
          {activePane() === "input" ? "◉ input" : "○ input"}
        </text>
      </box>
    </box>
  );
}

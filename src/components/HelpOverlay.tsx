import { TextAttributes } from "@opentui/core";
import { For } from "solid-js";
import { setOverlay } from "../state/app-store.ts";
import { colors } from "../utils/theme.ts";

const HELP_LINES = [
  "Tab / Shift+Tab     Cycle sidebar → messages → input",
  "Ctrl+F              Search chats",
  "Ctrl+↑ / PgUp       Load older messages",
  "↑ ↓                 Move in chat list",
  "Enter               Open chat / send message / pick emoji",
  "Ctrl+E              Emoji picker",
  "Ctrl+I              Send an image (from file path)",
  "Ctrl+S              Set WhatsApp status",
  "Ctrl+R              Refresh chats",
  "Ctrl+L              Log out of WhatsApp",
  "?                   Toggle this help",
  "Esc                 Close overlay / back to sidebar",
  "Ctrl+O              Open login QR in image viewer",
  "Ctrl+C              Quit",
];

export function HelpOverlay() {
  return (
    <box
      position="absolute"
      top={1}
      left={4}
      right={4}
      flexDirection="column"
      gap={0}
      padding={1}
      borderStyle="double"
      borderColor={colors.accent}
      backgroundColor={colors.panelAlt}
      zIndex={100}
    >
      <text fg={colors.accent}>Keyboard shortcuts</text>
      <For each={HELP_LINES}>
        {(line) => (
          <text attributes={TextAttributes.DIM} fg={colors.text}>
            {line}
          </text>
        )}
      </For>
      <text fg={colors.textMuted}>Press ? or Esc to close</text>
    </box>
  );
}
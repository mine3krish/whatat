import { TextAttributes } from "@opentui/core";
import type { ScrollBoxRenderable } from "@opentui/core";
import { For, Show, createMemo } from "solid-js";
import {
  activePane,
  chatMessages,
  getPagination,
  loadingMessages,
  selectedChat,
  selectedChatId,
  setChatPagination,
  setMessages,
  showToast,
} from "../state/app-store.ts";
import { dayKey, formatDaySeparator } from "../utils/format.ts";
import { colors } from "../utils/theme.ts";
import { whatsapp } from "../whatsapp/service.ts";
import type { ChatMessage } from "../whatsapp/types.ts";
import { MessageBubble } from "./MessageBubble.tsx";

type Row =
  | { kind: "separator"; id: string; label: string }
  | { kind: "message"; id: string; message: ChatMessage };

export function MessagePanel() {
  let scrollRef: ScrollBoxRenderable | undefined;
  const chat = selectedChat;

  const rows = createMemo<Row[]>(() => {
    const list = chatMessages();
    const out: Row[] = [];
    let lastDay = "";
    for (const message of list) {
      const key = dayKey(message.timestamp);
      if (key !== lastDay) {
        lastDay = key;
        out.push({
          kind: "separator",
          id: `sep-${key}`,
          label: formatDaySeparator(message.timestamp),
        });
      }
      out.push({ kind: "message", id: message.id, message });
    }
    return out;
  });

  return (
    <box
      flexDirection="column"
      flexGrow={1}
      height="100%"
      minHeight={0}
      backgroundColor={colors.bg}
      borderStyle="single"
      borderColor={colors.border}
    >
      <box
        paddingX={1}
        paddingY={0}
        backgroundColor={colors.panelAlt}
        borderStyle="single"
        borderColor={colors.border}
        flexDirection="row"
        justifyContent="space-between"
      >
        <text fg={colors.text}>
          {chat()?.name ?? "Select a chat"}
          {chat()?.isGroup ? " (group)" : ""}
        </text>
        <text attributes={TextAttributes.DIM} fg={colors.textDim}>
          {activePane() === "messages" ? "◉ messages" : "○ messages"}
        </text>
      </box>

      <Show
        when={chat()}
        fallback={
          <box flexGrow={1} justifyContent="center" alignItems="center">
            <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
              Pick a conversation from the left
            </text>
          </box>
        }
      >
        <box flexDirection="column" flexGrow={1} minHeight={0}>
          <Show when={loadingMessages() && chatMessages().length === 0}>
            <box paddingX={1} paddingY={0}>
              <text fg={colors.textMuted}>Loading messages…</text>
            </box>
          </Show>

          <Show when={getPagination(selectedChatId() ?? "").hasMore}>
            <box
              paddingX={1}
              paddingY={0}
              backgroundColor={colors.panel}
              borderStyle="single"
              borderColor={colors.border}
            >
              <text fg={colors.accent}>
                {getPagination(selectedChatId() ?? "").loadingMore
                  ? "Loading older messages…"
                  : "Ctrl+↑ or PgUp · load older messages"}
              </text>
            </box>
          </Show>

          <Show when={!loadingMessages() && chatMessages().length === 0}>
            <box flexGrow={1} justifyContent="center" alignItems="center" padding={1}>
              <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
                No messages in this chat yet
              </text>
            </box>
          </Show>

          <Show when={chatMessages().length > 0}>
          <scrollbox
            ref={scrollRef}
            flexGrow={1}
            focused={activePane() === "messages"}
            stickyScroll
            stickyStart="bottom"
            scrollY
            viewportCulling={false}
            paddingX={1}
            paddingY={1}
            backgroundColor={colors.bg}
            contentOptions={{ flexDirection: "column", gap: 0 }}
          >
            <For each={rows()}>
              {(row) =>
                row.kind === "separator" ? (
                  <box justifyContent="center" alignItems="center" marginBottom={1}>
                    <box
                      paddingX={1}
                      backgroundColor={colors.panelAlt}
                      borderStyle="rounded"
                      borderColor={colors.border}
                    >
                      <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
                        {row.label}
                      </text>
                    </box>
                  </box>
                ) : (
                  <MessageBubble message={row.message} isGroup={chat()?.isGroup} />
                )
              }
            </For>
          </scrollbox>
          </Show>
        </box>
      </Show>
    </box>
  );
}

export async function loadOlderMessagesInPanel(): Promise<void> {
  const chatId = selectedChatId();
  if (!chatId) return;

  const page = getPagination(chatId);
  if (page.loadingMore || !page.hasMore) return;

  setChatPagination(chatId, { loadingMore: true });
  try {
    const nextLimit = page.limit + 40;
    const { messages, hasMore } = await whatsapp.loadMessages(chatId, nextLimit);
    setMessages(chatId, messages);
    setChatPagination(chatId, { limit: nextLimit, hasMore, loadingMore: false });
    if (!hasMore) showToast("Start of conversation");
  } catch {
    setChatPagination(chatId, { loadingMore: false });
    showToast("Could not load older messages");
  }
}

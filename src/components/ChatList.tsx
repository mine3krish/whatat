import { TextAttributes } from "@opentui/core";
import type { SelectOption } from "@opentui/core";
import { Show, createMemo } from "solid-js";
import {
  activePane,
  chatSearchQuery,
  filteredChats,
  selectedChatId,
  setActivePane,
  setChatSearchQuery,
  setSelectedChatId,
  sidebarMode,
} from "../state/app-store.ts";
import { formatChatPreview, formatTime } from "../utils/format.ts";
import { colors } from "../utils/theme.ts";
import { whatsapp } from "../whatsapp/service.ts";

export function ChatList() {
  const visibleChats = createMemo(() => filteredChats());

  const options = createMemo<SelectOption[]>(() =>
    visibleChats().map((chat) => ({
      name: chat.unreadCount > 0 ? `${chat.name} (${chat.unreadCount})` : chat.name,
      description: chat.lastMessage
        ? `${formatChatPreview(chat.lastMessage)} · ${formatTime(chat.lastTimestamp ?? 0)}`
        : chat.isGroup
          ? "Group"
          : "No messages yet",
      value: chat.id,
    })),
  );

  const selectedIndex = createMemo(() => {
    const id = selectedChatId();
    const list = visibleChats();
    if (!id || list.length === 0) return 0;
    const idx = list.findIndex((c) => c.id === id);
    return idx >= 0 ? idx : 0;
  });

  async function openChat(index: number, option: SelectOption | null) {
    const chatId = (option?.value as string | undefined) ?? visibleChats()[index]?.id;
    if (!chatId) return;
    setSelectedChatId(chatId);
    setActivePane("messages");
    await whatsapp.markChatRead(chatId);
  }

  return (
    <box
      flexDirection="column"
      width={32}
      minWidth={28}
      maxWidth={36}
      height="100%"
      minHeight={0}
      backgroundColor={colors.panel}
      borderStyle="single"
      borderColor={colors.border}
      title=" Chats "
      titleColor={colors.accent}
    >
      <box paddingX={1} paddingY={0} borderStyle="single" borderColor={colors.border}>
        <input
          flexGrow={1}
          focused={activePane() === "sidebar" && sidebarMode() === "search"}
          placeholder="Search chats…  Ctrl+F"
          value={chatSearchQuery()}
          onInput={setChatSearchQuery}
          onSubmit={() => {
            const first = visibleChats()[0];
            if (first) void openChat(0, { name: first.name, description: "", value: first.id });
          }}
          backgroundColor={colors.panelAlt}
          focusedBackgroundColor={colors.panelAlt}
          textColor={colors.text}
          placeholderColor={colors.textDim}
        />
      </box>

      <Show
        when={visibleChats().length > 0}
        fallback={
          <box padding={1} flexGrow={1} justifyContent="center" alignItems="center">
            <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
              {chatSearchQuery() ? "No matching chats" : "Loading chats…"}
            </text>
          </box>
        }
      >
        <select
          flexGrow={1}
          focused={activePane() === "sidebar" && sidebarMode() === "list"}
          options={options()}
          selectedIndex={selectedIndex()}
          backgroundColor={colors.panel}
          textColor={colors.text}
          focusedBackgroundColor={colors.panelAlt}
          focusedTextColor={colors.text}
          selectedBackgroundColor={colors.accentDim}
          selectedTextColor={colors.text}
          descriptionColor={colors.textDim}
          showDescription
          showSelectionIndicator
          wrapSelection
          onChange={(index, option) => {
            const id = (option?.value as string | undefined) ?? visibleChats()[index]?.id;
            if (id) setSelectedChatId(id);
          }}
          onSelect={(index, option) => void openChat(index, option)}
        />
      </Show>

      <box paddingX={1} paddingY={0} borderStyle="single" borderColor={colors.border}>
        <text attributes={TextAttributes.DIM} fg={colors.textDim}>
          Ctrl+F search · Tab to list · Enter open
        </text>
      </box>
    </box>
  );
}

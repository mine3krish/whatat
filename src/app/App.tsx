import { TextAttributes } from "@opentui/core";
import { useKeyboard } from "@opentui/solid";
import { createEffect, createSignal, on, onCleanup, onMount, Show } from "solid-js";
import { AttachImage } from "../components/AttachImage.tsx";
import { ChatList } from "../components/ChatList.tsx";
import { HelpOverlay } from "../components/HelpOverlay.tsx";
import { MessageInput } from "../components/MessageInput.tsx";
import { MessagePanel, loadOlderMessagesInPanel } from "../components/MessagePanel.tsx";
import { QrLogin, reopenQrViewer } from "../components/QrLogin.tsx";
import { StatusEditor } from "../components/StatusEditor.tsx";
import {
  activePane,
  appendMessage,
  chatMessages,
  connectionState,
  overlay,
  profile,
  patchMessage,
  selectedChatId,
  setActivePane,
  setChatPagination,
  setChats,
  setConnectionState,
  setLoadingMessages,
  setMessages,
  setOverlay,
  setProfile,
  setQrCode,
  setSelectedChatId,
  setSidebarMode,
  setStatusText,
  sidebarMode,
  showToast,
  toast,
  updateMessageAckGlobal,
} from "../state/app-store.ts";
import { formatClock } from "../utils/format.ts";
import { colors } from "../utils/theme.ts";
import { whatsapp } from "../whatsapp/service.ts";
import type { ChatSummary, ConnectionState, UserProfile } from "../whatsapp/types.ts";

const PANES = ["sidebar", "messages", "input"] as const;

function nextPane(delta: number) {
  const current = activePane();
  const idx = PANES.indexOf(current);
  const next = (idx + delta + PANES.length) % PANES.length;
  setActivePane(PANES[next]!);
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  idle: "starting",
  qr: "scan QR",
  connecting: "connecting",
  ready: "online",
  disconnected: "offline",
};

export function App() {
  const [clock, setClock] = createSignal(formatClock());

  onMount(() => {
    const timer = setInterval(() => setClock(formatClock()), 30_000);
    onCleanup(() => clearInterval(timer));

    void whatsapp.start();

    whatsapp.on("connection", (state: ConnectionState, payload?: unknown) => {
      setConnectionState(state);
      if (state === "qr" && typeof payload === "string") {
        setQrCode(payload);
      }
      if (state === "ready" && payload && typeof payload === "object") {
        setProfile(payload as ReturnType<typeof profile>);
        setQrCode(null);
        showToast("Connected to WhatsApp");
      }
      if (state === "disconnected") {
        showToast(`Disconnected: ${String(payload ?? "unknown")}`);
      }
    });

    whatsapp.on("chats", (list: ChatSummary[]) => {
      setChats(list);
      if (!selectedChatId() && list.length > 0) {
        setSelectedChatId(list[0]!.id);
      }
    });

    whatsapp.on("message", (message, chatId: string) => {
      appendMessage(chatId, message);
    });

    whatsapp.on("message_ack", (messageId: string, ack) => {
      updateMessageAckGlobal(messageId, ack);
    });

    whatsapp.on("message_enriched", (message, chatId: string) => {
      patchMessage(chatId, message);
    });

    whatsapp.on("status_updated", (text: string) => {
      setStatusText(text);
    });
  });

  let loadGeneration = 0;

  async function loadRemainingHistory(
    chatId: string,
    startLimit: number,
    isCurrent: () => boolean,
  ): Promise<void> {
    let limit = startLimit;
    let hasMore = true;

    while (hasMore && isCurrent()) {
      limit += 40;
      setChatPagination(chatId, { loadingMore: true });
      try {
        const { messages, hasMore: more } = await whatsapp.loadMessages(chatId, limit);
        if (!isCurrent()) return;
        setMessages(chatId, messages);
        setChatPagination(chatId, { limit, hasMore: more, loadingMore: false });
        hasMore = more;
      } catch {
        setChatPagination(chatId, { loadingMore: false });
        break;
      }
    }
  }

  createEffect(
    on([selectedChatId, connectionState], async ([chatId, state]) => {
      if (!chatId || state !== "ready") return;

      const gen = ++loadGeneration;
      const cached = chatMessages();
      if (cached.length === 0) setLoadingMessages(true);

      try {
        void whatsapp.primeGroupNames(chatId);
        const { messages: loaded, hasMore } = await whatsapp.loadMessages(chatId, 40);
        if (gen !== loadGeneration) return;

        setMessages(chatId, loaded);
        setChatPagination(chatId, { limit: 40, hasMore, loadingMore: false });
        void whatsapp.markChatRead(chatId);

        if (hasMore) {
          void loadRemainingHistory(chatId, 40, () => gen === loadGeneration);
        }
      } catch {
        if (gen === loadGeneration) showToast("Failed to load messages");
      } finally {
        if (gen === loadGeneration) setLoadingMessages(false);
      }
    }),
  );

  const isTyping = () =>
    (activePane() === "input" && overlay() === "none") ||
    (activePane() === "sidebar" && sidebarMode() === "search");

  useKeyboard((key) => {
    if (key.eventType === "release") return;

    const ctrl = key.ctrl || key.meta;

    if (ctrl && key.name === "c") return;

    if (overlay() === "status") {
      if (key.name === "escape") setOverlay("none");
      return;
    }

    if (overlay() === "attach") {
      if (key.name === "escape") {
        setOverlay("none");
        setActivePane("input");
      }
      return;
    }

    if (overlay() === "emoji") {
      if (key.name === "escape") {
        setOverlay("none");
        setActivePane("input");
      }
      return;
    }

    if (overlay() === "help") {
      if (key.name === "escape" || key.name === "?") setOverlay("none");
      return;
    }

    // Global Ctrl/meta shortcuts work everywhere, including while typing.
    if (ctrl && key.name === "e") {
      if (selectedChatId()) setOverlay("emoji");
      return;
    }

    if (ctrl && key.name === "s") {
      setOverlay("status");
      return;
    }

    if (ctrl && key.name === "i") {
      if (selectedChatId()) setOverlay("attach");
      return;
    }

    if (ctrl && key.name === "f") {
      setActivePane("sidebar");
      setSidebarMode("search");
      return;
    }

    if (ctrl && key.name === "r") {
      void whatsapp.refreshChats().then(() => showToast("Chats refreshed"));
      return;
    }

    if (ctrl && key.name === "l") {
      void whatsapp.logout().then(() => showToast("Logged out — scan QR to sign in"));
      return;
    }

    if (ctrl && key.name === "o" && connectionState() === "qr") {
      void reopenQrViewer().then((opened) => {
        showToast(opened ? "QR opened in image viewer" : "No QR available yet");
      });
      return;
    }

    if (
      activePane() === "messages" &&
      (key.name === "pageup" || (ctrl && key.name === "up"))
    ) {
      void loadOlderMessagesInPanel();
      return;
    }

    // Below here: keys that must not steal input while the user is typing.
    if (isTyping()) {
      if (key.name === "escape") {
        if (activePane() === "input") setActivePane("messages");
        else setSidebarMode("list");
        return;
      }
      if (key.name === "tab") {
        if (activePane() === "sidebar" && sidebarMode() === "search" && !key.shift) {
          setSidebarMode("list");
          return;
        }
        nextPane(key.shift ? -1 : 1);
        if (activePane() === "sidebar") setSidebarMode("list");
        return;
      }
      return;
    }

    if (key.name === "?") {
      setOverlay(overlay() === "help" ? "none" : "help");
      return;
    }

    if (key.name === "escape") {
      setActivePane("sidebar");
      setSidebarMode("list");
      return;
    }

    if (key.name === "tab") {
      nextPane(key.shift ? -1 : 1);
      if (activePane() === "sidebar") setSidebarMode("list");
      return;
    }
  });

  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={colors.bg}>
      <box
        flexDirection="row"
        justifyContent="space-between"
        paddingX={1}
        backgroundColor={colors.panelAlt}
        borderStyle="single"
        borderColor={colors.border}
      >
        <box flexDirection="row" gap={1}>
          <text fg={colors.accent}>whatat</text>
          <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
            terminal whatsapp
          </text>
        </box>

        <box flexDirection="row" gap={2}>
          <text fg={connectionState() === "ready" ? colors.statusOnline : colors.textMuted}>
            {connectionState() === "ready" ? "●" : "○"} {CONNECTION_LABELS[connectionState()]}
          </text>
          <Show when={profile()}>
            {(p: () => UserProfile) => <text fg={colors.text}>{p().pushname}</text>}
          </Show>
          <text attributes={TextAttributes.DIM} fg={colors.textDim}>
            {clock()}
          </text>
          <text attributes={TextAttributes.DIM} fg={colors.textDim}>
            ? help
          </text>
        </box>
      </box>

      <Show when={connectionState() === "ready"} fallback={<QrLogin />}>
        <box flexDirection="row" flexGrow={1} minHeight={0}>
          <ChatList />
          <box flexDirection="column" flexGrow={1} minWidth={0}>
            <MessagePanel />
            <MessageInput />
          </box>
        </box>
      </Show>

      <Show when={overlay() === "help"}>
        <HelpOverlay />
      </Show>
      <Show when={overlay() === "status"}>
        <StatusEditor />
      </Show>
      <Show when={overlay() === "attach"}>
        <AttachImage />
      </Show>

      <Show when={connectionState() !== "ready"}>
        <box paddingX={1} backgroundColor={colors.panel}>
          <text fg={colors.textMuted}>
            {connectionState() === "qr"
              ? "Waiting for QR scan…"
              : connectionState() === "connecting"
                ? "Connecting…"
                : "Starting WhatsApp client…"}
          </text>
        </box>
      </Show>
      <Show when={toast()}>
        {(message: () => string) => (
          <box
            position="absolute"
            top={3}
            right={2}
            paddingX={1}
            borderStyle="rounded"
            borderColor={colors.accent}
            backgroundColor={colors.panelAlt}
            zIndex={200}
          >
            <text fg={colors.text}>{message()}</text>
          </box>
        )}
      </Show>
    </box>
  );
}

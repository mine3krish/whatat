import { createSignal } from "solid-js";
import { createStore, produce } from "solid-js/store";
import type {
  ChatMessage,
  ChatPagination,
  ChatSummary,
  ConnectionState,
  UserProfile,
} from "../whatsapp/types.ts";

export type ActivePane = "sidebar" | "messages" | "input";
export type SidebarMode = "search" | "list";

export type Overlay = "none" | "help" | "status" | "emoji" | "attach";

export const [connectionState, setConnectionState] = createSignal<ConnectionState>("idle");
export const [qrCode, setQrCode] = createSignal<string | null>(null);
export const [profile, setProfile] = createSignal<UserProfile | null>(null);
export const [statusText, setStatusText] = createSignal("");
export const [chats, setChats] = createSignal<ChatSummary[]>([]);
export const [chatSearchQuery, setChatSearchQuery] = createSignal("");
export const [selectedChatId, setSelectedChatId] = createSignal<string | null>(null);
export const [messages, setMessages] = createStore<Record<string, ChatMessage[]>>({});
export const [pagination, setPagination] = createStore<Record<string, ChatPagination>>({});
export const [activePane, setActivePane] = createSignal<ActivePane>("sidebar");
export const [sidebarMode, setSidebarMode] = createSignal<SidebarMode>("list");
export const [overlay, setOverlay] = createSignal<Overlay>("none");
export const [toast, setToast] = createSignal<string | null>(null);
export const [loadingMessages, setLoadingMessages] = createSignal(false);

const DEFAULT_PAGE_SIZE = 40;

export function showToast(text: string, ms = 2500): void {
  setToast(text);
  setTimeout(() => setToast(null), ms);
}

export function filteredChats(): ChatSummary[] {
  const q = chatSearchQuery().trim().toLowerCase();
  const list = chats();
  if (!q) return list;
  return list.filter(
    (chat) =>
      chat.name.toLowerCase().includes(q) ||
      (chat.lastMessage?.toLowerCase().includes(q) ?? false),
  );
}

export function getPagination(chatId: string): ChatPagination {
  return (
    pagination[chatId] ?? {
      limit: DEFAULT_PAGE_SIZE,
      hasMore: true,
      loadingMore: false,
    }
  );
}

export function setChatPagination(chatId: string, patch: Partial<ChatPagination>): void {
  setPagination(chatId, { ...getPagination(chatId), ...patch });
}

export function patchMessage(chatId: string, message: ChatMessage): void {
  setMessages(
    produce((state) => {
      const list = state[chatId];
      if (!list) return;
      const idx = list.findIndex((m) => m.id === message.id);
      if (idx >= 0) list[idx] = { ...list[idx]!, ...message };
    }),
  );
}

export function appendMessage(chatId: string, message: ChatMessage): void {
  setMessages(
    produce((state) => {
      const list = state[chatId] ?? [];
      if (list.some((m) => m.id === message.id)) {
        const idx = list.findIndex((m) => m.id === message.id);
        if (idx >= 0) list[idx] = { ...list[idx]!, ...message };
        state[chatId] = [...list];
        return;
      }
      state[chatId] = [...list, message];
    }),
  );
}

export function prependMessages(chatId: string, older: ChatMessage[]): void {
  if (older.length === 0) return;
  setMessages(
    produce((state) => {
      const existing = state[chatId] ?? [];
      const ids = new Set(existing.map((m) => m.id));
      const merged = [...older.filter((m) => !ids.has(m.id)), ...existing];
      state[chatId] = merged.sort((a, b) => a.timestamp - b.timestamp);
    }),
  );
}

export function updateMessageAck(chatId: string, messageId: string, ack: ChatMessage["ack"]): void {
  setMessages(
    produce((state) => {
      const list = state[chatId];
      if (!list) return;
      const idx = list.findIndex((m) => m.id === messageId);
      if (idx >= 0) list[idx] = { ...list[idx]!, ack };
    }),
  );
}

export function updateMessageAckGlobal(messageId: string, ack: ChatMessage["ack"]): void {
  setMessages(
    produce((state) => {
      for (const chatId of Object.keys(state)) {
        const list = state[chatId];
        if (!list) continue;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) list[idx] = { ...list[idx]!, ack };
      }
    }),
  );
}

export function selectedChat(): ChatSummary | undefined {
  const id = selectedChatId();
  if (!id) return undefined;
  return chats().find((c) => c.id === id);
}

export function chatMessages(): ChatMessage[] {
  const id = selectedChatId();
  if (!id) return [];
  return messages[id] ?? [];
}

export { DEFAULT_PAGE_SIZE };

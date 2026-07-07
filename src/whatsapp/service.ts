import { EventEmitter } from "events";
import pkg from "whatsapp-web.js";
import type { Chat as ChatType, Message as MessageType } from "whatsapp-web.js";
import { formatMessageDisplay } from "../utils/message-content.ts";
import { browserInstallHint, resolveBrowserExecutable } from "./browser.ts";
import {
  assertSingleInstance,
  clearStaleBrowserLocks,
  isAlreadyRunningError,
  removeAppLock,
  writeAppLock,
} from "./session-lock.ts";
import type { ChatMessage, ChatSummary, ConnectionState, UserProfile } from "./types.ts";

const { Client, LocalAuth, MessageMedia } = pkg;

const AUTH_DATA_PATH = ".wwebjs_auth";
const MEDIA_TYPES = new Set(["image", "video", "sticker", "document", "audio", "ptt", "gif"]);

type MessageCtor = MessageType;
type ChatCtor = ChatType;

const contactNameCache = new Map<string, string>();

function phoneFromId(id: string | undefined): string {
  if (!id) return "";
  const num = id.split("@")[0] ?? id;
  return num.startsWith("+") ? num : `+${num}`;
}

function shortName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 24) return trimmed;
  return `${trimmed.slice(0, 23)}…`;
}

function mapMessage(msg: MessageCtor): ChatMessage {
  const rawData = (msg as unknown as { _data?: { notifyName?: string } })._data;
  const notifyName = rawData?.notifyName;

  const base: ChatMessage = {
    id: msg.id._serialized,
    body: msg.body ?? "",
    displayText: "",
    timestamp: msg.timestamp,
    fromMe: msg.fromMe,
    hasMedia: msg.hasMedia,
    ack: msg.ack as ChatMessage["ack"],
    type: msg.type,
    author: msg.author,
    duration: msg.duration ? Number(msg.duration) : undefined,
    isForwarded: msg.isForwarded,
    hasReaction: Boolean((msg as unknown as { hasReaction?: boolean }).hasReaction),
  };

  if (!base.fromMe && base.author) {
    const cached = contactNameCache.get(base.author);
    base.authorName = cached ?? (notifyName ? shortName(notifyName) : phoneFromId(base.author));
  }

  base.displayText = formatMessageDisplay(base);
  return base;
}

async function downloadMediaSafe(msg: MessageCtor): Promise<ChatMessage["media"] | undefined> {
  if (!msg.hasMedia && !MEDIA_TYPES.has(msg.type)) return undefined;

  try {
    const media = await msg.downloadMedia();
    if (!media?.data) return undefined;
    return {
      mimetype: media.mimetype,
      data: media.data,
      filename: media.filename ?? undefined,
    };
  } catch {
    return undefined;
  }
}

async function resolveQuoted(msg: MessageCtor, base: ChatMessage): Promise<void> {
  if (!(msg as unknown as { hasQuotedMsg?: boolean }).hasQuotedMsg) return;
  try {
    const quoted = await msg.getQuotedMessage();
    if (!quoted) return;
    const quotedBody = quoted.body?.trim() || messageTypeFallback(quoted.type);
    base.quotedText = shortName(quotedBody.replace(/\s+/g, " "));
    base.quotedAuthor = quoted.fromMe ? "You" : phoneFromId(quoted.author ?? quoted.from);
  } catch {
    // Quoted lookup can fail for old messages.
  }
}

function messageTypeFallback(type: string): string {
  if (type === "image") return "📷 Photo";
  if (type === "video") return "🎬 Video";
  if (type === "ptt") return "🎤 Voice message";
  if (type === "audio") return "🎵 Audio";
  if (type === "sticker") return "🎭 Sticker";
  if (type === "document") return "📎 Document";
  return "message";
}

async function resolveReactions(msg: MessageCtor, base: ChatMessage): Promise<void> {
  if (!base.hasReaction) return;
  try {
    const groups = await (msg as unknown as {
      getReactions: () => Promise<Array<{ aggregateEmoji?: string; id?: string }>>;
    }).getReactions();
    const emojis = groups
      .map((r) => r.aggregateEmoji ?? r.id ?? "")
      .filter((e): e is string => Boolean(e));
    if (emojis.length > 0) base.reactions = emojis.slice(0, 6);
  } catch {
    // Reactions unavailable.
  }
}

async function enrichMessage(msg: MessageCtor, base: ChatMessage): Promise<ChatMessage> {
  const media = await downloadMediaSafe(msg);
  if (media) {
    base.media = media;
    base.hasMedia = true;
  }
  await resolveQuoted(msg, base);
  await resolveReactions(msg, base);
  base.displayText = formatMessageDisplay(base);
  return base;
}

async function mapMessageWithMedia(msg: MessageCtor): Promise<ChatMessage> {
  return enrichMessage(msg, mapMessage(msg));
}

function mapMessagesLight(batch: MessageCtor[]): ChatMessage[] {
  return batch.map(mapMessage).sort((a, b) => a.timestamp - b.timestamp);
}

function messageChatId(msg: MessageCtor): string {
  return msg.fromMe ? msg.to : msg.from;
}

function mapChat(chat: ChatCtor): ChatSummary {
  return {
    id: chat.id._serialized,
    name: chat.name,
    unreadCount: chat.unreadCount,
    lastMessage: chat.lastMessage?.body,
    lastTimestamp: chat.timestamp,
    isGroup: chat.isGroup,
  };
}

function puppeteerOptions(executablePath: string) {
  return {
    headless: true,
    executablePath,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
    ],
  };
}

export class WhatsAppService extends EventEmitter {
  private client: InstanceType<typeof Client> | null = null;
  private ready = false;
  private starting = false;
  private retried = false;
  private shutdownRegistered = false;

  async start(): Promise<void> {
    if (this.client || this.starting) return;

    this.starting = true;
    try {
      assertSingleInstance();
      clearStaleBrowserLocks();
      writeAppLock();
      this.registerShutdownHandlers();

      const executablePath = await resolveBrowserExecutable();
      if (!executablePath) {
        removeAppLock();
        this.emit("connection", "disconnected" satisfies ConnectionState, browserInstallHint());
        return;
      }

      await this.launchClient(executablePath);
    } catch (error) {
      if (!this.retried && isAlreadyRunningError(error)) {
        this.retried = true;
        clearStaleBrowserLocks();
        const executablePath = await resolveBrowserExecutable();
        if (executablePath) {
          await this.launchClient(executablePath);
          return;
        }
      }

      removeAppLock();
      this.client = null;
      this.emit(
        "connection",
        "disconnected" satisfies ConnectionState,
        isAlreadyRunningError(error)
          ? "Browser profile is locked. Close other whatat/Chrome sessions, then run again."
          : String(error instanceof Error ? error.message : error),
      );
    } finally {
      this.starting = false;
    }
  }

  private registerShutdownHandlers(): void {
    if (this.shutdownRegistered) return;
    this.shutdownRegistered = true;

    const cleanup = () => {
      removeAppLock();
      void this.stop();
    };

    process.once("SIGINT", cleanup);
    process.once("SIGTERM", cleanup);
    process.once("exit", removeAppLock);
  }

  private bindClientEvents(): void {
    if (!this.client) return;

    this.client.on("qr", (qr: string) => {
      this.emit("connection", "qr" satisfies ConnectionState, qr);
    });

    this.client.on("authenticated", () => {
      this.emit("connection", "connecting" satisfies ConnectionState);
    });

    this.client.on("ready", async () => {
      this.ready = true;
      const info = this.client!.info;
      const profile: UserProfile = {
        pushname: info.pushname,
        wid: info.wid._serialized,
      };
      this.emit("connection", "ready" satisfies ConnectionState, profile);
      await this.refreshChats();
    });

    this.client.on("disconnected", (reason: string) => {
      this.ready = false;
      this.emit("connection", "disconnected" satisfies ConnectionState, reason);
    });

    this.client.on("message", async (msg: MessageCtor) => {
      const chatId = messageChatId(msg);
      const mapped = mapMessage(msg);
      this.emit("message", mapped, chatId);
      void enrichMessage(msg, mapped).then((enriched) => {
        this.emit("message_enriched", enriched, chatId);
      });
      await this.refreshChats();
    });

    this.client.on("message_ack", (msg: MessageCtor, ack: number) => {
      this.emit("message_ack", msg.id._serialized, ack as ChatMessage["ack"]);
    });

    this.client.on("message_create", async (msg: MessageCtor) => {
      if (!msg.fromMe) return;
      const chatId = messageChatId(msg);
      const mapped = mapMessage(msg);
      this.emit("message", mapped, chatId);
      void enrichMessage(msg, mapped).then((enriched) => {
        this.emit("message_enriched", enriched, chatId);
      });
      await this.refreshChats();
    });
  }

  private async launchClient(executablePath: string): Promise<void> {
    this.client = new Client({
      authStrategy: new LocalAuth({ dataPath: AUTH_DATA_PATH }),
      puppeteer: puppeteerOptions(executablePath),
    });

    this.bindClientEvents();
    this.emit("connection", "connecting" satisfies ConnectionState);

    try {
      await this.client.initialize();
    } catch (error) {
      try {
        await this.client.destroy();
      } catch {
        // Ignore cleanup errors.
      }
      this.client = null;
      this.ready = false;
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.client) {
      removeAppLock();
      return;
    }

    try {
      await this.client.destroy();
    } catch {
      // Browser may already be gone.
    }

    this.client = null;
    this.ready = false;
    removeAppLock();
  }

  async refreshChats(): Promise<ChatSummary[]> {
    if (!this.client || !this.ready) return [];
    const chats = await this.client.getChats();
    const summaries = chats
      .map(mapChat)
      .sort((a, b) => (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0));
    this.emit("chats", summaries);
    return summaries;
  }

  async loadMessages(
    chatId: string,
    limit = 40,
  ): Promise<{ messages: ChatMessage[]; hasMore: boolean; raw: MessageCtor[] }> {
    if (!this.client || !this.ready) return { messages: [], hasMore: false, raw: [] };

    const chat = await this.client.getChatById(chatId);
    const batch = await chat.fetchMessages({ limit: limit + 1 });
    const hasMore = batch.length > limit;
    const slice = hasMore ? batch.slice(batch.length - limit) : batch;
    const messages = mapMessagesLight(slice);

    void this.enrichMessages(chatId, slice);

    return { messages, hasMore, raw: slice };
  }

  private async enrichMessages(chatId: string, batch: MessageCtor[]): Promise<void> {
    for (const msg of batch) {
      if (!this.ready) return;
      try {
        const enriched = await enrichMessage(msg, mapMessage(msg));
        this.emit("message_enriched", enriched, chatId);
      } catch {
        // Skip messages that fail to enrich (media download, etc.).
      }
    }
  }

  async searchMessages(query: string, chatId?: string, limit = 20): Promise<ChatMessage[]> {
    if (!this.client || !this.ready || !query.trim()) return [];

    const options: { limit: number; chatId?: string } = { limit };
    if (chatId) options.chatId = chatId;

    const results = await this.client.searchMessages(query.trim(), options);
    const mapped = await Promise.all(results.map(mapMessageWithMedia));
    return mapped.sort((a, b) => b.timestamp - a.timestamp);
  }

  async sendMessage(chatId: string, text: string): Promise<ChatMessage | null> {
    if (!this.client || !this.ready) return null;
    const msg = await this.client.sendMessage(chatId, text);
    const mapped = mapMessage(msg);
    this.emit("message", mapped, chatId);
    await this.refreshChats();
    return mapped;
  }

  async sendImage(chatId: string, filePath: string, caption?: string): Promise<ChatMessage | null> {
    if (!this.client || !this.ready) return null;
    const media = MessageMedia.fromFilePath(filePath);
    const msg = await this.client.sendMessage(chatId, media, { caption });
    const mapped = await mapMessageWithMedia(msg);
    this.emit("message", mapped, chatId);
    await this.refreshChats();
    return mapped;
  }

  async setStatus(text: string): Promise<void> {
    if (!this.client || !this.ready) return;
    await this.client.setStatus(text);
    this.emit("status_updated", text);
  }

  async markChatRead(chatId: string): Promise<void> {
    if (!this.client || !this.ready) return;
    const chat = await this.client.getChatById(chatId);
    await chat.sendSeen();
    await this.refreshChats();
  }

  async primeGroupNames(chatId: string): Promise<void> {
    if (!this.client || !this.ready) return;
    try {
      const chat = await this.client.getChatById(chatId);
      if (!chat.isGroup) return;

      const participants = (chat as unknown as {
        participants?: Array<{ id: { _serialized: string } }>;
      }).participants;
      if (!participants) return;

      // Prime only a handful up front; the rest resolve lazily from notifyName.
      const pending = participants
        .map((p) => p.id._serialized)
        .filter((id) => !contactNameCache.has(id))
        .slice(0, 12);

      for (const id of pending) {
        try {
          const contact = await this.client.getContactById(id);
          const name = contact.name ?? contact.pushname ?? phoneFromId(id);
          contactNameCache.set(id, shortName(name));
        } catch {
          contactNameCache.set(id, phoneFromId(id));
        }
      }
    } catch {
      // Group metadata unavailable; fall back to notify names.
    }
  }

  async sendReaction(messageId: string, emoji: string): Promise<boolean> {
    if (!this.client || !this.ready) return false;
    try {
      await this.client.sendReaction(messageId, emoji);
      return true;
    } catch {
      return false;
    }
  }

  async logout(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.logout();
    } catch {
      // Ignore logout failures; session files may already be gone.
    }
    this.ready = false;
    this.emit("connection", "disconnected" satisfies ConnectionState, "Logged out");
  }

  isReady(): boolean {
    return this.ready;
  }
}

export const whatsapp = new WhatsAppService();

export type ConnectionState = "idle" | "qr" | "connecting" | "ready" | "disconnected";

export type MessageAck = -1 | 0 | 1 | 2 | 3 | 4;

export interface MediaPayload {
  mimetype: string;
  data: string;
  filename?: string;
}

export interface ChatMessage {
  id: string;
  body: string;
  displayText: string;
  timestamp: number;
  fromMe: boolean;
  hasMedia: boolean;
  media?: MediaPayload;
  ack: MessageAck;
  type: string;
  author?: string;
  authorName?: string;
  duration?: number;
  isForwarded?: boolean;
  hasReaction?: boolean;
  reactions?: string[];
  quotedText?: string;
  quotedAuthor?: string;
}

export interface ChatPagination {
  limit: number;
  hasMore: boolean;
  loadingMore: boolean;
}

export interface ChatSummary {
  id: string;
  name: string;
  unreadCount: number;
  lastMessage?: string;
  lastTimestamp?: number;
  isGroup: boolean;
}

export interface UserProfile {
  pushname: string;
  wid: string;
}

export interface SearchHit {
  message: ChatMessage;
  chatId: string;
  chatName: string;
}

import type { ChatMessage } from "../whatsapp/types.ts";

const TYPE_LABELS: Record<string, string> = {
  chat: "",
  audio: "🎵 Audio message",
  ptt: "🎤 Voice message",
  image: "📷 Photo",
  video: "🎬 Video",
  gif: "🎬 GIF",
  sticker: "🎭 Sticker",
  document: "📎 Document",
  location: "📍 Location",
  vcard: "👤 Contact",
  multi_vcard: "👥 Contacts",
  poll_creation: "📊 Poll",
  revoked: "🚫 This message was deleted",
  ciphertext: "🔒 Waiting for this message…",
  album: "🖼️ Album",
  order: "🛒 Order",
  product: "🏷️ Product",
  call_log: "📞 Call",
  groups_v4_invite: "🔗 Group invite",
  list: "📋 List message",
  list_response: "📋 List response",
  buttons_response: "🔘 Button response",
  template_button_reply: "🔘 Reply",
  reaction: "😀 Reaction",
  gp2: "ℹ️ Group update",
  e2e_notification: "🔐 Encryption notice",
  notification: "ℹ️ Notification",
  unknown: "❔ Unsupported message",
};

export function messageTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? `❔ ${type.replace(/_/g, " ")}`;
}

export function formatMessageDisplay(message: ChatMessage): string {
  const body = message.body?.trim() ?? "";
  const label = messageTypeLabel(message.type);

  if (message.type === "revoked") return label;
  if (message.type === "ciphertext") return label;
  if (body) return body;

  if (message.hasMedia) {
    if (message.media?.filename) return `${label}: ${message.media.filename}`;
    return label || "📎 Media";
  }

  if (label) return label;
  return "—";
}

export function canRenderInlineImage(message: ChatMessage): boolean {
  if (!message.media?.data || message.media.data.length < 16) return false;
  const mime = message.media.mimetype ?? "";
  return (
    mime.startsWith("image/") ||
    mime === "application/octet-stream" && message.type === "sticker"
  );
}

export function isVisualMedia(message: ChatMessage): boolean {
  return (
    canRenderInlineImage(message) ||
    message.type === "image" ||
    message.type === "sticker" ||
    (message.hasMedia && message.media?.mimetype.startsWith("image/"))
  );
}

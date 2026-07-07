export function formatTime(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatChatPreview(text: string, maxLen = 36): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1)}…`;
}

export function ackLabel(ack: number, fromMe: boolean): string {
  if (!fromMe) return "";
  switch (ack) {
    case -1:
      return " ✗";
    case 0:
      return " ◷";
    case 1:
      return " ✓";
    case 2:
      return " ✓✓";
    case 3:
    case 4:
      return " ✓✓";
    default:
      return "";
  }
}

export function ackColor(ack: number, fromMe: boolean): string {
  if (!fromMe) return "#8696a0";
  if (ack === -1) return "#ea4335";
  if (ack >= 3) return "#53bdeb";
  return "#8696a0";
}

export function mediaLabel(mimetype: string): string {
  if (mimetype.startsWith("image/")) return "📷 Photo";
  if (mimetype.startsWith("video/")) return "🎬 Video";
  if (mimetype.startsWith("audio/")) return "🎵 Audio";
  if (mimetype.startsWith("application/pdf")) return "📄 PDF";
  return "📎 Attachment";
}

const AUTHOR_COLORS = [
  "#53bdeb",
  "#25d366",
  "#fbbf24",
  "#f472b6",
  "#a78bfa",
  "#f59e0b",
  "#34d399",
  "#60a5fa",
];

export function authorColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AUTHOR_COLORS[hash % AUTHOR_COLORS.length]!;
}

export function dayKey(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function formatDaySeparator(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  if (sameDay) return "Today";

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();
  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

export function formatClock(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

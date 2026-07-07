import { TextAttributes } from "@opentui/core";
import { Show } from "solid-js";
import type { ChatMessage } from "../whatsapp/types.ts";
import {
  canRenderInlineImage,
  formatMessageDisplay,
  messageTypeLabel,
} from "../utils/message-content.ts";
import { ackColor, ackLabel, authorColor, formatTime } from "../utils/format.ts";
import { colors } from "../utils/theme.ts";
import { TerminalImage } from "./TerminalImage.tsx";

interface MessageBubbleProps {
  message: ChatMessage;
  isGroup?: boolean;
}

export function MessageBubble(props: MessageBubbleProps) {
  const isSent = () => props.message.fromMe;
  const display = () => formatMessageDisplay(props.message);
  const showImage = () => canRenderInlineImage(props.message);
  const typeLabel = () => messageTypeLabel(props.message.type);
  const caption = () => props.message.body?.trim() ?? "";
  const showSender = () =>
    !isSent() && props.isGroup && Boolean(props.message.authorName);

  return (
    <box
      flexDirection="column"
      alignItems={isSent() ? "flex-end" : "flex-start"}
      marginBottom={1}
      width="100%"
    >
      <box
        flexDirection="column"
        paddingX={1}
        paddingY={0}
        minWidth={12}
        maxWidth="85%"
        backgroundColor={isSent() ? colors.sentBubble : colors.receivedBubble}
        borderStyle="rounded"
      >
        <Show when={showSender()}>
          <text fg={authorColor(props.message.author ?? "")} attributes={TextAttributes.BOLD}>
            {props.message.authorName}
          </text>
        </Show>

        <Show when={props.message.isForwarded}>
          <text attributes={TextAttributes.DIM} fg={colors.textDim}>
            ↪ forwarded
          </text>
        </Show>

        <Show when={props.message.quotedText}>
          <box
            flexDirection="column"
            paddingX={1}
            marginBottom={0}
            backgroundColor={colors.panel}
            borderStyle="single"
            borderColor={colors.accent}
          >
            <text fg={colors.accent} attributes={TextAttributes.DIM}>
              {props.message.quotedAuthor ?? "reply"}
            </text>
            <text fg={colors.textMuted} attributes={TextAttributes.DIM}>
              {props.message.quotedText}
            </text>
          </box>
        </Show>

        <Show
          when={showImage() && props.message.media}
          fallback={
            <box flexDirection="column" gap={0}>
              <text wrapMode="word" fg={colors.text}>
                {display()}
              </text>
              <Show when={props.message.duration}>
                <text attributes={TextAttributes.DIM} fg={colors.textDim}>
                  {Math.round(props.message.duration ?? 0)}s
                </text>
              </Show>
            </box>
          }
        >
          <box flexDirection="column" gap={0}>
            <TerminalImage data={props.message.media!.data} maxWidth={34} />
            {caption() ? (
              <text wrapMode="word" fg={colors.text}>
                {caption()}
              </text>
            ) : (
              <text attributes={TextAttributes.DIM} fg={colors.textMuted}>
                {typeLabel()}
              </text>
            )}
          </box>
        </Show>

        <Show when={props.message.reactions && props.message.reactions.length > 0}>
          <box flexDirection="row" gap={0}>
            <text fg={colors.text}>{props.message.reactions!.join(" ")}</text>
          </box>
        </Show>

        <box flexDirection="row" justifyContent="flex-end" gap={1}>
          <text attributes={TextAttributes.DIM} fg={colors.textDim}>
            {formatTime(props.message.timestamp)}
          </text>
          <text fg={ackColor(props.message.ack, props.message.fromMe)}>
            {ackLabel(props.message.ack, props.message.fromMe)}
          </text>
        </box>
      </box>
    </box>
  );
}

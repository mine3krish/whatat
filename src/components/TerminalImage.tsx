import { FrameBufferRenderable } from "@opentui/core";
import { extend } from "@opentui/solid";
import { Show, createEffect, createSignal, on } from "solid-js";
import { decodeImageBase64, type DecodedImage } from "../utils/image.ts";

extend({ framebuffer: FrameBufferRenderable });

interface TerminalImageProps {
  data: string;
  maxWidth?: number;
  square?: boolean;
}

function clampSize(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return Math.round(value);
}

export function TerminalImage(props: TerminalImageProps) {
  let fb: FrameBufferRenderable | undefined;

  const limit = () => clampSize(props.maxWidth ?? 36, 36);
  const defaultHeight = () => (props.square ? limit() : clampSize(Math.round(limit() * 0.75), 27));

  const [ready, setReady] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const [bufferWidth, setBufferWidth] = createSignal(limit());
  const [bufferHeight, setBufferHeight] = createSignal(defaultHeight());
  const [decoded, setDecoded] = createSignal<DecodedImage | null>(null);

  function paint(target: FrameBufferRenderable, image: DecodedImage): void {
    const width = clampSize(image.width, limit());
    const height = clampSize(image.height, defaultHeight());
    target.frameBuffer.resize(width, height);
    target.frameBuffer.clear();
    target.frameBuffer.drawSuperSampleBuffer(
      0,
      0,
      image.pixels,
      image.pixels.length,
      "rgba8unorm",
      image.bytesPerRow,
    );
    target.requestRender();
  }

  createEffect(
    on(
      () => [props.data, limit(), props.square] as const,
      async ([data, widthLimit]) => {
        setReady(false);
        setFailed(false);
        setDecoded(null);

        if (!data || data.length < 16) {
          setFailed(true);
          return;
        }

        try {
          const image = await decodeImageBase64(data, widthLimit);
          const width = clampSize(image.width, widthLimit);
          const height = clampSize(image.height, props.square ? widthLimit : defaultHeight());

          setBufferWidth(width);
          setBufferHeight(height);
          setDecoded({ ...image, width, height });
          setReady(true);
        } catch {
          setFailed(true);
        }
      },
    ),
  );

  createEffect(() => {
    const image = decoded();
    if (!fb || !image || !ready()) return;
    try {
      paint(fb, image);
    } catch {
      setFailed(true);
      setReady(false);
    }
  });

  return (
    <Show when={ready() && !failed()} fallback={<text fg="#8696a0">[image]</text>}>
      <framebuffer
        ref={(el) => {
          fb = el;
          const image = decoded();
          if (image && ready()) {
            try {
              paint(el, image);
            } catch {
              setFailed(true);
              setReady(false);
            }
          }
        }}
        width={bufferWidth()}
        height={bufferHeight()}
        flexShrink={0}
      />
    </Show>
  );
}

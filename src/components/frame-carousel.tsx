import { BlossomCarousel } from "@blossom-carousel/react";
import "@blossom-carousel/react/style.css";

export type Frame = {
  src: string;
  alt: string;
  type?: "image" | "video";
  srcSet?: string;
  sizes?: string;
  /** Data URL of a blurred preview, shown behind the image until it loads (fades in when slow). */
  placeholder?: string;
};

/**
 * Horizontally scrolling row of cards that breaks out of the page container to the viewport edges.
 * The vertical padding only gives the hover shadow room, so it ignores the pointer. Each slide pads
 * its card by half the gap, so the gaps between cards still drag but the area above and below doesn't.
 */
export function FrameCarousel({ frames }: { frames: Frame[] }) {
  return (
    <BlossomCarousel className="pointer-events-none -my-10 ml-[calc(50%-50vw)] flex w-screen px-[calc(50vw-50%-0.375rem)] py-10 outline-none">
      {frames.map((frame) => (
        <div key={frame.src} className="pointer-events-auto shrink-0 px-1.5">
          <div
            className="bg-background-elevated outline-border-transparent aspect-video w-[calc(min(100vw,var(--breakpoint-sm))-4rem)] overflow-clip rounded-md bg-cover bg-center outline-[0.5px] transition-shadow duration-200 ease-out hover:shadow-[0_8px_32px_rgba(0,0,0,0.02)] motion-reduce:transition-none"
            style={
              frame.placeholder
                ? { backgroundImage: `url(${frame.placeholder})` }
                : undefined
            }
          >
            {frame.type === "video" ? (
              <video
                src={frame.src}
                aria-label={frame.alt}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="size-full object-cover"
              />
            ) : (
              <img
                src={frame.src}
                srcSet={frame.srcSet}
                sizes={frame.sizes}
                alt={frame.alt}
                loading="lazy"
                decoding="async"
                draggable={false}
                data-blur={frame.placeholder ? "" : undefined}
                className="size-full object-cover select-none"
              />
            )}
          </div>
        </div>
      ))}
    </BlossomCarousel>
  );
}

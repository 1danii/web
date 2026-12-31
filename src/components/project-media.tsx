import { useState } from "react";
import * as Lightbox from "@ramka/react/lightbox";

export type ProjectImage = {
  type: "image";
  id: string;
  src: string;
  srcSet: string;
  alt: string;
  width: number;
  height: number;
  /** Data URL of a blurred preview, shown behind the image until it loads. */
  placeholder: string;
};

export type ProjectVideo = {
  type: "video";
  id: string;
  src: string;
  /** First frame, shown until the video plays. */
  poster?: string;
  alt: string;
  width: number;
  height: number;
};

export type ProjectMediaItem = ProjectImage | ProjectVideo;

const mediaClass =
  "bg-background-elevated outline-border-transparent w-full rounded-lg outline-[0.5px] select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * Counter, close, arrows and caption. They fade out while the image is pulled down to dismiss;
 * a flick can close before the fade ends, so then they hide at once rather than freeze half-faded
 * in the close transition.
 */
const chromeClass =
  "visible opacity-100 transition-[opacity,visibility] duration-200 starting:opacity-0 group-data-pulling/content:invisible group-data-pulling/content:opacity-0 group-data-pull-dismissing/content:invisible group-data-pull-dismissing/content:opacity-0 group-data-pull-dismissing/content:transition-none";

const controlClass =
  "text-muted hover:text-foreground flex size-10 cursor-pointer items-center justify-center leading-none font-light transition-colors duration-200 ease-[ease] disabled:pointer-events-none disabled:opacity-50";

/**
 * A project's images and videos in a column. Images open a lightbox laid out like ramka's
 * editorial preset: counter and close on top, caption below, arrows at the sides on desktop.
 * Videos stay inline.
 */
export function ProjectMedia({
  title,
  media,
}: {
  /** Project name, used to name the lightbox for screen readers. */
  title: string;
  media: ProjectMediaItem[];
}) {
  const [lightbox] = useState(Lightbox.createHandle);
  const multiple = media.length > 1;

  return (
    <Lightbox.Root
      handle={lightbox}
      awaitImageDecode={false}
      onBeforeOpen={({ destination }) => syncVideo(destination, "open")}
      onBeforeClose={({ destination }) => {
        syncVideo(destination, "close");
      }}
    >
      <div className="flex flex-col gap-3">
        {media.map((item, index) =>
          item.type === "image" ? (
            <Lightbox.Trigger
              key={item.id}
              itemId={item.id}
              aria-label={`Open image: ${item.alt}`}
              className={`${mediaClass} block cursor-zoom-in overflow-clip bg-cover bg-center p-0`}
              style={{
                aspectRatio: `${item.width} / ${item.height}`,
                backgroundImage: `url(${item.placeholder})`,
              }}
            >
              {({ imageRef }) => (
                <img
                  ref={imageRef}
                  src={item.src}
                  srcSet={item.srcSet}
                  sizes="(min-width: 640px) 576px, calc(100vw - 4rem)"
                  alt={item.alt}
                  width={item.width}
                  height={item.height}
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  data-blur=""
                  className="block size-full object-cover"
                />
              )}
            </Lightbox.Trigger>
          ) : (
            <Lightbox.Trigger
              key={item.id}
              itemId={item.id}
              aria-label={`Open video: ${item.alt}`}
              className={`${mediaClass} block cursor-zoom-in overflow-clip p-0`}
              style={{ aspectRatio: `${item.width} / ${item.height}` }}
            >
              <video
                src={item.src}
                poster={item.poster}
                data-video={item.id}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="block size-full object-cover"
              />
            </Lightbox.Trigger>
          ),
        )}
      </div>

      <Lightbox.Portal>
        {/* `--lightbox-pull-progress` goes 0 → 1 while the image is pulled down; the snap
            variables exist only while a cancelled pull springs back. */}
        <Lightbox.Backdrop className="bg-background fixed inset-0 opacity-0 transition-opacity duration-(--lightbox-pull-snap-duration,var(--lightbox-vt-duration,360ms)) ease-(--lightbox-pull-snap-easing,var(--ease-out-quint)) data-open:opacity-[calc(1-var(--lightbox-pull-progress,0)*0.6)] data-pulling:transition-none data-open:starting:opacity-0" />
        {/* The backdrop closes on click, but the content covers it, so a click on the
            empty space around the image (not the image or a control) closes instead. */}
        <Lightbox.Content
          aria-label={`${title} images`}
          onClick={(event) => {
            if (
              !(event.target as Element).closest(
                "img, video, button, [data-caption]",
              )
            ) {
              lightbox.close();
            }
          }}
          className="group/content text-foreground ease-out-quint fixed inset-0 flex cursor-zoom-out flex-col overscroll-contain opacity-0 transition-opacity duration-(--lightbox-vt-duration,360ms) outline-none [--inset-bottom:calc(5rem+env(safe-area-inset-bottom,0px))] [--inset-top:calc(3.5rem+env(safe-area-inset-top,0px))] [--inset-x:1rem] data-open:opacity-100 md:[--inset-bottom:calc(5.5rem+env(safe-area-inset-bottom,0px))] md:[--inset-top:calc(4rem+env(safe-area-inset-top,0px))] md:[--inset-x:5rem] data-open:starting:opacity-0"
        >
          <Lightbox.Slides
            aria-label="Images"
            aria-roledescription="carousel"
            preload={2}
            className="min-h-0 flex-1 [scrollbar-width:none] gap-4 [&::-webkit-scrollbar]:hidden"
          >
            {media.map((item, i) => (
              <Lightbox.Slide
                key={item.id}
                className="box-border h-full min-w-full flex-[0_0_100%] px-(--inset-x) pt-(--inset-top) pb-(--inset-bottom)"
              >
                {/* Media sizes itself against the nearest size container, so the item is one. */}
                <Lightbox.Item
                  index={i}
                  itemId={item.id}
                  caption={item.alt}
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${media.length}`}
                  className="@container-size flex items-center justify-center"
                >
                  {/* Rounded on Media, the element that morphs; Media also sizes the image. */}
                  <Lightbox.Media
                    width={item.width}
                    height={item.height}
                    className="outline-border-transparent cursor-default overflow-clip rounded-lg outline-[0.5px]"
                  >
                    {item.type === "image" ? (
                      <img
                        src={item.src}
                        srcSet={item.srcSet}
                        sizes="100vw"
                        alt={item.alt}
                        width={item.width}
                        height={item.height}
                        loading="eager"
                        draggable={false}
                        className="select-none"
                      />
                    ) : (
                      <video
                        src={item.src}
                        poster={item.poster}
                        aria-label={item.alt}
                        data-video={item.id}
                        autoPlay
                        muted
                        loop
                        playsInline
                        className="select-none"
                      />
                    )}
                  </Lightbox.Media>
                </Lightbox.Item>
              </Lightbox.Slide>
            ))}
          </Lightbox.Slides>

          <div
            className={`${chromeClass} absolute inset-x-0 top-0 z-10 flex items-center justify-between px-6 pt-[calc(1.25rem+env(safe-area-inset-top,0px))]`}
          >
            {multiple ? (
              <Lightbox.Counter className="text-muted text-sm tabular-nums">
                {({ current, total }) => `${current} / ${total}`}
              </Lightbox.Counter>
            ) : (
              <span />
            )}
            <Lightbox.Close
              aria-label="Close"
              className={`${controlClass} -my-2 -mr-3.5 text-2xl`}
            >
              <span aria-hidden="true" className="mb-px block">
                ×
              </span>
            </Lightbox.Close>
          </div>

          {multiple && (
            <>
              <Lightbox.Previous
                aria-label="Previous image"
                className={`${chromeClass} ${controlClass} absolute top-[calc((100%+var(--inset-top)-var(--inset-bottom))/2)] left-6 z-10 -ml-3.5 hidden -translate-y-1/2 text-base md:flex`}
              >
                <span aria-hidden="true" className="mb-px block">
                  ←
                </span>
              </Lightbox.Previous>
              <Lightbox.Next
                aria-label="Next image"
                className={`${chromeClass} ${controlClass} absolute top-[calc((100%+var(--inset-top)-var(--inset-bottom))/2)] right-6 z-10 -mr-3.5 hidden -translate-y-1/2 text-base md:flex`}
              >
                <span aria-hidden="true" className="mb-px block">
                  →
                </span>
              </Lightbox.Next>
            </>
          )}

          <div
            className={`${chromeClass} pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))]`}
          >
            <Lightbox.Caption
              data-caption=""
              className="text-muted pointer-events-auto max-w-xl cursor-auto text-center text-sm leading-normal text-pretty"
            />
          </div>
        </Lightbox.Content>
      </Lightbox.Portal>
    </Lightbox.Root>
  );
}

/**
 * Keeps a video on the same frame across the morph: on open the lightbox copy jumps to where the
 * page copy is (waiting briefly for the seek, so the morph doesn't start from frame 0), and on
 * close the page copy jumps to where the lightbox left off.
 */
function syncVideo(destination: Element | null, phase: "open" | "close") {
  const opened =
    destination?.querySelector<HTMLVideoElement>("video[data-video]");
  if (!opened) return;
  const inline = [
    ...document.querySelectorAll<HTMLVideoElement>(
      `video[data-video="${opened.dataset.video}"]`,
    ),
  ].find((video) => video !== opened);
  if (!inline) return;
  if (phase === "close") {
    inline.currentTime = opened.currentTime;
    return;
  }
  opened.currentTime = inline.currentTime;
  return new Promise<void>((resolve) => {
    opened.addEventListener("seeked", () => resolve(), { once: true });
    setTimeout(resolve, 300);
  });
}

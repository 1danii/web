import { minimal } from "@/audio";
import { defineSound } from "@web-kits/audio";
import { cubicBezier } from "motion";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ProjectTag } from "./project-tag";
import { RoleTag } from "./role-tag";

/** A project as the carousel shows it: its first image or video and what the tags say. */
export type Project = {
  title: string;
  subtitle?: string;
  href: string;
  /** My part in the project, such as "Developer". */
  role?: string;
  src: string;
  srcSet: string;
  /** Plays in place of the image, which is then its poster. */
  video?: string;
  alt: string;
  /** Data URL of a blurred preview, shown behind the image until it loads. */
  placeholder: string;
};

const snapDuration = 600;
const snapEase = cubicBezier(0.23, 1, 0.32, 1); // ease-out-quint
const playSwitch = defineSound(minimal.tabSwitch);

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Moves a row of equal-width slides with a transform instead of scrolling, so every snap runs
 * our own tween (CSS can't change the timing of scroll snapping).
 *
 * - Drag (mouse, touch, pen) follows the pointer, rubber-bands past the ends, then snaps to the
 *   closest slide; a short drag still moves on when dragged a quarter of a slide or flicked. The
 *   click that ends a drag is swallowed.
 * - A horizontal wheel gesture (trackpad swipe) moves one slide. Its inertia events are ignored
 *   until they stop or a new swipe makes them rise again. Sideways wheel movement never reaches
 *   the browser, so a swipe over the carousel can't go back in history.
 * - Focusing a card snaps to it; the arrow keys move between cards.
 *
 * Returns the index of the slide snapped to (or being snapped to) and `goTo` to snap elsewhere.
 */
function useSnapCarousel(
  area: RefObject<HTMLElement | null>,
  track: RefObject<HTMLElement | null>,
  count: number,
) {
  const [index, setIndex] = useState(0);
  const goToRef = useRef<(index: number) => void>(() => {});

  useEffect(() => {
    const areaEl = area.current;
    const trackEl = track.current;
    if (!areaEl || !trackEl) return;

    let x = 0;
    let current = 0;
    let frame = 0;
    const slides = () => [...trackEl.children] as HTMLElement[];
    const step = () => slides()[0]?.offsetWidth ?? 0;
    const end = () => -(count - 1) * step();
    const render = () => {
      trackEl.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    const stop = () => cancelAnimationFrame(frame);

    const animateTo = (target: number) => {
      stop();
      const from = x;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce || from === target) {
        x = target;
        render();
        return;
      }
      const start = performance.now();
      const tick = (now: number) => {
        const progress = clamp((now - start) / snapDuration, 0, 1);
        x = from + (target - from) * snapEase(progress);
        render();
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    const goTo = (next: number) => {
      const target = clamp(next, 0, count - 1);
      if (target !== current) playSwitch();
      current = target;
      setIndex(current);
      animateTo(-current * step());
    };
    goToRef.current = goTo;

    /** Past either end the track moves a third as far as the pointer. */
    const rubberBand = (value: number) =>
      value > 0
        ? value / 3
        : value < end()
          ? end() + (value - end()) / 3
          : value;

    let drag: {
      id: number;
      startX: number;
      startTrack: number;
      startIndex: number;
      moved: boolean;
      samples: [time: number, x: number][];
    } | null = null;

    const swallowClick = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      // The arrow buttons aren't drag handles.
      if ((event.target as Element).closest("button")) return;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startTrack: x,
        startIndex: current,
        moved: false,
        samples: [[event.timeStamp, event.clientX]],
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dx) < 5) return;
        drag.moved = true;
        areaEl.setPointerCapture(event.pointerId);
        // Only a real drag stops a running snap; clicks leave it running.
        stop();
        drag.startTrack = x - dx;
      }
      x = rubberBand(drag.startTrack + dx);
      render();
      drag.samples.push([event.timeStamp, event.clientX]);
      // Keeps the last 100ms for the release velocity.
      while (
        drag.samples.length > 2 &&
        event.timeStamp - drag.samples[0][0] > 100
      )
        drag.samples.shift();
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, samples, startX, startIndex } = drag;
      drag = null;
      if (!moved) return;

      // The click that ends a drag would follow the card's link.
      areaEl.addEventListener("click", swallowClick, { capture: true });
      setTimeout(() =>
        areaEl.removeEventListener("click", swallowClick, { capture: true }),
      );

      const [t0, x0] = samples[0];
      const [t1, x1] = samples[samples.length - 1];
      const velocity =
        event.type === "pointercancel" ? 0 : (x1 - x0) / Math.max(1, t1 - t0);
      // A short drag that leaves the start slide closest still moves on when it went a quarter
      // of a slide or was flicked. The last sample, as a pointercancel may report no position.
      const dx = x1 - startX;
      const direction = dx < 0 ? 1 : -1;
      const closest = Math.round(-x / step());
      const far = Math.abs(dx) > step() / 4;
      const flicked =
        Math.abs(velocity) > 0.4 && Math.sign(velocity) === Math.sign(dx);
      goTo(
        closest === startIndex && (far || flicked)
          ? startIndex + direction
          : closest,
      );
    };

    let wheelLocked = false;
    let wheelSum = 0;
    let lastDelta = 0;
    let lastSwipe = 0;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaX === 0) return;
      // Cancelled, or a Mac trackpad swipe can go back in history. Chromium only lets the
      // first event of a gesture be cancelled and swipes often start mostly vertical, so those
      // are cancelled too and scroll the page here.
      event.preventDefault();
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) {
        const unit =
          event.deltaMode === WheelEvent.DOM_DELTA_LINE
            ? 16
            : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
              ? innerHeight
              : 1;
        window.scrollBy(0, event.deltaY * unit);
        return;
      }
      const delta = Math.abs(event.deltaX);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        wheelLocked = false;
        wheelSum = 0;
        lastDelta = 0;
      }, 150);
      // A new swipe during the last one's inertia: the deltas jump up again. Inertia wobbles a
      // little as it decays, so only a clear jump, a while after the last move, counts.
      if (
        wheelLocked &&
        delta > lastDelta * 2 &&
        delta > 20 &&
        event.timeStamp - lastSwipe > 300
      ) {
        wheelLocked = false;
        wheelSum = 0;
      }
      lastDelta = delta;
      if (wheelLocked) return;
      wheelSum += event.deltaX;
      if (Math.abs(wheelSum) > 10) {
        wheelLocked = true;
        lastSwipe = event.timeStamp;
        goTo(current + Math.sign(wheelSum));
      }
    };

    // Keyboard focus only: a mouse press focuses the card's link too.
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target as Element).matches(":focus-visible")) return;
      const slide = slides().findIndex((s) => s.contains(event.target as Node));
      if (slide >= 0 && slide !== current) goTo(slide);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const next = clamp(
        current + (event.key === "ArrowRight" ? 1 : -1),
        0,
        count - 1,
      );
      slides()
        [next]?.querySelector<HTMLElement>("a, [tabindex]")
        ?.focus({ preventScroll: true });
      goTo(next);
    };

    // Keeps the snapped slide in place when the slides change width.
    const resize = new ResizeObserver(() => {
      stop();
      x = -current * step();
      render();
    });
    resize.observe(trackEl);

    areaEl.addEventListener("pointerdown", onPointerDown);
    areaEl.addEventListener("pointermove", onPointerMove);
    areaEl.addEventListener("pointerup", onPointerUp);
    areaEl.addEventListener("pointercancel", onPointerUp);
    areaEl.addEventListener("wheel", onWheel, { passive: false });
    areaEl.addEventListener("focusin", onFocusIn);
    areaEl.addEventListener("keydown", onKeyDown);
    return () => {
      stop();
      clearTimeout(wheelTimer);
      resize.disconnect();
      areaEl.removeEventListener("pointerdown", onPointerDown);
      areaEl.removeEventListener("pointermove", onPointerMove);
      areaEl.removeEventListener("pointerup", onPointerUp);
      areaEl.removeEventListener("pointercancel", onPointerUp);
      areaEl.removeEventListener("wheel", onWheel);
      areaEl.removeEventListener("focusin", onFocusIn);
      areaEl.removeEventListener("keydown", onKeyDown);
    };
  }, [area, track, count]);

  return { index, goTo: (next: number) => goToRef.current(next) };
}

const arrowButton =
  "bg-gray-3 enabled:hover:bg-gray-4 flex size-6 cursor-pointer disabled:cursor-default items-center justify-center rounded text-sm leading-none font-normal transition-[background-color,opacity,scale] duration-150 ease-[ease,ease,var(--ease-out-quint)] enabled:active:scale-97 disabled:opacity-40";

/**
 * Row of column-wide cards running to the viewport edges, snapping one into the page column over
 * a gray fill that stays put. Below: the project's tag, its role and the arrows. Slides pad their
 * cards by half the gap, so the gaps drag too.
 */
export function Carousel({ projects }: { projects: Project[] }) {
  const area = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const { index, goTo } = useSnapCarousel(area, track, projects.length);
  const project = projects[index];

  return (
    <div
      ref={area}
      className="ml-[calc(50%-50vw)] w-screen touch-pan-y touch-pinch-zoom overflow-x-clip select-none"
    >
      <div className="isolate mx-auto w-[calc(min(100vw,var(--breakpoint-sm))-4rem)]">
        {/* As tall as a card, so the fill frames just the card. */}
        <div className="relative">
          <div ref={track} className="-mx-1.5 flex will-change-transform">
            {projects.map((p) => (
              <div key={p.href} className="shrink-0 px-1.5">
                <a
                  href={p.href}
                  draggable={false}
                  className="block w-[calc(min(100vw,var(--breakpoint-sm))-4rem)] rounded-md"
                >
                  <div
                    className="bg-background-elevated outline-border-transparent aspect-video overflow-clip rounded-md bg-cover bg-center outline-[0.5px]"
                    style={{ backgroundImage: `url(${p.placeholder})` }}
                  >
                    {p.video ? (
                      <video
                        src={p.video}
                        poster={p.src}
                        aria-label={p.alt}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        className="size-full object-cover"
                      />
                    ) : (
                      <img
                        src={p.src}
                        srcSet={p.srcSet}
                        // The page column.
                        sizes="(min-width: 640px) 576px, calc(100vw - 4rem)"
                        alt={p.alt}
                        decoding="async"
                        draggable={false}
                        data-blur=""
                        className="size-full object-cover"
                      />
                    )}
                  </div>
                </a>
              </div>
            ))}
          </div>
          {/* 4px out, with the cards' radius plus that, so the gap stays even round the corners. */}
          <div
            aria-hidden="true"
            className="bg-gray-3 pointer-events-none absolute -inset-1 -z-10 rounded-[calc(var(--radius-md)+--spacing(1))]"
          />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-x-1">
            {project && (
              <ProjectTag
                title={project.title}
                detail={project.subtitle}
                href={project.href}
                className="bg-foreground text-background"
              />
            )}
            <RoleTag role={project?.role} />
          </div>
          {/* Phones swipe instead. */}
          <div className="hidden gap-x-1 sm:flex">
            <button
              type="button"
              aria-label="Previous project"
              className={arrowButton}
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
            >
              <span aria-hidden="true" className="mb-px block">
                ←
              </span>
            </button>
            <button
              type="button"
              aria-label="Next project"
              className={arrowButton}
              disabled={index === projects.length - 1}
              onClick={() => goTo(index + 1)}
            >
              <span aria-hidden="true" className="mb-px block">
                →
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

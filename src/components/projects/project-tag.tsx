import { useAnimate } from "motion/react-mini";
import { useLayoutEffect, useRef, useState } from "react";

/**
 * Small tag, coloured by `className`, with an optional quieter `label` before the title and
 * `detail` after it. When the text changes, the width animates to fit and the old text slides
 * down and out as the new one slides down into place.
 */
export function ProjectTag({
  title,
  label,
  detail,
  href,
  className,
}: {
  title: string;
  label?: string;
  detail?: string;
  href?: string;
  className: string;
}) {
  const [scope, animate] = useAnimate<HTMLAnchorElement>();
  const entering = useRef<HTMLSpanElement>(null);
  const leavingRef = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState({ title, detail });
  const [leaving, setLeaving] = useState<typeof current | null>(null);

  // Adjusted during render, so the old and new texts mount together.
  if (title !== current.title || detail !== current.detail) {
    setLeaving(current);
    setCurrent({ title, detail });
  }

  // Before paint, so the tag never shows the new text at the old width.
  useLayoutEffect(() => {
    const tag = scope.current;
    // From the width showing now (maybe mid-animation) to the new text's (its span is w-max).
    const from = tag.offsetWidth;
    const to = entering.current!.offsetWidth;
    tag.style.width = `${to}px`;
    const leavingText = leavingRef.current;
    if (!leavingText) return;
    // Hidden from now on, so it doesn't flash back once its animation ends.
    leavingText.style.opacity = "0";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLeaving(null);
      return;
    }

    const ease = [0.165, 0.84, 0.44, 1] as const; // ease-out-quart
    const move = { duration: 0.4, ease };
    const text = { ...move, opacity: { duration: 0.25, ease } };
    animate(tag, { width: [`${from}px`, `${to}px`] }, move);
    animate(
      entering.current!,
      {
        transform: ["translateY(-16px)", "none"],
        opacity: [0, 1],
      },
      text,
    );
    animate(
      leavingText,
      {
        transform: ["none", "translateY(16px)"],
        opacity: [1, 0],
      },
      text,
      // Unless a newer text already replaced this one as the leaving text.
    ).then(() => leavingRef.current === leavingText && setLeaving(null));
  }, [current]);

  // Typed as a link, as TypeScript can't match one ref to both elements.
  const Tag = (href ? "a" : "span") as "a";
  const text = "block w-max px-2 py-1 whitespace-nowrap";
  const quiet = "opacity-60";
  const content = (value: typeof current) => (
    <>
      {label && <span className={quiet}>{label} </span>}
      {value.title}
      {value.detail && <span className={quiet}> {value.detail}</span>}
    </>
  );
  return (
    <Tag
      ref={scope}
      href={href}
      // The card links already carry the names and take focus.
      aria-hidden="true"
      tabIndex={href ? -1 : undefined}
      draggable={href ? false : undefined}
      className={`${className} relative block overflow-hidden rounded text-xs select-none ${href ? "transition-opacity duration-150 ease-[ease] hover:opacity-90" : "pointer-events-none"}`}
    >
      {/* Out of the flow, so the new title sets the height. */}
      {leaving !== null && (
        <span
          key={`${leaving.title}/${leaving.detail}`}
          ref={leavingRef}
          className={`absolute top-0 left-0 ${text}`}
        >
          {content(leaving)}
        </span>
      )}
      <span
        key={`${current.title}/${current.detail}`}
        ref={entering}
        className={text}
      >
        {content(current)}
      </span>
    </Tag>
  );
}

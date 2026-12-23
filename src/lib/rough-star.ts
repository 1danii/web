/** Shapes for the hand-drawn star: every call is a new random sketch of the same star. */
import { linearPath } from "roughjs/bin/renderer";
import type { OpSet, ResolvedOptions } from "roughjs/bin/core";

export type StarShape = {
  strokeWidth: number;
  /** Number of passes over the outline. */
  iterations: number;
  points: number;
  rotate: number;
};

/** rough-notation's own options (lib/render.js `getOptions`), one stroke per pass. */
const roughOptions = (seed: number) =>
  ({
    maxRandomnessOffset: 2,
    roughness: 1.5,
    bowing: 1,
    stroke: "#000",
    strokeWidth: 1.5,
    curveTightness: 0,
    curveFitting: 0.95,
    curveStepCount: 9,
    fillStyle: "hachure",
    fillWeight: -1,
    hachureAngle: -41,
    hachureGap: -1,
    dashOffset: -1,
    dashGap: -1,
    zigzagOffset: -1,
    combineNestedSvgPaths: false,
    disableMultiStroke: true,
    disableMultiStrokeFill: false,
    preserveVertices: false,
    fillShapeRoughnessGain: 0.8,
    seed,
  }) as ResolvedOptions;

const randomOptions = () => roughOptions(Math.floor(Math.random() * 2 ** 31));

function starPoints(
  size: number,
  count: number,
  rotate: number,
): [number, number][] {
  const c = size / 2;
  const outer = size / 2;
  const inner = outer * 0.45;
  const start = -Math.PI / 2 + (rotate * Math.PI) / 180;
  return Array.from({ length: count * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = start + (i * Math.PI) / count;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  });
}

/**
 * Joins rough.js ops into one unbroken stroke per pass, like the circle's ellipse: rough.js
 * starts every edge with a `move`, which would break the dash animation into separate subpaths.
 */
function toPath({ ops }: OpSet) {
  return ops
    .map(({ op, data }, i) =>
      op === "move"
        ? `${i ? "L" : "M"}${data[0]} ${data[1]}`
        : op === "lineTo"
          ? `L${data[0]} ${data[1]}`
          : `C${data[0]} ${data[1]}, ${data[2]} ${data[3]}, ${data[4]} ${data[5]}`,
    )
    .join(" ");
}

/** One outline per pass, in a `size` × `size` box. */
function sketch(size: number, { points, rotate, iterations }: StarShape) {
  const corners = starPoints(size, points, rotate);
  const options = randomOptions();
  return Array.from({ length: iterations }, () =>
    toPath(linearPath(corners, true, options)),
  );
}

function createPath() {
  return document.createElementNS("http://www.w3.org/2000/svg", "path");
}

/** Fills `group` with a new sketch and returns its outline paths. */
export function drawStar(group: SVGGElement, size: number, shape: StarShape) {
  const outlines = sketch(size, shape);

  const strokes = outlines.map((d) => {
    const path = createPath();
    path.setAttribute("d", d);
    path.setAttribute("stroke-width", `${shape.strokeWidth}`);
    return path;
  });

  const fill = createPath();
  fill.setAttribute("class", "rough-star-fill");
  fill.setAttribute("d", outlines.join(" "));

  group.replaceChildren(fill, ...strokes);
  return strokes;
}

type Point = [number, number];

/** Each eye is one marker stroke around its center, in a 160px box: rough.js wobbles too much at 16px. */
const eyeStrokes = {
  open: { width: 14, from: [0, -6], to: [0, 6] },
  blink: { width: 14, from: [-2, 0], to: [2, 0] },
  asleep: { width: 10, from: [-8, 0], to: [8, 0] },
} satisfies Record<string, { width: number; from: Point; to: Point }>;

export type Eyes = keyof typeof eyeStrokes;

/** Fills `group` with a new sketch of both eyes, in a 160px box. */
export function drawEyes(group: SVGGElement, eyes: Eyes) {
  const { width, from, to } = eyeStrokes[eyes];
  const options = randomOptions();
  group.replaceChildren(
    ...[61, 103].map((x) => {
      const line: Point[] = [from, to].map(([dx, dy]) => [x + dx, 84 + dy]);
      const path = createPath();
      path.setAttribute("d", toPath(linearPath(line, false, options)));
      path.setAttribute("stroke-width", `${width}`);
      return path;
    }),
  );
}

/** Degrees each z is turned by, so they don't look typed. */
const zTilts = [-8, 6, -5];

/** Redraws the z's in place, since replacing them would restart their CSS animation. */
export function drawZs(group: SVGGElement) {
  const offset = () => (Math.random() * 2 - 1) * 3;
  [...group.children].forEach((path, i) => {
    const angle = (zTilts[i] * Math.PI) / 180;
    const z = [
      [0, 0],
      [32, 0],
      [0, 38],
      [32, 38],
    ].map(([cornerX, cornerY]): Point => {
      const x = cornerX + offset();
      const y = cornerY + offset();
      return [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
      ];
    });
    path.setAttribute("d", toPath(linearPath(z, false, randomOptions())));
  });
}

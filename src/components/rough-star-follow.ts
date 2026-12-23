import { minimal } from "@/audio";
import { reduceMotion } from "@/lib/rough";
import {
  drawEyes,
  drawStar,
  drawZs,
  type Eyes,
  type StarShape,
} from "@/lib/rough-star";
import { defineSound } from "@web-kits/audio";

const playSwoosh = defineSound(minimal.swoosh);

/** Size in px while following. */
const followSize = 24;
/** Space in px between the cursor and the star. */
const gap = 16;

/** Spring: lower stiffness trails further behind, lower damping overshoots more. */
const stiffness = 150;
const damping = 20;

/** Times in ms. */
const redrawEvery = 150;
const blinkEvery = 4000;
const blinkDuration = 130;
const sleepAfter = 10_000;

type Spring = { value: number; velocity: number };

function step(spring: Spring, target: number, dt: number) {
  if (reduceMotion) {
    spring.value = target;
    return;
  }
  const force = stiffness * (target - spring.value) - damping * spring.velocity;
  spring.velocity += force * dt;
  spring.value += spring.velocity * dt;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Starts following on the first click, for the rest of the visit. `box` is the size the star is drawn at. */
export function followCursor(el: HTMLElement, box: number, shape: StarShape) {
  const spot = el.querySelector<SVGSVGElement>(":scope > svg")!;
  const follower = el.querySelector<HTMLElement>(".rough-star-follower")!;
  const star = follower.querySelector("g")!;
  const eyesGroup = follower.querySelector<SVGGElement>(".rough-star-eyes")!;
  follower.querySelector("svg")!.setAttribute("viewBox", `0 0 ${box} ${box}`);
  const zs = follower.querySelector<SVGGElement>(".rough-star-zs")!;
  const eyeUnit = box / 160;
  zs.setAttribute("transform", `scale(${eyeUnit})`);

  const pointer = { x: 0, y: 0 };
  const x: Spring = { value: 0, velocity: 0 };
  const y: Spring = { value: 0, velocity: 0 };
  const size: Spring = { value: 0, velocity: 0 };
  let lastFrame = 0;
  let lastSketch = 0;
  let lastActive = 0;
  let nextBlink = 0;
  let eyes: Eyes = "open";

  function target(now: number) {
    const half = followSize / 2;
    // Room for the z's at the top right.
    const room = eyes === "asleep" ? followSize : 0;
    const bob = reduceMotion ? 0 : Math.sin(now / 400) * 2;
    return {
      x: clamp(pointer.x + gap + half, half, innerWidth - half - room),
      y: clamp(pointer.y + gap + half + bob, half + room, innerHeight - half),
    };
  }

  function currentEyes(now: number): Eyes {
    if (now - lastActive > sleepAfter) return "asleep";
    if (reduceMotion || now < nextBlink) return "open";
    if (now < nextBlink + blinkDuration) return "blink";
    nextBlink = now + blinkEvery * (0.5 + Math.random());
    return "open";
  }

  function setEyes(next: Eyes) {
    eyes = next;
    drawEyes(eyesGroup, eyes);
    follower.toggleAttribute("data-asleep", eyes === "asleep");
  }

  function sketch() {
    drawStar(star, box, shape);
    drawZs(zs);
    drawEyes(eyesGroup, eyes);
  }

  function render() {
    const lean = clamp(x.velocity / 100, -15, 15);
    follower.style.transform = `translate(${x.value - followSize / 2}px, ${y.value - followSize / 2}px) rotate(${lean}deg) scale(${size.value / followSize})`;

    // Look towards the cursor, or straight ahead when asleep.
    const dx = eyes === "asleep" ? 0 : pointer.x - x.value;
    const dy = eyes === "asleep" ? 0 : pointer.y - y.value;
    const reach = Math.hypot(dx, dy) + 16;
    eyesGroup.setAttribute(
      "transform",
      `scale(${eyeUnit}) translate(${(dx / reach) * 9} ${(dy / reach) * 9})`,
    );
  }

  function frame(now: number) {
    // Capped, so a background tab doesn't come back with one huge step.
    const dt = Math.min((now - lastFrame) / 1000, 1 / 30);
    lastFrame = now;

    const to = target(now);
    step(x, to.x, dt);
    step(y, to.y, dt);
    step(size, followSize, dt);

    const nextEyes = currentEyes(now);
    if (nextEyes !== eyes) setEyes(nextEyes);

    // Calmer while asleep.
    const redraw = eyes === "asleep" ? redrawEvery * 3 : redrawEvery;
    if (!reduceMotion && now - lastSketch > redraw) {
      lastSketch = now;
      sketch();
    }
    render();
    requestAnimationFrame(frame);
  }

  function onActivity() {
    lastActive = performance.now();
  }

  function onPointer(event: PointerEvent) {
    // Browsers also send moves when only the page under the cursor changed.
    if (event.clientX === pointer.x && event.clientY === pointer.y) return;
    onActivity();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }

  function start(event: MouseEvent) {
    playSwoosh();
    const from = spot.getBoundingClientRect();
    x.value = from.x + from.width / 2;
    y.value = from.y + from.height / 2;
    size.value = box;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    lastFrame = lastSketch = lastActive = performance.now();
    nextBlink = lastFrame + blinkEvery;

    addEventListener("pointermove", onPointer);
    addEventListener("pointerdown", onPointer);
    addEventListener("keydown", onActivity);
    addEventListener("scroll", onActivity);

    el.toggleAttribute("data-following", true);
    follower.style.width = follower.style.height = `${followSize}px`;
    sketch();
    render();
    follower.showPopover();
    requestAnimationFrame(frame);
  }

  el.addEventListener("click", start, { once: true });
}

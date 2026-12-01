/**
 * The dial and the add-coffee screen are one page: two views stacked as one long surface, the
 * add-coffee view right under the dial (app/Home.tsx). Dragging the dial up lifts the surface to
 * add a coffee; dragging the add-coffee view down drops it back. Both drags work like a detent:
 * - the surface follows the finger, then gets harder to move as it nears the latch point;
 * - at the latch it snaps a few pixels further, as if the effort was done (haptic tick, the hint
 *   says "let go"); going back under the latch snaps it back the same way;
 * - letting go while latched, or flicking, sends it home; anything else springs back.
 * Everything moves live: no page load, no snapshot, the motion carries on from the finger.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";

export const ADD_COFFEE = "/add";
export const DIAL = "/";

/** Finger travel to reach the latch, as a share of the screen height. */
const TRAVEL = 0.34;
/** How far the surface has moved when the finger gets there (half: it gets harder on the way). */
const HOLD = 0.17;
/** The snap past the latch: the effort is done. */
const SNAP = 32;
const SNAP_MS = 190;
/** Past the latch the surface follows again, lightly held. */
const PAST = 0.45;
/** The finger has to come back this far under the latch before it lets go of it. */
const HYSTERESIS = 24;
/** A flick faster than this (px/ms), once the surface has moved a little, also sends it. */
const FLING = 0.55;
const FLING_MIN = 24;
/** Pixels before a press becomes a drag, so taps still reach buttons and markers. */
const SLOP = 6;

export type Direction = "up" | "down";

/** What the page holding both views does with the surface (app/Home.tsx). */
export interface Surface {
  /** The height of one view, in px. */
  height(): number;
  /** Follow the finger: the surface is `d` px away from rest, in `direction`. */
  place(direction: Direction, d: number): void;
  /** Let go short of the latch: back to rest. */
  springBack(direction: Direction): void;
  /** Send it: up to the add-coffee view, or down to the dial, from `d` px away from rest. */
  go(direction: Direction, d: number): void;
}

export const SurfaceContext = createContext<Surface | null>(null);

export function haptic(ms: number) {
  navigator.vibrate?.(ms);
}

/** Back-out easing: a quick snap that overshoots a little and settles. */
function snapEase(x: number) {
  const s = 1.7;
  const u = x - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

/** Sideways drags on the same zone turn the dial instead. */
export interface Turn {
  begin(): void;
  move(dx: number): void;
  end(): void;
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  axis: "turn" | "drag" | "none" | null;
  raw: number;
  d: number;
  latched: boolean;
  samples: { y: number; t: number }[];
}

/**
 * Drag the surface `up` (from the dial) or `down` (from the add-coffee view). Spread `zone` on the
 * element(s) that start the drag.
 */
export function useSurfaceDrag({ direction, turn }: { direction: Direction; turn?: Turn }) {
  const surface = useContext(SurfaceContext);
  const gesture = useRef<Gesture | null>(null);
  /** The snap past the latch, 0 → 1, animated. */
  const snap = useRef({ value: 0, from: 0, to: 0, start: 0, frame: 0 });
  const [latched, setLatched] = useState(false);
  const sign = direction === "up" ? -1 : 1;

  useEffect(() => {
    const s = snap.current;
    return () => cancelAnimationFrame(s.frame);
  }, []);

  /** Where the surface is for this much finger travel, before the snap. */
  function follow(raw: number, height: number, isLatched: boolean) {
    const travel = height * TRAVEL;
    const hold = height * HOLD;
    if (isLatched) return hold + (raw - travel) * PAST;
    const u = Math.min(raw / travel, 1);
    return hold * (1 - (1 - u) * (1 - u)); // eases out: harder and harder towards the latch
  }

  function render() {
    const g = gesture.current;
    if (!g || !surface) return;
    g.d = Math.max(0, follow(g.raw, surface.height(), g.latched) + SNAP * snap.current.value);
    surface.place(direction, g.d);
  }

  function animateSnap(to: 0 | 1) {
    const s = snap.current;
    cancelAnimationFrame(s.frame);
    Object.assign(s, { from: s.value, to, start: performance.now() });
    const step = (now: number) => {
      const x = Math.min(1, (now - s.start) / SNAP_MS);
      s.value = s.from + (s.to - s.from) * snapEase(x);
      render();
      if (x < 1) s.frame = requestAnimationFrame(step);
    };
    s.frame = requestAnimationFrame(step);
  }

  function settle() {
    cancelAnimationFrame(snap.current.frame);
    snap.current.value = snap.current.to = 0;
    setLatched(false);
  }

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      axis: null,
      raw: 0,
      d: 0,
      latched: false,
      samples: [{ y: e.clientY, t: e.timeStamp }],
    };
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || !surface) return;
    const dx = e.clientX - g.x;
    const along = sign * (e.clientY - g.y); // positive in the drag's direction
    if (g.axis === null) {
      if (Math.max(Math.abs(dx), Math.abs(along)) < SLOP) return;
      g.axis =
        Math.abs(along) > Math.abs(dx) ? (along > 0 ? "drag" : "none") : turn ? "turn" : "none";
      if (g.axis === "none") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      if (g.axis === "turn") turn?.begin();
    }
    if (g.axis === "turn") turn?.move(dx);
    if (g.axis !== "drag") return;

    g.raw = Math.max(0, along);
    g.samples.push({ y: e.clientY, t: e.timeStamp });
    while (g.samples.length > 2 && e.timeStamp - g.samples[0].t > 100) g.samples.shift();

    const travel = surface.height() * TRAVEL;
    const latch = g.latched ? g.raw > travel - HYSTERESIS : g.raw >= travel;
    if (latch !== g.latched) {
      g.latched = latch;
      setLatched(latch);
      haptic(latch ? 14 : 6);
      animateSnap(latch ? 1 : 0);
    }
    render();
  }

  function onPointerUp(e: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (g.axis === "turn") turn?.end();
    if (g.axis === "drag" && surface) {
      const first = g.samples[0];
      const speed = (sign * (e.clientY - first.y)) / Math.max(1, e.timeStamp - first.t);
      const send = g.latched || (speed > FLING && g.d > FLING_MIN);
      settle();
      if (send) {
        haptic(12);
        surface.go(direction, g.d);
      } else surface.springBack(direction);
    }
    // Keep the gesture until the click that follows a drag has been swallowed.
    setTimeout(() => (gesture.current = null), 0);
  }

  function onPointerCancel(e: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (g.axis === "turn") turn?.end();
    if (g.axis === "drag") {
      settle();
      surface?.springBack(direction);
    }
    gesture.current = null;
  }

  function onClickCapture(e: MouseEvent) {
    const axis = gesture.current?.axis;
    if (axis && axis !== "none") {
      e.stopPropagation();
      e.preventDefault();
    }
  }

  return {
    latched,
    /** Pointer handlers for what starts the drag. */
    zone: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture },
    /** The same without a drag (the hint, ✕, the keyboard): the surface moves from rest. */
    go(e?: MouseEvent) {
      if (!surface) return; // no page to move: let the link navigate
      e?.preventDefault();
      surface.go(direction, 0);
    },
  };
}

// The firefly's light-thread: the trail it lays behind it, and the geometry that turns a crossing
// of that trail into a closed loop. Pure functions of the run state; nothing here draws.
import { THREAD } from './config.js';

/**
 * Where segment AB crosses segment CD, as { x, y } or null when they do not cross. Touching at an
 * end point counts as no crossing, so two neighbouring segments never "cross".
 */
export function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax;
  const ry = by - ay;
  const sx = dx - cx;
  const sy = dy - cy;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const qx = cx - ax;
  const qy = cy - ay;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * ry - qy * rx) / denom;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
  return { x: ax + rx * t, y: ay + ry * t };
}

/** The unsigned area of a simple polygon given as [{ x, y }, ...]. */
export function polygonArea(points) {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    sum += (points[j].x + points[i].x) * (points[j].y - points[i].y);
  }
  return Math.abs(sum) / 2;
}

/** Even-odd test: is (x, y) inside the polygon? */
export function pointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i];
    const b = points[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The centre of mass of a polygon's vertices (good enough to place a popup). */
export function polygonCentre(points) {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / points.length, y: y / points.length };
}

/** Shortest distance from P to segment AB. */
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const len = vx * vx + vy * vy;
  let t = len === 0 ? 0 : ((px - ax) * vx + (py - ay) * vy) / len;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

/** How long and how old the thread may get right now: the Silk Spool stretches both. */
export function threadLimits(state) {
  const scale = state.spool > 0 ? THREAD.spoolLengthScale : 1;
  return { maxLength: THREAD.maxLength * scale, maxAge: THREAD.maxAge * scale };
}

/** Drop the whole thread (a death, a respawn, a cut by the Warden's arm). */
export function clearThread(state) {
  state.thread.length = 0;
  state.threadLength = 0;
}

/** Cut the thread at point `index`: everything older than it falls away. */
export function cutThreadAt(state, index) {
  state.thread.splice(0, index + 1);
  let length = 0;
  for (let i = 1; i < state.thread.length; i += 1) {
    length += Math.hypot(state.thread[i].x - state.thread[i - 1].x, state.thread[i].y - state.thread[i - 1].y);
  }
  state.threadLength = length;
}

/** Fade the oldest end: points past the age limit, then segments past the length limit. */
export function trimThread(state) {
  const { maxLength, maxAge } = threadLimits(state);
  const pts = state.thread;
  while (pts.length > 0 && state.time - pts[0].t > maxAge) dropOldest(state);
  while (pts.length > 1 && state.threadLength > maxLength) dropOldest(state);
}

function dropOldest(state) {
  const pts = state.thread;
  if (pts.length > 1) state.threadLength -= Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  pts.shift();
  if (pts.length < 2) state.threadLength = 0;
}

/**
 * Lay the thread up to the firefly at (x, y). When the newest segment crosses an older one and the
 * ring between them is big enough, that ring is a loop: the thread restarts from here and the loop
 * polygon is returned. Otherwise returns null.
 */
export function layThread(state, x, y) {
  const pts = state.thread;
  if (pts.length === 0) {
    pts.push({ x, y, t: state.time });
    return null;
  }
  const last = pts[pts.length - 1];
  const step = Math.hypot(x - last.x, y - last.y);
  if (step < THREAD.spacing) return null;
  // Newest crossing first: that is the loop the player just closed.
  for (let i = pts.length - 2 - THREAD.skipNewest; i >= 0; i -= 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const hit = segmentsCross(last.x, last.y, x, y, a.x, a.y, b.x, b.y);
    if (hit === null) continue;
    const polygon = [hit];
    for (let k = i + 1; k < pts.length; k += 1) polygon.push(pts[k]);
    if (polygon.length < 4 || polygonArea(polygon) < THREAD.minArea) continue;
    clearThread(state);
    pts.push({ x, y, t: state.time });
    return polygon;
  }
  pts.push({ x, y, t: state.time });
  state.threadLength += step;
  return null;
}

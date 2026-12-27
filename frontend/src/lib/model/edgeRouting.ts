import type { Position } from "@xyflow/react";

export interface RoutePoint {
  x: number;
  y: number;
}

export interface RouteRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const STUB_LENGTH = 22;
const CLEARANCE = 16;
const BEND_COST = 48;

function direction(position: Position): RoutePoint {
  switch (position) {
    case "left":
      return { x: -1, y: 0 };
    case "top":
      return { x: 0, y: -1 };
    case "bottom":
      return { x: 0, y: 1 };
    default:
      return { x: 1, y: 0 };
  }
}

function simplify(points: RoutePoint[]): RoutePoint[] {
  const unique = points.filter((point, i) => i === 0 || point.x !== points[i - 1].x || point.y !== points[i - 1].y);
  for (let i = 1; i < unique.length - 1; ) {
    const a = unique[i - 1];
    const b = unique[i];
    const c = unique[i + 1];
    if ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) unique.splice(i, 1);
    else i++;
  }
  return unique;
}

function intersectsObstacle(a: RoutePoint, b: RoutePoint, rect: RouteRect): boolean {
  const left = rect.x - CLEARANCE;
  const right = rect.x + rect.width + CLEARANCE;
  const top = rect.y - CLEARANCE;
  const bottom = rect.y + rect.height + CLEARANCE;
  if (a.y === b.y) return a.y > top && a.y < bottom && Math.max(Math.min(a.x, b.x), left) < Math.min(Math.max(a.x, b.x), right);
  if (a.x === b.x) return a.x > left && a.x < right && Math.max(Math.min(a.y, b.y), top) < Math.min(Math.max(a.y, b.y), bottom);
  return true;
}

function clear(points: RoutePoint[], obstacles: RouteRect[]): boolean {
  for (let i = 1; i < points.length; i++) {
    if (obstacles.some((rect) => intersectsObstacle(points[i - 1], points[i], rect))) return false;
  }
  return true;
}

function length(points: RoutePoint[]): number {
  return points.slice(1).reduce((sum, point, i) => sum + Math.abs(point.x - points[i].x) + Math.abs(point.y - points[i].y), 0);
}

/** Route an ER relationship around table cards using the shortest clear orthogonal path. */
export function routeRelationship(
  source: RoutePoint,
  target: RoutePoint,
  sourcePosition: Position,
  targetPosition: Position,
  obstacles: RouteRect[]
): RoutePoint[] | null {
  const sourceDir = direction(sourcePosition);
  const targetDir = direction(targetPosition);
  const start = { x: source.x + sourceDir.x * STUB_LENGTH, y: source.y + sourceDir.y * STUB_LENGTH };
  const end = { x: target.x + targetDir.x * STUB_LENGTH, y: target.y + targetDir.y * STUB_LENGTH };
  const validObstacles = obstacles.filter((rect) => rect.width > 0 && rect.height > 0);
  const xLanes = new Set([start.x, end.x, (start.x + end.x) / 2]);
  const yLanes = new Set([start.y, end.y, (start.y + end.y) / 2]);

  for (const rect of validObstacles) {
    xLanes.add(rect.x - CLEARANCE);
    xLanes.add(rect.x + rect.width + CLEARANCE);
    yLanes.add(rect.y - CLEARANCE);
    yLanes.add(rect.y + rect.height + CLEARANCE);
  }

  const candidates: RoutePoint[][] = [];
  const push = (points: RoutePoint[]) => {
    const route = simplify(points);
    if (clear(route, validObstacles)) candidates.push(route);
  };
  push([source, start, end, target]);
  for (const x of xLanes) push([source, start, { x, y: start.y }, { x, y: end.y }, end, target]);
  for (const y of yLanes) push([source, start, { x: start.x, y }, { x: end.x, y }, end, target]);

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const score = (route: RoutePoint[]) => length(route) + Math.max(0, route.length - 2) * BEND_COST;
    return score(a) - score(b);
  });
  return candidates[0];
}

export function orthogonalPath(points: RoutePoint[], radius = 8): string {
  if (points.length < 2) return "";
  let path = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const before = points[i - 1];
    const corner = points[i];
    const after = points[i + 1];
    const incoming = { x: Math.sign(corner.x - before.x), y: Math.sign(corner.y - before.y) };
    const outgoing = { x: Math.sign(after.x - corner.x), y: Math.sign(after.y - corner.y) };
    const r = Math.min(radius, Math.abs(corner.x - before.x) / 2 + Math.abs(corner.y - before.y) / 2, Math.abs(after.x - corner.x) / 2 + Math.abs(after.y - corner.y) / 2);
    const entry = { x: corner.x - incoming.x * r, y: corner.y - incoming.y * r };
    const exit = { x: corner.x + outgoing.x * r, y: corner.y + outgoing.y * r };
    path += ` L${entry.x},${entry.y} Q${corner.x},${corner.y} ${exit.x},${exit.y}`;
  }
  const last = points[points.length - 1];
  path += ` L${last.x},${last.y}`;
  return path;
}

export function pointAtPathMiddle(points: RoutePoint[]): RoutePoint {
  const total = length(points) / 2;
  let travelled = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const segmentLength = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (travelled + segmentLength >= total) {
      const t = segmentLength === 0 ? 0 : (total - travelled) / segmentLength;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    travelled += segmentLength;
  }
  return points[0];
}

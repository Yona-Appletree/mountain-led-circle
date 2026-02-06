import type { Point2D } from "../types/point";

export function distance(p1: Point2D, p2: Point2D): number {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  return Math.sqrt(dx * dx + dy * dy);
}

export function angle(p1: Point2D, p2: Point2D): number {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  return Math.atan2(dy, dx);
}

export function midpoint(p1: Point2D, p2: Point2D): Point2D {
  return [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
}

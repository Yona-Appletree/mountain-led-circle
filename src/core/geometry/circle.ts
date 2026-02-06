import type { Point2D } from "../types/point";

export interface Circle {
  center: Point2D;
  radius: number;
}

export function pointInCircle(point: Point2D, circle: Circle): boolean {
  const dx = point[0] - circle.center[0];
  const dy = point[1] - circle.center[1];
  const distanceSquared = dx * dx + dy * dy;
  return distanceSquared <= circle.radius * circle.radius;
}

export function pointOnCircle(
  point: Point2D,
  circle: Circle,
  tolerance: number = 0.001
): boolean {
  const dx = point[0] - circle.center[0];
  const dy = point[1] - circle.center[1];
  const distance = Math.sqrt(dx * dx + dy * dy);
  return Math.abs(distance - circle.radius) <= tolerance;
}

export function circleLineIntersection(
  circle: Circle,
  p1: Point2D,
  p2: Point2D
): Point2D[] {
  // Parametric line: p(t) = p1 + t * (p2 - p1), t in [0, 1]
  // Circle: (x - cx)^2 + (y - cy)^2 = r^2
  // Substitute and solve for t

  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const fx = p1[0] - circle.center[0];
  const fy = p1[1] - circle.center[1];

  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - circle.radius * circle.radius;

  const discriminant = b * b - 4 * a * c;

  if (discriminant < 0) {
    return []; // No intersection
  }

  const intersections: Point2D[] = [];

  if (discriminant === 0) {
    // Tangent (one intersection)
    const t = -b / (2 * a);
    if (t >= 0 && t <= 1) {
      intersections.push([p1[0] + t * dx, p1[1] + t * dy]);
    }
  } else {
    // Two intersections
    const sqrtDiscriminant = Math.sqrt(discriminant);
    const t1 = (-b - sqrtDiscriminant) / (2 * a);
    const t2 = (-b + sqrtDiscriminant) / (2 * a);

    if (t1 >= 0 && t1 <= 1) {
      intersections.push([p1[0] + t1 * dx, p1[1] + t1 * dy]);
    }
    if (t2 >= 0 && t2 <= 1) {
      intersections.push([p1[0] + t2 * dx, p1[1] + t2 * dy]);
    }
  }

  return intersections;
}

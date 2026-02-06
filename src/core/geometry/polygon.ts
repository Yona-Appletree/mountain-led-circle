import type { Point2D } from "../types/point";

export function centroid(polygon: Point2D[]): Point2D {
  if (polygon.length === 0) {
    return [0, 0];
  }

  if (polygon.length === 1) {
    return polygon[0];
  }

  let sumX = 0;
  let sumY = 0;

  for (const point of polygon) {
    sumX += point[0];
    sumY += point[1];
  }

  return [sumX / polygon.length, sumY / polygon.length];
}

export function area(polygon: Point2D[]): number {
  if (polygon.length < 3) {
    return 0;
  }

  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const j = (i + 1) % polygon.length;
    sum += polygon[i][0] * polygon[j][1];
    sum -= polygon[j][0] * polygon[i][1];
  }

  return Math.abs(sum / 2);
}

export function isConvex(polygon: Point2D[]): boolean {
  if (polygon.length < 3) {
    return false;
  }

  let sign = 0;
  for (let i = 0; i < polygon.length; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % polygon.length];
    const p3 = polygon[(i + 2) % polygon.length];

    const cross =
      (p2[0] - p1[0]) * (p3[1] - p1[1]) - (p2[1] - p1[1]) * (p3[0] - p1[0]);

    if (sign === 0) {
      sign = cross > 0 ? 1 : -1;
    } else if ((cross > 0 && sign < 0) || (cross < 0 && sign > 0)) {
      return false;
    }
  }

  return true;
}

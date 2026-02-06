import type { Point2D } from "../types/point";
import type { Circle } from "../geometry/circle";
import type { VoronoiCell } from "./compute";
import { circleLineIntersection, pointInCircle } from "../geometry/circle";

export interface ClippedCell {
  polygon: Point2D[];
  siteIndex: number;
}

/**
 * Clip Voronoi cells to circular boundary with optional extension beyond the boundary.
 */
export function clipCellsToCircle(
  cells: VoronoiCell[],
  circle: Circle,
  extensionAmount: number
): ClippedCell[] {
  const extendedRadius = circle.radius * (1 + extensionAmount);
  const extendedCircle: Circle = {
    center: circle.center,
    radius: extendedRadius,
  };

  return cells.map((cell) => ({
    polygon: clipPolygonToCircle(cell.polygon, extendedCircle),
    siteIndex: cell.siteIndex,
  }));
}

/**
 * Clip a polygon to a circle boundary.
 * Uses Sutherland-Hodgman style clipping algorithm.
 */
function clipPolygonToCircle(
  polygon: Point2D[],
  circle: Circle
): Point2D[] {
  if (polygon.length === 0) {
    return [];
  }

  if (polygon.length === 1) {
    // Single point - keep if inside circle
    return pointInCircle(polygon[0], circle) ? [polygon[0]] : [];
  }

  const clipped: Point2D[] = [];

  // Iterate through polygon edges
  for (let i = 0; i < polygon.length; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % polygon.length];

    const p1Inside = pointInCircle(p1, circle);
    const p2Inside = pointInCircle(p2, circle);

    if (p1Inside && p2Inside) {
      // Both points inside - keep p2
      clipped.push(p2);
    } else if (p1Inside && !p2Inside) {
      // p1 inside, p2 outside - add intersection point
      const intersections = circleLineIntersection(circle, p1, p2);
      if (intersections.length > 0) {
        // Use the intersection point closest to p2 (the one on the segment)
        clipped.push(intersections[0]);
      }
      // Don't add p2 (it's outside)
    } else if (!p1Inside && p2Inside) {
      // p1 outside, p2 inside - add intersection point and p2
      const intersections = circleLineIntersection(circle, p1, p2);
      if (intersections.length > 0) {
        clipped.push(intersections[0]);
      }
      clipped.push(p2);
    }
    // If both outside, skip (don't add anything)
  }

  // Remove duplicate consecutive points
  return removeDuplicatePoints(clipped);
}

/**
 * Remove duplicate consecutive points from a polygon.
 */
function removeDuplicatePoints(polygon: Point2D[]): Point2D[] {
  if (polygon.length <= 1) {
    return polygon;
  }

  const cleaned: Point2D[] = [polygon[0]];
  const tolerance = 1e-6;

  for (let i = 1; i < polygon.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    const curr = polygon[i];

    const dx = curr[0] - prev[0];
    const dy = curr[1] - prev[1];
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > tolerance) {
      cleaned.push(curr);
    }
  }

  // Check if first and last points are duplicates
  if (cleaned.length > 1) {
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    const dx = last[0] - first[0];
    const dy = last[1] - first[1];
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= tolerance) {
      cleaned.pop();
    }
  }

  return cleaned;
}

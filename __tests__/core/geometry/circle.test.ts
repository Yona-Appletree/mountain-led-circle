import { describe, it, expect } from "vitest";
import {
  pointInCircle,
  pointOnCircle,
  circleLineIntersection,
  type Circle,
} from "../../../src/core/geometry/circle";

describe("Circle utilities", () => {
  const circle: Circle = { center: [0, 0], radius: 1 };

  describe("pointInCircle", () => {
    it("should return true for point inside circle", () => {
      expect(pointInCircle([0.5, 0.5], circle)).toBe(true);
    });

    it("should return true for point on circle boundary", () => {
      expect(pointInCircle([1, 0], circle)).toBe(true);
    });

    it("should return false for point outside circle", () => {
      expect(pointInCircle([2, 0], circle)).toBe(false);
    });

    it("should handle center point", () => {
      expect(pointInCircle([0, 0], circle)).toBe(true);
    });
  });

  describe("pointOnCircle", () => {
    it("should return true for point on circle", () => {
      expect(pointOnCircle([1, 0], circle)).toBe(true);
      expect(pointOnCircle([0, 1], circle)).toBe(true);
    });

    it("should return false for point inside circle", () => {
      expect(pointOnCircle([0.5, 0], circle)).toBe(false);
    });

    it("should return false for point outside circle", () => {
      expect(pointOnCircle([2, 0], circle)).toBe(false);
    });

    it("should respect tolerance", () => {
      expect(pointOnCircle([1.001, 0], circle, 0.01)).toBe(true);
      expect(pointOnCircle([1.01, 0], circle, 0.001)).toBe(false);
    });
  });

  describe("circleLineIntersection", () => {
    it("should return two intersections for line through circle", () => {
      const intersections = circleLineIntersection(
        circle,
        [-2, 0],
        [2, 0]
      );
      expect(intersections).toHaveLength(2);
      expect(intersections[0][0]).toBeCloseTo(-1);
      expect(intersections[1][0]).toBeCloseTo(1);
    });

    it("should return one intersection for tangent line", () => {
      const intersections = circleLineIntersection(
        circle,
        [1, -1],
        [1, 1]
      );
      expect(intersections).toHaveLength(1);
      expect(intersections[0][0]).toBeCloseTo(1);
      expect(intersections[0][1]).toBeCloseTo(0);
    });

    it("should return empty array for line outside circle", () => {
      const intersections = circleLineIntersection(
        circle,
        [2, 2],
        [3, 3]
      );
      expect(intersections).toHaveLength(0);
    });

    it("should filter to line segment only", () => {
      // Line extends beyond circle, but segment doesn't intersect
      const intersections = circleLineIntersection(
        circle,
        [2, 0],
        [3, 0]
      );
      expect(intersections).toHaveLength(0);
    });

    it("should handle vertical line", () => {
      const intersections = circleLineIntersection(
        circle,
        [0, -2],
        [0, 2]
      );
      expect(intersections).toHaveLength(2);
      expect(intersections[0][1]).toBeCloseTo(-1);
      expect(intersections[1][1]).toBeCloseTo(1);
    });
  });
});

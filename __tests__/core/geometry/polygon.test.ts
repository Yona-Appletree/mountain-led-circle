import { describe, it, expect } from "vitest";
import { centroid, area, isConvex } from "../../../src/core/geometry/polygon";
import type { Point2D } from "../../../src/core/types/point";

describe("Polygon utilities", () => {
  describe("centroid", () => {
    it("should calculate centroid of square", () => {
      const square: Point2D[] = [
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
      ];
      const cent = centroid(square);
      expect(cent[0]).toBe(1);
      expect(cent[1]).toBe(1);
    });

    it("should calculate centroid of triangle", () => {
      const triangle: Point2D[] = [
        [0, 0],
        [3, 0],
        [0, 3],
      ];
      const cent = centroid(triangle);
      expect(cent[0]).toBeCloseTo(1);
      expect(cent[1]).toBeCloseTo(1);
    });

    it("should return point for single point", () => {
      const point: Point2D[] = [[5, 7]];
      const cent = centroid(point);
      expect(cent[0]).toBe(5);
      expect(cent[1]).toBe(7);
    });

    it("should return [0, 0] for empty polygon", () => {
      const empty: Point2D[] = [];
      const cent = centroid(empty);
      expect(cent[0]).toBe(0);
      expect(cent[1]).toBe(0);
    });
  });

  describe("area", () => {
    it("should calculate area of square", () => {
      const square: Point2D[] = [
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
      ];
      expect(area(square)).toBe(4);
    });

    it("should calculate area of triangle", () => {
      const triangle: Point2D[] = [
        [0, 0],
        [3, 0],
        [0, 3],
      ];
      expect(area(triangle)).toBeCloseTo(4.5);
    });

    it("should return 0 for less than 3 points", () => {
      expect(area([])).toBe(0);
      expect(area([[0, 0]])).toBe(0);
      expect(area([[0, 0], [1, 0]])).toBe(0);
    });

    it("should handle negative coordinates", () => {
      const square: Point2D[] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      expect(area(square)).toBe(4);
    });
  });

  describe("isConvex", () => {
    it("should return true for convex square", () => {
      const square: Point2D[] = [
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
      ];
      expect(isConvex(square)).toBe(true);
    });

    it("should return true for convex triangle", () => {
      const triangle: Point2D[] = [
        [0, 0],
        [3, 0],
        [0, 3],
      ];
      expect(isConvex(triangle)).toBe(true);
    });

    it("should return false for concave polygon", () => {
      const concave: Point2D[] = [
        [0, 0],
        [2, 0],
        [1, 1],
        [2, 2],
        [0, 2],
      ];
      expect(isConvex(concave)).toBe(false);
    });

    it("should return false for less than 3 points", () => {
      expect(isConvex([])).toBe(false);
      expect(isConvex([[0, 0]])).toBe(false);
      expect(isConvex([[0, 0], [1, 0]])).toBe(false);
    });
  });
});

import { describe, it, expect } from "vitest";
import { distance, angle, midpoint } from "../../../src/core/geometry/point";

describe("Point utilities", () => {
  describe("distance", () => {
    it("should calculate distance between two points", () => {
      const p1: [number, number] = [0, 0];
      const p2: [number, number] = [3, 4];
      expect(distance(p1, p2)).toBe(5);
    });

    it("should calculate distance for negative coordinates", () => {
      const p1: [number, number] = [-1, -1];
      const p2: [number, number] = [1, 1];
      expect(distance(p1, p2)).toBeCloseTo(2.828, 2);
    });

    it("should return 0 for same point", () => {
      const p: [number, number] = [5, 5];
      expect(distance(p, p)).toBe(0);
    });
  });

  describe("angle", () => {
    it("should calculate angle to right (0 radians)", () => {
      const p1: [number, number] = [0, 0];
      const p2: [number, number] = [1, 0];
      expect(angle(p1, p2)).toBeCloseTo(0);
    });

    it("should calculate angle upward (π/2 radians)", () => {
      const p1: [number, number] = [0, 0];
      const p2: [number, number] = [0, 1];
      expect(angle(p1, p2)).toBeCloseTo(Math.PI / 2);
    });

    it("should calculate angle to left (π radians)", () => {
      const p1: [number, number] = [0, 0];
      const p2: [number, number] = [-1, 0];
      expect(angle(p1, p2)).toBeCloseTo(Math.PI);
    });

    it("should calculate angle downward (-π/2 radians)", () => {
      const p1: [number, number] = [0, 0];
      const p2: [number, number] = [0, -1];
      expect(angle(p1, p2)).toBeCloseTo(-Math.PI / 2);
    });
  });

  describe("midpoint", () => {
    it("should calculate midpoint between two points", () => {
      const p1: [number, number] = [0, 0];
      const p2: [number, number] = [4, 6];
      const mid = midpoint(p1, p2);
      expect(mid[0]).toBe(2);
      expect(mid[1]).toBe(3);
    });

    it("should handle negative coordinates", () => {
      const p1: [number, number] = [-2, -4];
      const p2: [number, number] = [2, 4];
      const mid = midpoint(p1, p2);
      expect(mid[0]).toBe(0);
      expect(mid[1]).toBe(0);
    });
  });
});

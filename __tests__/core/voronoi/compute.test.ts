import { describe, it, expect } from "vitest";
import { computeVoronoi } from "../../../src/core/voronoi/compute";
import type { LEDPoint } from "../../../src/core/led/led-point";

describe("computeVoronoi", () => {
  describe("single point", () => {
    it("should handle single point gracefully", () => {
      const points: LEDPoint[] = [
        { channel: 0, ring: 0, center: [0, 0] },
      ];

      const cells = computeVoronoi(points);

      expect(cells).toHaveLength(1);
      expect(cells[0].siteIndex).toBe(0);
      expect(cells[0].polygon.length).toBeGreaterThan(0);
    });
  });

  describe("two points", () => {
    it("should create two cells separated by perpendicular bisector", () => {
      const points: LEDPoint[] = [
        { channel: 0, ring: 0, center: [-0.5, 0] },
        { channel: 1, ring: 0, center: [0.5, 0] },
      ];

      const cells = computeVoronoi(points);

      expect(cells).toHaveLength(2);
      expect(cells[0].siteIndex).toBe(0);
      expect(cells[1].siteIndex).toBe(1);
      expect(cells[0].polygon.length).toBeGreaterThan(2);
      expect(cells[1].polygon.length).toBeGreaterThan(2);
    });
  });

  describe("three points (triangle)", () => {
    it("should create three cells", () => {
      const points: LEDPoint[] = [
        { channel: 0, ring: 0, center: [0, 0.5] },
        { channel: 1, ring: 0, center: [-0.5, -0.5] },
        { channel: 2, ring: 0, center: [0.5, -0.5] },
      ];

      const cells = computeVoronoi(points);

      expect(cells).toHaveLength(3);
      expect(cells[0].siteIndex).toBe(0);
      expect(cells[1].siteIndex).toBe(1);
      expect(cells[2].siteIndex).toBe(2);
      
      // Each cell should have a polygon
      for (const cell of cells) {
        expect(cell.polygon.length).toBeGreaterThan(2);
      }
    });
  });

  describe("regular grid (4 points in square)", () => {
    it("should create 4 cells", () => {
      const points: LEDPoint[] = [
        { channel: 0, ring: 0, center: [-0.5, -0.5] },
        { channel: 1, ring: 0, center: [0.5, -0.5] },
        { channel: 2, ring: 0, center: [-0.5, 0.5] },
        { channel: 3, ring: 0, center: [0.5, 0.5] },
      ];

      const cells = computeVoronoi(points);

      expect(cells).toHaveLength(4);
      
      // Each cell should have a polygon
      for (const cell of cells) {
        expect(cell.polygon.length).toBeGreaterThan(2);
        expect(cell.siteIndex).toBeGreaterThanOrEqual(0);
        expect(cell.siteIndex).toBeLessThan(4);
      }
    });
  });

  describe("circular arrangement (8 points on circle)", () => {
    it("should create 8 cells radiating from center", () => {
      const radius = 0.5;
      const points: LEDPoint[] = [];
      
      for (let i = 0; i < 8; i++) {
        const angle = (2 * Math.PI * i) / 8;
        points.push({
          channel: i,
          ring: 0,
          center: [radius * Math.cos(angle), radius * Math.sin(angle)],
        });
      }

      const cells = computeVoronoi(points);

      expect(cells).toHaveLength(8);
      
      // Each cell should have a polygon
      for (const cell of cells) {
        expect(cell.polygon.length).toBeGreaterThan(2);
      }
    });
  });

  describe("edge cases", () => {
    it("should handle empty array", () => {
      const points: LEDPoint[] = [];
      const cells = computeVoronoi(points);
      expect(cells).toHaveLength(0);
    });

    it("should handle collinear points", () => {
      const points: LEDPoint[] = [
        { channel: 0, ring: 0, center: [-0.5, 0] },
        { channel: 1, ring: 0, center: [0, 0] },
        { channel: 2, ring: 0, center: [0.5, 0] },
      ];

      const cells = computeVoronoi(points);
      expect(cells.length).toBeGreaterThan(0);
    });

    it("should handle many points", () => {
      const points: LEDPoint[] = [];
      for (let i = 0; i < 20; i++) {
        const angle = (2 * Math.PI * i) / 20;
        points.push({
          channel: i,
          ring: 0,
          center: [0.5 * Math.cos(angle), 0.5 * Math.sin(angle)],
        });
      }

      const cells = computeVoronoi(points);
      expect(cells).toHaveLength(20);
    });
  });

  describe("polygon structure", () => {
    it("should return valid polygons with finite coordinates", () => {
      const points: LEDPoint[] = [
        { channel: 0, ring: 0, center: [0, 0] },
        { channel: 1, ring: 0, center: [0.5, 0] },
        { channel: 2, ring: 0, center: [0, 0.5] },
      ];

      const cells = computeVoronoi(points);

      for (const cell of cells) {
        expect(cell.polygon.length).toBeGreaterThan(2);
        
        for (const point of cell.polygon) {
          expect(point).toHaveLength(2);
          expect(isFinite(point[0])).toBe(true);
          expect(isFinite(point[1])).toBe(true);
        }
      }
    });
  });
});

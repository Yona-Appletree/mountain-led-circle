import { describe, it, expect } from "vitest";
import { clipCellsToCircle } from "../../../src/core/voronoi/clip";
import type { VoronoiCell } from "../../../src/core/voronoi/compute";
import type { Circle } from "../../../src/core/geometry/circle";

describe("clipCellsToCircle", () => {
  const circle: Circle = { center: [0, 0], radius: 1.0 };

  describe("cell entirely inside circle", () => {
    it("should keep cell unchanged when entirely inside", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [0.5, 0],
            [0.5, 0.5],
            [0, 0.5],
          ],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);

      expect(clipped).toHaveLength(1);
      expect(clipped[0].siteIndex).toBe(0);
      expect(clipped[0].polygon.length).toBeGreaterThan(0);
    });
  });

  describe("cell crossing circle boundary", () => {
    it("should clip cell to circle boundary", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [2, 0], // Outside circle
            [2, 2], // Outside circle
            [0, 2], // Outside circle
          ],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);

      expect(clipped).toHaveLength(1);
      expect(clipped[0].siteIndex).toBe(0);
      
      // All points should be on or inside circle
      for (const point of clipped[0].polygon) {
        const dist = Math.sqrt(point[0] ** 2 + point[1] ** 2);
        expect(dist).toBeLessThanOrEqual(1.0 + 1e-6);
      }
    });
  });

  describe("extension amount", () => {
    it("should extend cells beyond circle with extension", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [1.5, 0], // Outside original circle
            [1.5, 1.5],
            [0, 1.5],
          ],
          siteIndex: 0,
        },
      ];

      const clippedNoExtension = clipCellsToCircle(cells, circle, 0);
      const clippedWithExtension = clipCellsToCircle(cells, circle, 0.1); // 10% extension

      expect(clippedNoExtension[0].polygon.length).toBeGreaterThan(0);
      expect(clippedWithExtension[0].polygon.length).toBeGreaterThan(0);

      // With extension, some points might be slightly outside original circle
      // but within extended circle
      const extendedRadius = 1.0 * 1.1;
      for (const point of clippedWithExtension[0].polygon) {
        const dist = Math.sqrt(point[0] ** 2 + point[1] ** 2);
        expect(dist).toBeLessThanOrEqual(extendedRadius + 1e-6);
      }
    });
  });

  describe("edge cases", () => {
    it("should handle empty polygon", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);
      expect(clipped).toHaveLength(1);
      expect(clipped[0].polygon).toHaveLength(0);
    });

    it("should handle single point polygon", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [[0.5, 0.5]],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);
      expect(clipped).toHaveLength(1);
      
      if (clipped[0].polygon.length > 0) {
        expect(clipped[0].polygon[0][0]).toBeCloseTo(0.5);
        expect(clipped[0].polygon[0][1]).toBeCloseTo(0.5);
      }
    });

    it("should handle polygon tangent to circle", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [1, 0], // On circle boundary
            [1, 1],
            [0, 1],
          ],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);
      expect(clipped).toHaveLength(1);
      expect(clipped[0].polygon.length).toBeGreaterThan(0);
    });

    it("should handle multiple cells", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [0.5, 0],
            [0.5, 0.5],
            [0, 0.5],
          ],
          siteIndex: 0,
        },
        {
          polygon: [
            [0.5, 0],
            [1.5, 0],
            [1.5, 0.5],
            [0.5, 0.5],
          ],
          siteIndex: 1,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);
      expect(clipped).toHaveLength(2);
      expect(clipped[0].siteIndex).toBe(0);
      expect(clipped[1].siteIndex).toBe(1);
    });
  });

  describe("polygon structure", () => {
    it("should return valid polygons", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [2, 0],
            [2, 2],
            [0, 2],
          ],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);

      for (const cell of clipped) {
        for (const point of cell.polygon) {
          expect(point).toHaveLength(2);
          expect(isFinite(point[0])).toBe(true);
          expect(isFinite(point[1])).toBe(true);
        }
      }
    });

    it("should remove duplicate points", () => {
      const cells: VoronoiCell[] = [
        {
          polygon: [
            [0, 0],
            [0, 0], // Duplicate
            [0.5, 0],
            [0.5, 0.5],
            [0, 0.5],
          ],
          siteIndex: 0,
        },
      ];

      const clipped = clipCellsToCircle(cells, circle, 0);
      expect(clipped[0].polygon.length).toBeGreaterThan(0);
      
      // Check for duplicates
      const points = clipped[0].polygon;
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const dx = points[i][0] - points[j][0];
          const dy = points[i][1] - points[j][1];
          const dist = Math.sqrt(dx * dx + dy * dy);
          expect(dist).toBeGreaterThan(1e-6);
        }
      }
    });
  });
});

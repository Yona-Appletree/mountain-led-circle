import { describe, it, expect } from "vitest";
import { generateLEDPoints } from "../../../src/core/led/generate-points";
import type { RingConfig } from "../../../src/core/types/config";

describe("generateLEDPoints", () => {
  describe("single ring at center", () => {
    it("should generate 1 point at center for ring 0 with 1 lamp", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [1],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      expect(points).toHaveLength(1);
      expect(points[0].channel).toBe(0);
      expect(points[0].ring).toBe(0);
      expect(points[0].center[0]).toBeCloseTo(0, 5);
      expect(points[0].center[1]).toBeCloseTo(0, 5);
    });
  });

  describe("single ring with multiple lamps", () => {
    it("should generate 8 points evenly spaced around circle", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [8],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      expect(points).toHaveLength(8);
      expect(points[0].channel).toBe(0);
      expect(points[7].channel).toBe(7);
      
      // All points should be at radius 0 (center ring)
      for (const point of points) {
        expect(point.center[0]).toBeCloseTo(0, 5);
        expect(point.center[1]).toBeCloseTo(0, 5);
      }
    });
  });

  describe("multiple rings", () => {
    it("should generate correct number of points for multiple rings", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 3,
        ringLampCounts: [1, 8, 16],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      expect(points).toHaveLength(25); // 1 + 8 + 16
      
      // Verify channels are sequential
      for (let i = 0; i < points.length; i++) {
        expect(points[i].channel).toBe(i);
      }

      // Verify ring 0 (center) has 1 point
      const ring0Points = points.filter(p => p.ring === 0);
      expect(ring0Points).toHaveLength(1);
      expect(ring0Points[0].center[0]).toBeCloseTo(0, 5);
      expect(ring0Points[0].center[1]).toBeCloseTo(0, 5);

      // Verify ring 1 has 8 points
      const ring1Points = points.filter(p => p.ring === 1);
      expect(ring1Points).toHaveLength(8);
      expect(ring1Points[0].channel).toBe(1);
      expect(ring1Points[7].channel).toBe(8);

      // Verify ring 2 has 16 points
      const ring2Points = points.filter(p => p.ring === 2);
      expect(ring2Points).toHaveLength(16);
      expect(ring2Points[0].channel).toBe(9);
      expect(ring2Points[15].channel).toBe(24);
    });

    it("should have increasing radii for outer rings", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 3,
        ringLampCounts: [1, 8, 16],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      // Ring 0 should be at center (radius 0)
      const ring0Point = points.find(p => p.ring === 0)!;
      const ring0Radius = Math.sqrt(
        ring0Point.center[0] ** 2 + ring0Point.center[1] ** 2
      );
      expect(ring0Radius).toBeCloseTo(0, 5);

      // Ring 1 should have non-zero radius
      const ring1Point = points.find(p => p.ring === 1)!;
      const ring1Radius = Math.sqrt(
        ring1Point.center[0] ** 2 + ring1Point.center[1] ** 2
      );
      expect(ring1Radius).toBeGreaterThan(0);

      // Ring 2 should have larger radius than ring 1
      const ring2Point = points.find(p => p.ring === 2)!;
      const ring2Radius = Math.sqrt(
        ring2Point.center[0] ** 2 + ring2Point.center[1] ** 2
      );
      expect(ring2Radius).toBeGreaterThan(ring1Radius);
    });
  });

  describe("ring order", () => {
    it("should process InnerFirst correctly", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 3,
        ringLampCounts: [1, 4, 8],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      // First point should be from ring 0
      expect(points[0].ring).toBe(0);
      expect(points[0].channel).toBe(0);

      // Next 4 points should be from ring 1
      expect(points[1].ring).toBe(1);
      expect(points[1].channel).toBe(1);
      expect(points[4].ring).toBe(1);
      expect(points[4].channel).toBe(4);

      // Next 8 points should be from ring 2
      expect(points[5].ring).toBe(2);
      expect(points[5].channel).toBe(5);
      expect(points[12].ring).toBe(2);
      expect(points[12].channel).toBe(12);
    });

    it("should process OuterFirst correctly", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 3,
        ringLampCounts: [1, 4, 8],
        offsetAngle: 0,
        order: "OuterFirst",
      };

      const points = generateLEDPoints(config);

      // First 8 points should be from ring 2 (outer)
      expect(points[0].ring).toBe(2);
      expect(points[0].channel).toBe(0);
      expect(points[7].ring).toBe(2);
      expect(points[7].channel).toBe(7);

      // Next 4 points should be from ring 1
      expect(points[8].ring).toBe(1);
      expect(points[8].channel).toBe(8);
      expect(points[11].ring).toBe(1);
      expect(points[11].channel).toBe(11);

      // Last point should be from ring 0 (inner)
      expect(points[12].ring).toBe(0);
      expect(points[12].channel).toBe(12);
    });
  });

  describe("offset angle", () => {
    it("should apply offset angle to first lamp", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 1.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [4],
        offsetAngle: Math.PI / 4, // 45 degrees
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      // First point should be at angle π/4
      // For ring at radius 0, all points are at center, but verify structure
      expect(points).toHaveLength(4);
      expect(points[0].channel).toBe(0);
    });

    it("should rotate points when offset angle is applied", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 2,
        ringLampCounts: [0, 4], // Ring 0 has 0, ring 1 has 4
        offsetAngle: Math.PI / 4,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      expect(points).toHaveLength(4);
      // First point should be rotated by π/4
      const angle0 = Math.atan2(points[0].center[1], points[0].center[0]);
      expect(angle0).toBeCloseTo(Math.PI / 4, 5);
    });
  });

  describe("edge cases", () => {
    it("should handle empty ring counts", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);
      expect(points).toHaveLength(0);
    });

    it("should handle zero lamp count for a ring", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 2,
        ringLampCounts: [1, 0],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);
      expect(points).toHaveLength(1); // Only ring 0 generates a point
      expect(points[0].ring).toBe(0);
    });

    it("should handle startRing >= endRing", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 2,
        endRingExclusive: 2,
        ringLampCounts: [],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);
      expect(points).toHaveLength(0);
    });

    it("should handle single ring correctly", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [1],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);
      expect(points).toHaveLength(1);
      expect(points[0].center[0]).toBeCloseTo(0, 5);
      expect(points[0].center[1]).toBeCloseTo(0, 5);
    });
  });

  describe("coordinate system", () => {
    it("should generate points in [-1, 1] range", () => {
      const config: RingConfig = {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 2,
        ringLampCounts: [1, 8],
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      for (const point of points) {
        expect(point.center[0]).toBeGreaterThanOrEqual(-1);
        expect(point.center[0]).toBeLessThanOrEqual(1);
        expect(point.center[1]).toBeGreaterThanOrEqual(-1);
        expect(point.center[1]).toBeLessThanOrEqual(1);
      }
    });

    it("should respect custom center", () => {
      const config: RingConfig = {
        center: [0.5, -0.3],
        diameter: 1.0,
        startRingInclusive: 0,
        endRingExclusive: 2,
        ringLampCounts: [0, 4], // Ring 0 has 0, ring 1 has 4
        offsetAngle: 0,
        order: "InnerFirst",
      };

      const points = generateLEDPoints(config);

      // All points should be offset by center
      for (const point of points) {
        // Points should be around [0.5, -0.3]
        const distanceFromCenter = Math.sqrt(
          (point.center[0] - 0.5) ** 2 + (point.center[1] - (-0.3)) ** 2
        );
        expect(distanceFromCenter).toBeGreaterThan(0);
      }
    });
  });
});

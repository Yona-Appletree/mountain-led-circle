import { describe, it, expect } from "vitest";
import type { Point2D } from "../../../src/core/types/point";

describe("Point2D", () => {
  it("should be a tuple type", () => {
    const point: Point2D = [0, 0];
    expect(point[0]).toBe(0);
    expect(point[1]).toBe(0);
  });

  it("should accept number values", () => {
    const point: Point2D = [1.5, -2.3];
    expect(point[0]).toBe(1.5);
    expect(point[1]).toBe(-2.3);
  });
});

import { describe, it, expect } from "vitest";
import type { Cell } from "../../../src/core/types/cell";

describe("Cell type", () => {
  it("should define Cell with all required fields", () => {
    const cell: Cell = {
      ledIndex: 0,
      ledChannel: 0,
      ledRing: 0,
      polygon: [[0, 0], [1, 0], [1, 1], [0, 1]],
      centroid: [0.5, 0.5],
    };

    expect(cell.ledIndex).toBe(0);
    expect(cell.ledChannel).toBe(0);
    expect(cell.ledRing).toBe(0);
    expect(cell.polygon).toHaveLength(4);
    expect(cell.centroid).toEqual([0.5, 0.5]);
  });

  it("should accept polygon with multiple vertices", () => {
    const cell: Cell = {
      ledIndex: 5,
      ledChannel: 5,
      ledRing: 2,
      polygon: [[-1, -1], [0, -1], [1, 0], [0, 1], [-1, 0]],
      centroid: [0, 0],
    };

    expect(cell.polygon).toHaveLength(5);
  });
});

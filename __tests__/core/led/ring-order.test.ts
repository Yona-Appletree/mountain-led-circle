import { describe, it, expect } from "vitest";
import type { RingOrder } from "../../../src/core/led/ring-order";

describe("RingOrder", () => {
  it("should accept InnerFirst", () => {
    const order: RingOrder = "InnerFirst";
    expect(order).toBe("InnerFirst");
  });

  it("should accept OuterFirst", () => {
    const order: RingOrder = "OuterFirst";
    expect(order).toBe("OuterFirst");
  });

  it("should be usable in conditionals", () => {
    const order: RingOrder = "InnerFirst";
    if (order === "InnerFirst") {
      expect(true).toBe(true);
    } else {
      expect.fail("Should be InnerFirst");
    }
  });
});

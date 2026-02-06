import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { readParams } from "./read-params";
import { writeFile, unlink } from "fs/promises";
import { existsSync } from "fs";
import type { Config } from "../core/types/config";
import { exportToJSON } from "../core/export/json";
import type { Cell } from "../core/types/cell";

describe("readParams", () => {
  const testFile = "test-params.json";

  beforeEach(async () => {
    // Create a test config file
    const config: Config = {
      ring: {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 2,
        ringLampCounts: [1, 8],
        offsetAngle: 0,
        order: "InnerFirst",
      },
      voronoi: {
        extensionAmount: 0.05,
      },
      topo: {
        enabled: false,
      },
      visualization: {
        backgroundColor: "#ffffff",
        cellStrokeColor: "#333333",
        cellFillColor: "#f0f0f0",
        ledPointColor: "#ff0000",
        circleStrokeColor: "#000000",
        strokeWidth: 1,
        featurePointColor: "#0066ff",
        featureLineColor: "#0066ff80",
        showFeatures: false,
      },
    };

    const cells: Cell[] = [];
    const json = exportToJSON(config, cells);
    await writeFile(testFile, json, "utf-8");
  });

  afterEach(async () => {
    if (existsSync(testFile)) {
      await unlink(testFile);
    }
  });

  it("should read valid JSON config file", async () => {
    const config = await readParams(testFile);
    
    expect(config.ring.center).toEqual([0, 0]);
    expect(config.ring.diameter).toBe(2.0);
    expect(config.ring.ringLampCounts).toEqual([1, 8]);
  });

  it("should throw error for invalid JSON", async () => {
    await writeFile(testFile, "invalid json", "utf-8");
    
    await expect(readParams(testFile)).rejects.toThrow();
  });

  it("should throw error for missing file", async () => {
    await expect(readParams("nonexistent.json")).rejects.toThrow();
  });
});

import { describe, it, expect } from "vitest";
import { exportToJSON } from "./json";
import type { Config } from "../types/config";
import type { Cell } from "../types/cell";

describe("exportToJSON", () => {
  it("should export config and cells to JSON", () => {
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

    const cells: Cell[] = [
      {
        ledIndex: 0,
        ledChannel: 0,
        ledRing: 0,
        polygon: [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]],
        centroid: [0.25, 0.25],
      },
      {
        ledIndex: 1,
        ledChannel: 1,
        ledRing: 1,
        polygon: [[0.5, 0], [1, 0], [1, 0.5], [0.5, 0.5]],
        centroid: [0.75, 0.25],
      },
    ];

    const json = exportToJSON(config, cells);
    const parsed = JSON.parse(json);

    expect(parsed.config).toEqual(config);
    expect(parsed.cells).toEqual(cells);
    expect(parsed.metadata.totalCells).toBe(2);
    expect(parsed.metadata.generatedAt).toBeDefined();
    expect(typeof parsed.metadata.generatedAt).toBe("string");
  });

  it("should produce valid JSON", () => {
    const config: Config = {
      ring: {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [1],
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
    
    // Should be parseable
    expect(() => JSON.parse(json)).not.toThrow();
    
    const parsed = JSON.parse(json);
    expect(parsed.metadata.totalCells).toBe(0);
  });

  it("should include all required fields", () => {
    const config: Config = {
      ring: {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 1,
        ringLampCounts: [1],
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

    const cells: Cell[] = [
      {
        ledIndex: 0,
        ledChannel: 0,
        ledRing: 0,
        polygon: [[0, 0], [1, 0], [1, 1], [0, 1]],
        centroid: [0.5, 0.5],
      },
    ];

    const json = exportToJSON(config, cells);
    const parsed = JSON.parse(json);

    expect(parsed).toHaveProperty("config");
    expect(parsed).toHaveProperty("cells");
    expect(parsed).toHaveProperty("metadata");
    expect(parsed.metadata).toHaveProperty("totalCells");
    expect(parsed.metadata).toHaveProperty("generatedAt");
  });
});

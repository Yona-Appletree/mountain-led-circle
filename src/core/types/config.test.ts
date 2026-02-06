import { describe, it, expect } from "vitest";
import type { Config, RingConfig, VoronoiConfig, TopoConfig, VisualizationConfig } from "./config";
import type { RingOrder } from "../led/ring-order";

describe("Config types", () => {
  it("should define RingConfig with all required fields", () => {
    const ringConfig: RingConfig = {
      center: [0, 0],
      diameter: 2.0,
      startRingInclusive: 0,
      endRingExclusive: 9,
      ringLampCounts: [1, 8, 12, 16, 24, 32, 40, 48, 60],
      offsetAngle: 0,
      order: "InnerFirst",
    };

    expect(ringConfig.center).toEqual([0, 0]);
    expect(ringConfig.diameter).toBe(2.0);
    expect(ringConfig.ringLampCounts).toHaveLength(9);
  });

  it("should define VoronoiConfig", () => {
    const voronoiConfig: VoronoiConfig = {
      extensionAmount: 0.05,
    };

    expect(voronoiConfig.extensionAmount).toBe(0.05);
  });

  it("should define TopoConfig", () => {
    const topoConfig: TopoConfig = {
      enabled: false,
      featureFile: undefined,
      extractionMethod: undefined,
    };

    expect(topoConfig.enabled).toBe(false);
  });

  it("should define VisualizationConfig", () => {
    const vizConfig: VisualizationConfig = {
      backgroundColor: "#ffffff",
      cellStrokeColor: "#333333",
      cellFillColor: "#f0f0f0",
      ledPointColor: "#ff0000",
      circleStrokeColor: "#000000",
      strokeWidth: 1,
      featurePointColor: "#0066ff",
      featureLineColor: "#0066ff80",
      showFeatures: false,
    };

    expect(vizConfig.backgroundColor).toBe("#ffffff");
    expect(vizConfig.strokeWidth).toBe(1);
    expect(vizConfig.showFeatures).toBe(false);
  });

  it("should define complete Config", () => {
    const config: Config = {
      ring: {
        center: [0, 0],
        diameter: 2.0,
        startRingInclusive: 0,
        endRingExclusive: 9,
        ringLampCounts: [1, 8, 12, 16, 24, 32, 40, 48, 60],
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

    expect(config.ring.order).toBe("InnerFirst");
    expect(config.voronoi.extensionAmount).toBe(0.05);
  });

  it("should accept OuterFirst order", () => {
    const order: RingOrder = "OuterFirst";
    expect(order).toBe("OuterFirst");
  });
});

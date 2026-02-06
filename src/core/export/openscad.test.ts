import { describe, it, expect } from "vitest";
import { generateOpenSCADCode, convertToMM } from "./openscad";
import type { Config } from "../types/config";
import type { Cell } from "../types/cell";

describe("convertToMM", () => {
  it("should convert point from [-1, 1] to mm", () => {
    const point: [number, number] = [0.5, -0.5];
    const scaleFactor = 100;
    const result = convertToMM(point, scaleFactor);
    
    expect(result[0]).toBe(50);
    expect(result[1]).toBe(-50);
  });

  it("should handle zero point", () => {
    const point: [number, number] = [0, 0];
    const scaleFactor = 100;
    const result = convertToMM(point, scaleFactor);
    
    expect(result[0]).toBe(0);
    expect(result[1]).toBe(0);
  });

  it("should handle boundary values", () => {
    const point: [number, number] = [1, -1];
    const scaleFactor = 100;
    const result = convertToMM(point, scaleFactor);
    
    expect(result[0]).toBe(100);
    expect(result[1]).toBe(-100);
  });
});

describe("generateOpenSCADCode", () => {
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
  ];

  it("should generate OpenSCAD code", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "cells.json",
      scaleFactor: 100,
    });

    expect(code).toBeDefined();
    expect(code.length).toBeGreaterThan(0);
  });

  it("should include data file import", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "cells.json",
      scaleFactor: 100,
    });

    expect(code).toContain('import("cells.json")');
  });

  it("should include helper functions", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "cells.json",
      scaleFactor: 100,
    });

    expect(code).toContain("get_cell_polygon");
    expect(code).toContain("get_cell_centroid");
    expect(code).toContain("get_cell_led_index");
    expect(code).toContain("get_cell_led_channel");
    expect(code).toContain("get_cell_led_ring");
  });

  it("should include cell module", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "cells.json",
      scaleFactor: 100,
    });

    expect(code).toContain("module cell");
    expect(code).toContain("module all_cells");
  });

  it("should use correct scale factor", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "cells.json",
      scaleFactor: 150,
    });

    expect(code).toContain("150");
    expect(code).toContain("scale_factor = 150");
  });

  it("should include configuration variables", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "cells.json",
      scaleFactor: 100,
    });

    expect(code).toContain("ring_center");
    expect(code).toContain("ring_diameter");
    expect(code).toContain("voronoi_extension");
    expect(code).toContain("scale_factor");
  });

  it("should handle different data file names", () => {
    const code = generateOpenSCADCode(config, cells, {
      dataFileName: "my-cells.json",
      scaleFactor: 100,
    });

    expect(code).toContain('import("my-cells.json")');
  });
});

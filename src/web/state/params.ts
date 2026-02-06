import type { Config } from "../../core/types/config";

export interface ParamState {
  config: Config;
  onChange: (config: Config) => void;
}

export function createParamState(
  initialConfig: Config,
  onChange: (config: Config) => void
): ParamState {
  return {
    config: initialConfig,
    onChange,
  };
}

export function updateConfig(
  state: ParamState,
  updates: Partial<Config>
): void {
  state.config = { ...state.config, ...updates };
  state.onChange(state.config);
}

export function getDefaultConfig(): Config {
  return {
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
      featureFile: undefined,
      extractionMethod: undefined,
    },
    visualization: {
      backgroundColor: "#ffffff",
      cellStrokeColor: "#333333",
      cellFillColor: "#f0f0f0",
      ledPointColor: "#ff0000",
      circleStrokeColor: "#000000",
      strokeWidth: 1,
      featurePointColor: "#0066ff", // Blue for constraint points
      featureLineColor: "#0066ff80", // Semi-transparent blue for lines
      showFeatures: false,
    },
  };
}

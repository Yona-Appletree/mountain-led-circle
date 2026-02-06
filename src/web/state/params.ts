import type { Config } from "../../core/types/config";

const STORAGE_KEY = "voronoi-led-config";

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
  saveConfigToStorage(state.config);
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
      snap: {
        enabled: false,
        attractionStrength: 0.1,
        repulsionStrength: 0.05,
        repulsionRadius: 0.1,
        damping: 0.8,
        iterations: 20,
        timestep: 0.1,
        segmentLength: 0.02,
        maxDisplacement: 0.05,
        resolveIntersections: true,
      },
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

/**
 * Load configuration from localStorage.
 * Returns default config if no saved config exists or if parsing fails.
 */
export function loadConfigFromStorage(): Config {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return getDefaultConfig();
    }
    
    const parsed = JSON.parse(stored) as Config;
    
    // Merge with default to ensure all fields exist (handles schema changes)
    const defaultConfig = getDefaultConfig();
    return {
      ring: { ...defaultConfig.ring, ...parsed.ring },
      voronoi: { ...defaultConfig.voronoi, ...parsed.voronoi },
      topo: {
        ...defaultConfig.topo,
        ...parsed.topo,
        snap: parsed.topo?.snap
          ? { ...defaultConfig.topo.snap, ...parsed.topo.snap }
          : defaultConfig.topo.snap,
      },
      visualization: { ...defaultConfig.visualization, ...parsed.visualization },
    };
  } catch (error) {
    console.warn("Failed to load config from localStorage:", error);
    return getDefaultConfig();
  }
}

/**
 * Save configuration to localStorage.
 */
export function saveConfigToStorage(config: Config): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch (error) {
    console.warn("Failed to save config to localStorage:", error);
  }
}

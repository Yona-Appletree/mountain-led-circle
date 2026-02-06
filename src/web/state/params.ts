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
        segmentSpacing: 0.05,
        attractionStrength: 0.01,
        springStrength: 0.1,
        springEnabled: true,
        attractVertices: true,
        controlPointSource: "circle",
        circleCount: 100,
        circleRadius: 0.5,
        worleyPointCount: 1000,
        worleyThreshold: 0.5,
        worleySeed: Math.floor(Math.random() * 1000000),
        smoothingEnabled: false,
        smoothingStrength: 0.3,
        damping: 0.9,
        iterations: 5,
        maxIterations: 100,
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
          ? { 
              ...defaultConfig.topo.snap, 
              ...parsed.topo.snap,
              // Ensure all new fields have defaults if missing
              segmentSpacing: parsed.topo.snap.segmentSpacing ?? defaultConfig.topo.snap.segmentSpacing,
              springStrength: parsed.topo.snap.springStrength ?? defaultConfig.topo.snap.springStrength,
              springEnabled: parsed.topo.snap.springEnabled ?? defaultConfig.topo.snap.springEnabled,
              attractVertices: parsed.topo.snap.attractVertices ?? defaultConfig.topo.snap.attractVertices,
              controlPointSource: parsed.topo.snap.controlPointSource ?? defaultConfig.topo.snap.controlPointSource,
              circleCount: parsed.topo.snap.circleCount ?? defaultConfig.topo.snap.circleCount,
              circleRadius: parsed.topo.snap.circleRadius ?? defaultConfig.topo.snap.circleRadius,
              worleyPointCount: parsed.topo.snap.worleyPointCount ?? defaultConfig.topo.snap.worleyPointCount,
              worleyThreshold: parsed.topo.snap.worleyThreshold ?? defaultConfig.topo.snap.worleyThreshold,
              worleySeed: parsed.topo.snap.worleySeed ?? defaultConfig.topo.snap.worleySeed,
              smoothingEnabled: parsed.topo.snap.smoothingEnabled ?? defaultConfig.topo.snap.smoothingEnabled,
              smoothingStrength: parsed.topo.snap.smoothingStrength ?? defaultConfig.topo.snap.smoothingStrength,
              maxIterations: parsed.topo.snap.maxIterations ?? defaultConfig.topo.snap.maxIterations,
            }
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

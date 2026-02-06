import type { RingOrder } from "../led/ring-order";
import type { Point2D } from "./point";

export interface RingConfig {
  center: Point2D; // Center of the circle (default: [0, 0])
  diameter: number; // Diameter in [-1, 1] space (default: 2.0 for full circle)
  startRingInclusive: number;
  endRingExclusive: number;
  ringLampCounts: number[]; // LED count per ring
  offsetAngle: number; // Angle offset in radians
  order: RingOrder;
}

export interface VoronoiConfig {
  extensionAmount: number; // Extension beyond circle boundary (as fraction of radius, default: 0.05)
}

export interface TopoConfig {
  enabled: boolean;
  featureFile?: string; // Path/URL to features JSON (or filename if in standard location)
  extractionMethod?: string; // Which method was used (for UI display)
  snap?: {
    enabled: boolean;
    segmentSpacing: number;
    attractionStrength: number;
    springStrength: number;
    springEnabled: boolean;
    attractVertices: boolean;
    controlPointSource: "circle" | "worley";
    circleCount: number;
    circleRadius: number;
    worleyPointCount: number;
    worleyThreshold: number;
    worleySeed: number;
    smoothingEnabled: boolean;
    smoothingStrength: number;
    damping: number;
    iterations: number;
    maxIterations: number;
  };
}

export interface VisualizationConfig {
  backgroundColor: string;
  cellStrokeColor: string;
  cellFillColor: string;
  ledPointColor: string;
  circleStrokeColor: string;
  strokeWidth: number;
  featurePointColor: string; // Color for constraint points
  featureLineColor: string; // Color for feature lines
  showFeatures: boolean; // Toggle topo feature visualization
}

export interface Config {
  ring: RingConfig;
  voronoi: VoronoiConfig;
  topo: TopoConfig;
  visualization: VisualizationConfig;
}

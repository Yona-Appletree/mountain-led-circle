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

export interface VisualizationConfig {
  backgroundColor: string;
  cellStrokeColor: string;
  cellFillColor: string;
  ledPointColor: string;
  circleStrokeColor: string;
  strokeWidth: number;
}

export interface Config {
  ring: RingConfig;
  voronoi: VoronoiConfig;
  visualization: VisualizationConfig;
}

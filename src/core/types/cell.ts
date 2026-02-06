import type { Point2D } from "./point";

export interface Cell {
  ledIndex: number; // Sequential index (0-based)
  ledChannel: number; // Channel number (same as ledIndex for now)
  ledRing: number; // Ring index
  polygon: Point2D[]; // Polygon vertices in [-1, 1] space
  centroid: Point2D; // Centroid of the polygon
}

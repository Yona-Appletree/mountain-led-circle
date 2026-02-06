import type { Point2D } from "../types/point";

/**
 * Transform parameters for coordinate mapping.
 */
export interface TransformParams {
  bounds: [number, number, number, number]; // [xmin, ymin, xmax, ymax]
  center: [number, number]; // [x, y]
  scale: number;
}

/**
 * Single topographic feature point.
 * Stored as triple [x, y, weight] in compact format.
 */
export type TopoPoint = [number, number, number]; // [x, y, weight]

/**
 * Points grouped by feature type.
 * Keys are feature types like "contour", "ridge", "valley".
 */
export interface PointsByType {
  [type: string]: TopoPoint[];
}

/**
 * Continuous feature line (list of points).
 */
export type FeatureLine = Point2D[];

/**
 * Metadata about the extraction process.
 */
export interface TopoMetadata {
  contourInterval?: number;
  samplingDistance?: number;
  smooth?: number;
  totalPoints: number;
  totalLines?: number;
  elevationRange?: [number, number];
  contourLevels?: number;
  [key: string]: unknown; // Allow additional metadata
}

/**
 * Complete topographic feature data structure.
 * Matches the JSON format exported by Python CLI tool.
 */
export interface TopoFeature {
  version: string;
  method: string;
  transform: TransformParams;
  points: PointsByType;
  lines: FeatureLine[];
  metadata: TopoMetadata;
}

/**
 * Flattened constraint points for Voronoi computation.
 * Extracted from TopoFeature, all points combined into single array.
 */
export interface ConstraintPoints {
  points: Point2D[];
  // Could add metadata about which points came from which type if needed
}

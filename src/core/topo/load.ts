import type { TopoFeature, ConstraintPoints, PointsByType } from "./types";
import type { Point2D } from "../types/point";

/**
 * Load topographic feature data from JSON file.
 * 
 * @param url - URL or path to feature JSON file
 * @returns Promise resolving to TopoFeature
 * @throws Error if file cannot be loaded or parsed
 */
export async function loadTopoFeature(url: string): Promise<TopoFeature> {
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Failed to load feature file: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // Validate structure (basic checks)
    if (!data.version || !data.method || !data.transform || !data.points) {
      throw new Error("Invalid feature file format: missing required fields");
    }
    
    return data as TopoFeature;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Error loading topo feature: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Extract constraint points from TopoFeature.
 * Flattens all points from all types into a single array.
 * 
 * @param feature - TopoFeature to extract points from
 * @returns ConstraintPoints with flattened point array
 */
export function extractConstraintPoints(feature: TopoFeature): ConstraintPoints {
  const points: Point2D[] = [];
  
  // Flatten all points from all types
  for (const pointType in feature.points) {
    const typePoints = feature.points[pointType];
    for (const point of typePoints) {
      // Extract [x, y] from [x, y, weight] triple
      points.push([point[0], point[1]]);
    }
  }
  
  return { points };
}

/**
 * Get all feature lines from TopoFeature.
 * 
 * @param feature - TopoFeature to extract lines from
 * @returns Array of feature lines
 */
export function getFeatureLines(feature: TopoFeature): Point2D[][] {
  return feature.lines;
}

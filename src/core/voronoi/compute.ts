import { Delaunay } from "d3-delaunay";
import type { Point2D } from "../types/point";
import type { LEDPoint } from "../led/led-point";

export interface VoronoiCell {
  polygon: Point2D[];
  siteIndex: number; // Index into original points array
}

export interface VoronoiResult {
  cells: VoronoiCell[];
  vertices: Point2D[]; // True Voronoi vertices (circumcenters where 3+ cells meet)
}

/**
 * Compute Voronoi diagram from LED points, optionally with constraint points.
 * Constraint points influence the Voronoi pattern but their cells are filtered out.
 * 
 * @param ledPoints - LED center points
 * @param constraintPoints - Optional constraint points to influence Voronoi pattern
 * @returns Voronoi cells and vertices for LED points only (constraint cells filtered out)
 */
export function computeVoronoi(
  ledPoints: LEDPoint[],
  constraintPoints?: Point2D[]
): VoronoiResult {
  if (ledPoints.length === 0) {
    return { cells: [], vertices: [] };
  }

  // Combine LED points and constraint points
  const allPoints: [number, number][] = ledPoints.map((p) => [p.center[0], p.center[1]]);
  const numLEDPoints = allPoints.length;
  
  if (constraintPoints && constraintPoints.length > 0) {
    // Add constraint points
    for (const point of constraintPoints) {
      allPoints.push([point[0], point[1]]);
    }
  }

  if (allPoints.length === 0) {
    return { cells: [], vertices: [] };
  }

  if (allPoints.length === 1) {
    // Single point - return a large cell around it
    const point = ledPoints[0].center;
    const bounds = 2.0; // Large bounds for [-1, 1] space
    return {
      cells: [{
        polygon: [
          [point[0] - bounds, point[1] - bounds],
          [point[0] + bounds, point[1] - bounds],
          [point[0] + bounds, point[1] + bounds],
          [point[0] - bounds, point[1] + bounds],
        ],
        siteIndex: 0,
      }],
      vertices: [], // No vertices for single point
    };
  }

  // Create Delaunay triangulation from all points
  const delaunay = Delaunay.from(allPoints);

  // Create Voronoi diagram with bounds slightly larger than [-1, 1] to handle edge cases
  const bounds: [number, number, number, number] = [-2, -2, 2, 2]; // [xmin, ymin, xmax, ymax]
  const voronoi = delaunay.voronoi(bounds);

  const cells: VoronoiCell[] = [];

  // Extract polygons for LED points only (filter out constraint cells)
  for (let i = 0; i < numLEDPoints; i++) {
    const pathString = voronoi.renderCell(i);
    
    if (!pathString) {
      continue;
    }
    
    const polygon = parseCellPolygon(pathString);
    
    if (polygon.length > 0) {
      cells.push({
        polygon,
        siteIndex: i, // Index into LED points array
      });
    }
  }

  // Extract Voronoi vertices (circumcenters) - these are the true intersection points
  const circumcenters = voronoi.circumcenters;
  const vertices: Point2D[] = [];
  for (let i = 0; i < circumcenters.length; i += 2) {
    const x = circumcenters[i];
    const y = circumcenters[i + 1];
    // Filter out infinite or invalid coordinates
    if (isFinite(x) && isFinite(y)) {
      vertices.push([x, y]);
    }
  }

  return { cells, vertices };
}

/**
 * Parse SVG path string from renderCell into Point2D array.
 * Handles paths like "M x0,y0 L x1,y1 L x2,y2 Z" or "M x0 y0 L x1 y1 L x2 y2 Z"
 */
function parseCellPolygon(pathString: string): Point2D[] {
  const points: Point2D[] = [];
  
  if (!pathString || pathString.trim() === "") {
    return points;
  }
  
  // Remove 'Z' at the end if present (closes the path)
  const cleaned = pathString.trim().replace(/Z\s*$/i, "");
  
  // Match coordinates - handles both "x,y" and "x y" formats
  // Also handles scientific notation
  const coordRegex = /([-\d.e]+)[,\s]+([-\d.e]+)/g;
  let match;
  const seen = new Set<string>();
  
  while ((match = coordRegex.exec(cleaned)) !== null) {
    const x = parseFloat(match[1]);
    const y = parseFloat(match[2]);
    
    // Filter out infinite or invalid coordinates
    if (isFinite(x) && isFinite(y)) {
      // Avoid duplicate points
      const key = `${x},${y}`;
      if (!seen.has(key)) {
        seen.add(key);
        points.push([x, y]);
      }
    }
  }
  
  return points;
}

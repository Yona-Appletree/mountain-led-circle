import { Delaunay } from "d3-delaunay";
import type { Point2D } from "../types/point";
import type { LEDPoint } from "../led/led-point";

export interface VoronoiCell {
  polygon: Point2D[];
  siteIndex: number; // Index into original points array
}

/**
 * Compute Voronoi diagram from LED points.
 * Infinite cells are clipped to reasonable bounds for [-1, 1] coordinate space.
 */
export function computeVoronoi(ledPoints: LEDPoint[]): VoronoiCell[] {
  if (ledPoints.length === 0) {
    return [];
  }

  if (ledPoints.length === 1) {
    // Single point - return a large cell around it
    const point = ledPoints[0].center;
    const bounds = 2.0; // Large bounds for [-1, 1] space
    return [
      {
        polygon: [
          [point[0] - bounds, point[1] - bounds],
          [point[0] + bounds, point[1] - bounds],
          [point[0] + bounds, point[1] + bounds],
          [point[0] - bounds, point[1] + bounds],
        ],
        siteIndex: 0,
      },
    ];
  }

  // Convert LEDPoint[] to array of [x, y] tuples for Delaunay
  const points: [number, number][] = ledPoints.map((p) => [p.center[0], p.center[1]]);

  // Create Delaunay triangulation
  const delaunay = Delaunay.from(points);

  // Create Voronoi diagram with bounds slightly larger than [-1, 1] to handle edge cases
  const bounds: [number, number, number, number] = [-2, -2, 2, 2]; // [xmin, ymin, xmax, ymax]
  const voronoi = delaunay.voronoi(bounds);

  const cells: VoronoiCell[] = [];

  // Extract polygons for each cell
  for (let i = 0; i < ledPoints.length; i++) {
    const pathString = voronoi.renderCell(i);
    
    if (!pathString) {
      continue;
    }
    
    const polygon = parseCellPolygon(pathString);
    
    if (polygon.length > 0) {
      cells.push({
        polygon,
        siteIndex: i,
      });
    }
  }

  return cells;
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

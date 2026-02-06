import type { Point2D } from "../types/point";
import type { VoronoiCell } from "./compute";
import { distance } from "../geometry/point";

/**
 * Represents a line segment connecting two vertices.
 */
export interface LineSegment {
  startVertexIndex: number;
  endVertexIndex: number;
  startPoint: Point2D;
  endPoint: Point2D;
}

/**
 * Represents a cell as a list of segment indices with direction information.
 */
export interface CellSegments {
  siteIndex: number;
  segmentIndices: number[];
  segmentReversed: boolean[]; // Whether each segment should be traversed in reverse
}

/**
 * Topology data structure: vertices, segments, and cells.
 */
export interface VoronoiTopology {
  vertices: Point2D[];
  segments: LineSegment[];
  cells: CellSegments[];
}

/**
 * Extracts clean topology from Voronoi cells and vertices.
 * Creates a vertex+segment representation with no duplication.
 * Includes ALL polygon vertices (not just circumcenters) to handle boundary points.
 */
export function extractVoronoiTopology(
  cells: VoronoiCell[],
  vertices: Point2D[]
): VoronoiTopology {
  const eps = 1e-5; // Tolerance for matching vertices
  
  // Create a map from vertex positions to vertex indices
  const vertexMap = new Map<string, number>();
  const uniqueVertices: Point2D[] = [];
  
  // First, add all circumcenters (true Voronoi vertices)
  for (const vertex of vertices) {
    const key = `${vertex[0].toFixed(10)},${vertex[1].toFixed(10)}`;
    if (!vertexMap.has(key)) {
      vertexMap.set(key, uniqueVertices.length);
      uniqueVertices.push([...vertex]);
    }
  }
  
  // Then, add all polygon vertices (including boundary points that aren't circumcenters)
  for (const cell of cells) {
    for (const point of cell.polygon) {
      const key = `${point[0].toFixed(10)},${point[1].toFixed(10)}`;
      if (!vertexMap.has(key)) {
        // Check if it's close to an existing vertex
        let found = false;
        for (let i = 0; i < uniqueVertices.length; i++) {
          const v = uniqueVertices[i];
          const dx = Math.abs(v[0] - point[0]);
          const dy = Math.abs(v[1] - point[1]);
          if (dx < eps && dy < eps) {
            // Use existing vertex
            vertexMap.set(key, i);
            found = true;
            break;
          }
        }
        if (!found) {
          // New vertex (likely a boundary point)
          vertexMap.set(key, uniqueVertices.length);
          uniqueVertices.push([...point]);
        }
      }
    }
  }
  
  // Helper to find vertex index for a point
  const findVertexIndex = (point: Point2D): number | null => {
    // Try exact match first
    const exactKey = `${point[0].toFixed(10)},${point[1].toFixed(10)}`;
    if (vertexMap.has(exactKey)) {
      return vertexMap.get(exactKey)!;
    }
    
    // Try proximity match
    for (let i = 0; i < uniqueVertices.length; i++) {
      const v = uniqueVertices[i];
      const dx = Math.abs(v[0] - point[0]);
      const dy = Math.abs(v[1] - point[1]);
      if (dx < eps && dy < eps) {
        return i;
      }
    }
    
    return null;
  };
  
  // Extract unique edges from polygons
  const segmentMap = new Map<string, number>(); // edge key -> segment index
  const segments: LineSegment[] = [];
  
  // Helper to create normalized edge key
  const createEdgeKey = (p1: Point2D, p2: Point2D): string => {
    // Normalize: always use lexicographically smaller point first
    const [v1, v2] = 
      (p1[0] < p2[0] - eps || (Math.abs(p1[0] - p2[0]) < eps && p1[1] < p2[1] - eps))
        ? [p1, p2]
        : [p2, p1];
    return `${v1[0].toFixed(10)},${v1[1].toFixed(10)}|${v2[0].toFixed(10)},${v2[1].toFixed(10)}`;
  };
  
  // Extract edges from all cells
  for (const cell of cells) {
    const polygon = cell.polygon;
    if (polygon.length < 2) continue;
    
    for (let i = 0; i < polygon.length; i++) {
      const startPoint = polygon[i];
      const endPoint = polygon[(i + 1) % polygon.length];
      
      // Find vertex indices
      const startIdx = findVertexIndex(startPoint);
      const endIdx = findVertexIndex(endPoint);
      
      // Skip if vertices not found (shouldn't happen, but be safe)
      if (startIdx === null || endIdx === null) continue;
      
      // Create edge key
      const edgeKey = createEdgeKey(startPoint, endPoint);
      
      // Check if segment already exists
      if (!segmentMap.has(edgeKey)) {
        const segIdx = segments.length;
        segmentMap.set(edgeKey, segIdx);
        
        // Determine canonical direction (smaller index first)
        const [canonicalStart, canonicalEnd, canonicalStartIdx, canonicalEndIdx] =
          startIdx < endIdx
            ? [startPoint, endPoint, startIdx, endIdx]
            : [endPoint, startPoint, endIdx, startIdx];
        
        segments.push({
          startVertexIndex: canonicalStartIdx,
          endVertexIndex: canonicalEndIdx,
          startPoint: canonicalStart,
          endPoint: canonicalEnd,
        });
      }
    }
  }
  
  // Build cell segment lists with direction information
  const cellSegments: CellSegments[] = [];
  
  for (const cell of cells) {
    const polygon = cell.polygon;
    if (polygon.length < 2) continue;
    
    const segmentIndices: number[] = [];
    const segmentReversed: boolean[] = [];
    
    for (let i = 0; i < polygon.length; i++) {
      const startPoint = polygon[i];
      const endPoint = polygon[(i + 1) % polygon.length];
      
      const edgeKey = createEdgeKey(startPoint, endPoint);
      const segIdx = segmentMap.get(edgeKey);
      
      if (segIdx !== undefined) {
        const segment = segments[segIdx];
        segmentIndices.push(segIdx);
        
        // Check if this edge is reversed compared to the canonical segment
        // Canonical segment has smaller vertex index first
        const startIdx = findVertexIndex(startPoint);
        const endIdx = findVertexIndex(endPoint);
        
        if (startIdx !== null && endIdx !== null) {
          // Segment is stored with smaller index first
          // Check if our polygon edge matches that order
          const isReversed = startIdx > endIdx;
          segmentReversed.push(isReversed);
        } else {
          // Fallback: check by comparing points
          const canonicalStart = segment.startPoint;
          const eps = 1e-5;
          const matchesCanonicalStart = 
            Math.abs(startPoint[0] - canonicalStart[0]) < eps &&
            Math.abs(startPoint[1] - canonicalStart[1]) < eps;
          segmentReversed.push(!matchesCanonicalStart);
        }
      }
    }
    
    cellSegments.push({
      siteIndex: cell.siteIndex,
      segmentIndices,
      segmentReversed,
    });
  }
  
  return {
    vertices: uniqueVertices,
    segments,
    cells: cellSegments,
  };
}

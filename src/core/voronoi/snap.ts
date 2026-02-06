import type { Point2D } from "../types/point";
import { distance } from "../geometry/point";
import type { VoronoiCell } from "./compute";
// @ts-ignore - worley-noise doesn't have proper TypeScript definitions
import Worley from "worley-noise";

// Type augmentation for worley-noise
declare module "worley-noise" {
  interface WorleyOptions {
    numPoints?: number;
  }
}

/**
 * Configuration for the snapping simulation.
 */
export interface SnapConfig {
  enabled: boolean;
  segmentSpacing: number;      // Distance between points on segments
  attractionStrength: number;   // Strength of attraction to control points
  springStrength: number;       // Spring constant for Hooke's law between adjacent points
  springEnabled: boolean;      // Whether spring forces are enabled
  attractVertices: boolean;     // Whether vertices are attracted to control points
  controlPointSource: ControlPointSource; // Source type for control points
  circleCount: number;         // Number of points for circle source
  circleRadius: number;        // Radius for circle source
  worleyPointCount: number;    // Number of candidate points to sample for Worley
  worleyThreshold: number;    // Threshold for Worley noise (0-1)
  worleySeed: number;          // Seed for Worley noise
  smoothingEnabled: boolean;  // Whether to apply Laplacian smoothing
  smoothingStrength: number;  // Strength of smoothing (0-1)
  damping: number;             // Velocity damping (0-1)
  iterations: number;          // Number of simulation steps per frame
  maxIterations: number;       // Maximum total iterations (0 = unlimited)
}

/**
 * Control point source type.
 */
export type ControlPointSource = "circle" | "worley";

/**
 * Default configuration values.
 */
export function getDefaultSnapConfig(): SnapConfig {
  return {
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
  };
}

/**
 * Represents a point on a cell edge.
 */
interface LinePoint {
  position: Point2D;
  velocity: Point2D;
  canonicalEdgeId: number;  // ID of the canonical edge this point belongs to
  pointIndex: number;       // Index within the edge (0 = start, N = end)
  restLength: number;       // Rest length to next point (for spring forces)
  originalPosition: Point2D;
}

/**
 * Represents an edge of a Voronoi cell (per-cell view).
 */
export interface CellEdge {
  cellIndex: number;
  canonicalEdgeId: number;  // ID of the canonical edge this cell edge references
  startVertexIndex: number;  // Index within the cell's polygon
  endVertexIndex: number;    // Index within the cell's polygon
  startPoint: Point2D;
  endPoint: Point2D;
  isReversed: boolean;       // Whether this cell's edge direction is reversed from canonical
}

/**
 * Represents a canonical edge (shared between cells).
 */
export interface CanonicalEdge {
  id: number;
  startPoint: Point2D;
  endPoint: Point2D;
  cellIndices: number[];     // Cells that share this edge
  linePoints: LinePoint[];   // Line points for this edge (shared by all cells)
}

/**
 * Simple seeded random number generator (Linear Congruential Generator).
 */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2**32;
    return state / 2**32;
  };
}

/**
 * Generates control points in a circular ring.
 */
function createCircleControlPoints(
  count: number = 100,
  radius: number = 0.5,
  center: Point2D = [0, 0]
): Point2D[] {
  const points: Point2D[] = [];
  const angleStep = (2 * Math.PI) / count;
  
  for (let i = 0; i < count; i++) {
    const angle = i * angleStep;
    const x = center[0] + radius * Math.cos(angle);
    const y = center[1] + radius * Math.sin(angle);
    points.push([x, y]);
  }
  
  return points;
}

/**
 * Generates control points using Worley noise threshold sampling.
 */
function createWorleyControlPoints(
  pointCount: number = 1000,
  threshold: number = 0.5,
  seed?: number
): Point2D[] {
  const actualSeed = seed ?? Math.floor(Math.random() * 1000000);
  
  const numFeaturePoints = 50;
  const worley = new Worley({
    numPoints: numFeaturePoints,
    seed: actualSeed,
  });
  
  const random = seededRandom(actualSeed + 1000);
  
  const points: Point2D[] = [];
  
  for (let i = 0; i < pointCount; i++) {
    const x = random();
    const y = random();
    
    // @ts-ignore - worley-noise type definitions incomplete
    const noiseValue: number = worley.getEuclidean({ x, y }, 1);
    
    const normalizedValue = 1 - Math.min((noiseValue as number) / 1.0, 1);
    
    if (normalizedValue > threshold) {
      const transformedX = (x - 0.5) * 2;
      const transformedY = (y - 0.5) * 2;
      points.push([transformedX, transformedY]);
    }
  }
  
  return points;
}

/**
 * Creates control points based on source type.
 */
export function createControlPoints(
  source: ControlPointSource = "circle",
  options: {
    circleCount?: number;
    circleRadius?: number;
    circleCenter?: Point2D;
    worleyPointCount?: number;
    worleyThreshold?: number;
    worleySeed?: number;
  } = {}
): Point2D[] {
  if (source === "circle") {
    return createCircleControlPoints(
      options.circleCount ?? 100,
      options.circleRadius ?? 0.5,
      options.circleCenter ?? [0, 0]
    );
  } else {
    return createWorleyControlPoints(
      options.worleyPointCount ?? 1000,
      options.worleyThreshold ?? 0.5,
      options.worleySeed
    );
  }
}

/**
 * Creates a normalized key for an edge based on its vertex coordinates.
 * This ensures the same edge gets the same key regardless of direction.
 */
function createEdgeKey(p1: Point2D, p2: Point2D): string {
  const eps = 1e-10;
  // Normalize: always use lexicographically smaller point first
  const [v1, v2] = 
    (p1[0] < p2[0] - eps || (Math.abs(p1[0] - p2[0]) < eps && p1[1] < p2[1] - eps))
      ? [p1, p2]
      : [p2, p1];
  return `${v1[0].toFixed(10)},${v1[1].toFixed(10)}|${v2[0].toFixed(10)},${v2[1].toFixed(10)}`;
}

/**
 * Extracts edges from Voronoi cells and creates canonical edge representations.
 * Returns both the per-cell edges and the canonical edge map.
 */
export function extractCellEdges(cells: VoronoiCell[]): {
  cellEdges: CellEdge[];
  canonicalEdges: Map<number, CanonicalEdge>;
} {
  const cellEdges: CellEdge[] = [];
  const canonicalEdges = new Map<number, CanonicalEdge>();
  const edgeKeyToCanonicalId = new Map<string, number>();
  let nextCanonicalId = 0;
  
  for (let cellIndex = 0; cellIndex < cells.length; cellIndex++) {
    const cell = cells[cellIndex];
    const polygon = cell.polygon;
    
    for (let i = 0; i < polygon.length; i++) {
      const startVertex = i;
      const endVertex = (i + 1) % polygon.length;
      const startPoint = polygon[startVertex];
      const endPoint = polygon[endVertex];
      
      // Create normalized edge key
      const edgeKey = createEdgeKey(startPoint, endPoint);
      
      // Check if this edge already exists as a canonical edge
      let canonicalId: number;
      let isReversed = false;
      
      if (edgeKeyToCanonicalId.has(edgeKey)) {
        canonicalId = edgeKeyToCanonicalId.get(edgeKey)!;
        // Check if direction is reversed
        const canonicalEdge = canonicalEdges.get(canonicalId)!;
        const canonicalStart = canonicalEdge.startPoint;
        const eps = 1e-10;
        isReversed = Math.abs(startPoint[0] - canonicalStart[0]) > eps ||
                     Math.abs(startPoint[1] - canonicalStart[1]) > eps;
        
        // Add this cell to the canonical edge's cell list
        if (!canonicalEdge.cellIndices.includes(cellIndex)) {
          canonicalEdge.cellIndices.push(cellIndex);
        }
      } else {
        // Create new canonical edge
        canonicalId = nextCanonicalId++;
        const canonicalEdge: CanonicalEdge = {
          id: canonicalId,
          startPoint: startPoint[0] < endPoint[0] - 1e-10 || 
                     (Math.abs(startPoint[0] - endPoint[0]) < 1e-10 && startPoint[1] < endPoint[1] - 1e-10)
                     ? startPoint : endPoint,
          endPoint: startPoint[0] < endPoint[0] - 1e-10 || 
                   (Math.abs(startPoint[0] - endPoint[0]) < 1e-10 && startPoint[1] < endPoint[1] - 1e-10)
                   ? endPoint : startPoint,
          cellIndices: [cellIndex],
          linePoints: [],
        };
        canonicalEdges.set(canonicalId, canonicalEdge);
        edgeKeyToCanonicalId.set(edgeKey, canonicalId);
      }
      
      cellEdges.push({
        cellIndex,
        canonicalEdgeId: canonicalId,
        startVertexIndex: startVertex,
        endVertexIndex: endVertex,
        startPoint,
        endPoint,
        isReversed,
      });
    }
  }
  
  return { cellEdges, canonicalEdges };
}

/**
 * Discretizes canonical edges into equally spaced points.
 * Only creates line points once per canonical edge, which are then shared by all cells.
 */
export function discretizeEdges(
  canonicalEdges: Map<number, CanonicalEdge>,
  spacing: number
): void {
  for (const canonicalEdge of canonicalEdges.values()) {
    // Skip if already discretized
    if (canonicalEdge.linePoints.length > 0) {
      continue;
    }
    
    const segLength = distance(canonicalEdge.startPoint, canonicalEdge.endPoint);
    const numPoints = Math.max(1, Math.ceil(segLength / spacing));
    const restLength = segLength / numPoints;
    
    const linePoints: LinePoint[] = [];
    
    for (let i = 0; i <= numPoints; i++) {
      const t = i / numPoints;
      const x = canonicalEdge.startPoint[0] + t * (canonicalEdge.endPoint[0] - canonicalEdge.startPoint[0]);
      const y = canonicalEdge.startPoint[1] + t * (canonicalEdge.endPoint[1] - canonicalEdge.startPoint[1]);
      const position: Point2D = [x, y];
      
      linePoints.push({
        position,
        velocity: [0, 0],
        canonicalEdgeId: canonicalEdge.id,
        pointIndex: i,
        restLength: restLength,
        originalPosition: [...position] as Point2D,
      });
    }
    
    canonicalEdge.linePoints = linePoints;
  }
}

/**
 * Calculates attraction force from control points for a position.
 */
function calculateAttractionForPosition(
  position: Point2D,
  controlPoints: Point2D[],
  strength: number
): Point2D {
  let force: Point2D = [0, 0];
  const searchRadius = 0.3;
  const minDistance = 0.01;
  
  for (const controlPoint of controlPoints) {
    const dx = controlPoint[0] - position[0];
    const dy = controlPoint[1] - position[1];
    const r2 = dx * dx + dy * dy;
    const r = Math.sqrt(r2);
    
    if (r > searchRadius || r < 1e-10) continue;
    
    const effectiveR = Math.max(r, minDistance);
    const effectiveR2 = effectiveR * effectiveR;
    const magnitude = (strength * minDistance * minDistance) / effectiveR2;
    
    force[0] += (dx / r) * magnitude;
    force[1] += (dy / r) * magnitude;
  }
  
  return force;
}

/**
 * Calculates spring force from adjacent points on the same edge and vertices.
 */
function calculateSpringForce(
  linePoint: LinePoint,
  canonicalEdge: CanonicalEdge,
  vertexMap: Map<string, Point2D>,
  springConstant: number
): Point2D {
  let force: Point2D = [0, 0];
  const edgePoints = canonicalEdge.linePoints;
  
  // Find adjacent points on the same edge
  const pointIndex = linePoint.pointIndex;
  if (pointIndex > 0) {
    const prevPoint = edgePoints[pointIndex - 1];
    const dx = prevPoint.position[0] - linePoint.position[0];
    const dy = prevPoint.position[1] - linePoint.position[1];
    const currentLength = Math.sqrt(dx * dx + dy * dy);
    
    if (currentLength > 1e-10) {
      const restLength = linePoint.restLength;
      const displacement = currentLength - restLength;
      const magnitude = springConstant * displacement;
      
      force[0] += (dx / currentLength) * magnitude;
      force[1] += (dy / currentLength) * magnitude;
    }
  }
  
  if (pointIndex < edgePoints.length - 1) {
    const nextPoint = edgePoints[pointIndex + 1];
    const dx = nextPoint.position[0] - linePoint.position[0];
    const dy = nextPoint.position[1] - linePoint.position[1];
    const currentLength = Math.sqrt(dx * dx + dy * dy);
    
    if (currentLength > 1e-10) {
      const restLength = linePoint.restLength;
      const displacement = currentLength - restLength;
      const magnitude = springConstant * displacement;
      
      force[0] += (dx / currentLength) * magnitude;
      force[1] += (dy / currentLength) * magnitude;
    }
  }
  
  // Add spring force from vertices (endpoints of the edge)
  // Find vertices that match the edge endpoints
  const startKey = `${canonicalEdge.startPoint[0]},${canonicalEdge.startPoint[1]}`;
  const endKey = `${canonicalEdge.endPoint[0]},${canonicalEdge.endPoint[1]}`;
  
  // If this is the first point (pointIndex 0), connect to start vertex
  if (pointIndex === 0) {
    const startVertex = vertexMap.get(startKey);
    if (startVertex) {
      const dx = startVertex[0] - linePoint.position[0];
      const dy = startVertex[1] - linePoint.position[1];
      const currentLength = Math.sqrt(dx * dx + dy * dy);
      
      if (currentLength > 1e-10) {
        const restLength = linePoint.restLength;
        const displacement = currentLength - restLength;
        const magnitude = springConstant * displacement;
        
        force[0] += (dx / currentLength) * magnitude;
        force[1] += (dy / currentLength) * magnitude;
      }
    }
  }
  
  // If this is the last point, connect to end vertex
  if (pointIndex === edgePoints.length - 1) {
    const endVertex = vertexMap.get(endKey);
    if (endVertex) {
      const dx = endVertex[0] - linePoint.position[0];
      const dy = endVertex[1] - linePoint.position[1];
      const currentLength = Math.sqrt(dx * dx + dy * dy);
      
      if (currentLength > 1e-10) {
        const restLength = linePoint.restLength;
        const displacement = currentLength - restLength;
        const magnitude = springConstant * displacement;
        
        force[0] += (dx / currentLength) * magnitude;
        force[1] += (dy / currentLength) * magnitude;
      }
    }
  }
  
  return force;
}

/**
 * Applies Laplacian smoothing to line points on canonical edges.
 */
function applyLaplacianSmoothing(
  canonicalEdges: Map<number, CanonicalEdge>,
  vertexMap: Map<string, Point2D>,
  strength: number
): void {
  for (const canonicalEdge of canonicalEdges.values()) {
    const points = canonicalEdge.linePoints;
    if (points.length === 0) continue;
    
    const startKey = `${canonicalEdge.startPoint[0]},${canonicalEdge.startPoint[1]}`;
    const endKey = `${canonicalEdge.endPoint[0]},${canonicalEdge.endPoint[1]}`;
    const startVertex = vertexMap.get(startKey);
    const endVertex = vertexMap.get(endKey);
    
    const newPositions: Point2D[] = [];
    
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const currentPos = point.position;
      
      const prevPoint = i > 0 ? points[i - 1] : null;
      const nextPoint = i < points.length - 1 ? points[i + 1] : null;
      
      const isFirstPoint = i === 0;
      const isLastPoint = i === points.length - 1;
      
      if (!prevPoint && !nextPoint) {
        newPositions.push([...currentPos] as Point2D);
        continue;
      }
      
      let avgX = 0;
      let avgY = 0;
      let neighborCount = 0;
      
      if (isFirstPoint && startVertex) {
        avgX += startVertex[0];
        avgY += startVertex[1];
        neighborCount++;
      }
      
      if (prevPoint) {
        avgX += prevPoint.position[0];
        avgY += prevPoint.position[1];
        neighborCount++;
      }
      
      if (nextPoint) {
        avgX += nextPoint.position[0];
        avgY += nextPoint.position[1];
        neighborCount++;
      }
      
      if (isLastPoint && endVertex) {
        avgX += endVertex[0];
        avgY += endVertex[1];
        neighborCount++;
      }
      
      avgX /= neighborCount;
      avgY /= neighborCount;
      
      const newX = currentPos[0] * (1 - strength) + avgX * strength;
      const newY = currentPos[1] * (1 - strength) + avgY * strength;
      
      newPositions.push([newX, newY]);
    }
    
    // Apply new positions
    for (let i = 0; i < points.length; i++) {
      points[i].position[0] = newPositions[i][0];
      points[i].position[1] = newPositions[i][1];
    }
  }
}

/**
 * Runs one iteration of the force simulation.
 */
export function simulateStep(
  canonicalEdges: Map<number, CanonicalEdge>,
  vertexMap: Map<string, Point2D>,
  vertexVelocities: Map<string, Point2D>,
  controlPoints: Point2D[],
  config: SnapConfig
): void {
  const timestep = 0.1;
  
  // Update line points (iterate through canonical edges to avoid duplicates)
  for (const canonicalEdge of canonicalEdges.values()) {
    for (const linePoint of canonicalEdge.linePoints) {
      const attractionForce = calculateAttractionForPosition(
        linePoint.position,
        controlPoints,
        config.attractionStrength
      );
      
      const springForce = config.springEnabled
        ? calculateSpringForce(
            linePoint,
            canonicalEdge,
            vertexMap,
            config.springStrength
          )
        : [0, 0] as Point2D;
      
      const totalForce: Point2D = [
        attractionForce[0] + springForce[0],
        attractionForce[1] + springForce[1],
      ];
      
      const scaledForce: Point2D = [
        totalForce[0] * timestep,
        totalForce[1] * timestep,
      ];
      
      linePoint.velocity[0] = linePoint.velocity[0] * config.damping + scaledForce[0];
      linePoint.velocity[1] = linePoint.velocity[1] * config.damping + scaledForce[1];
      
      const velMag = Math.sqrt(
        linePoint.velocity[0] ** 2 + linePoint.velocity[1] ** 2
      );
      const maxVelocity = 0.05;
      if (velMag > maxVelocity) {
        const scale = maxVelocity / velMag;
        linePoint.velocity[0] *= scale;
        linePoint.velocity[1] *= scale;
      }
      
      linePoint.position[0] += linePoint.velocity[0];
      linePoint.position[1] += linePoint.velocity[1];
    }
  }
  
  // Update vertices if enabled
  if (config.attractVertices) {
    for (const [key, vertex] of vertexMap) {
      let velocity = vertexVelocities.get(key);
      if (!velocity) {
        velocity = [0, 0];
        vertexVelocities.set(key, velocity);
      }
      
      const attractionForce = calculateAttractionForPosition(
        vertex,
        controlPoints,
        config.attractionStrength
      );
      
      const scaledForce: Point2D = [
        attractionForce[0] * timestep,
        attractionForce[1] * timestep,
      ];
      
      velocity[0] = velocity[0] * config.damping + scaledForce[0];
      velocity[1] = velocity[1] * config.damping + scaledForce[1];
      
      const velMag = Math.sqrt(velocity[0] ** 2 + velocity[1] ** 2);
      const maxVelocity = 0.05;
      if (velMag > maxVelocity) {
        const scale = maxVelocity / velMag;
        velocity[0] *= scale;
        velocity[1] *= scale;
      }
      
      vertex[0] += velocity[0];
      vertex[1] += velocity[1];
    }
  }
  
  // Apply Laplacian smoothing if enabled
  if (config.smoothingEnabled) {
    applyLaplacianSmoothing(canonicalEdges, vertexMap, config.smoothingStrength);
  }
}

/**
 * Creates or updates a canonical vertex map.
 * Uses the provided vertexMap if available (with simulated positions), otherwise creates from edges/cells.
 */
function getCanonicalVertexMap(
  originalCells: VoronoiCell[],
  canonicalEdges: Map<number, CanonicalEdge>,
  simulatedVertexMap?: Map<string, Point2D>
): Map<string, Point2D> {
  // If we have a simulated vertex map, use it (it has updated positions)
  if (simulatedVertexMap) {
    return simulatedVertexMap;
  }
  
  // Otherwise, create from canonical edges and original cells
  const vertexMap = new Map<string, Point2D>();
  const eps = 1e-6;
  
  // Add all edge endpoints as canonical vertices
  for (const canonicalEdge of canonicalEdges.values()) {
    const startKey = `${canonicalEdge.startPoint[0].toFixed(10)},${canonicalEdge.startPoint[1].toFixed(10)}`;
    const endKey = `${canonicalEdge.endPoint[0].toFixed(10)},${canonicalEdge.endPoint[1].toFixed(10)}`;
    
    if (!vertexMap.has(startKey)) {
      vertexMap.set(startKey, [...canonicalEdge.startPoint]);
    }
    if (!vertexMap.has(endKey)) {
      vertexMap.set(endKey, [...canonicalEdge.endPoint]);
    }
  }
  
  // Also add all original cell vertices (in case some aren't edge endpoints)
  for (const cell of originalCells) {
    for (const vertex of cell.polygon) {
      const key = `${vertex[0].toFixed(10)},${vertex[1].toFixed(10)}`;
      if (!vertexMap.has(key)) {
        vertexMap.set(key, [...vertex]);
      }
    }
  }
  
  return vertexMap;
}

/**
 * Creates a consistent vertex key from coordinates.
 */
function createVertexKey(point: Point2D): string {
  return `${point[0].toFixed(10)},${point[1].toFixed(10)}`;
}

/**
 * Finds the canonical vertex key for a given point.
 * First tries exact key match, then falls back to proximity search.
 */
function findCanonicalVertexKey(
  point: Point2D,
  vertexMap: Map<string, Point2D>,
  eps: number = 1e-6
): string | null {
  // First try exact key match
  const exactKey = createVertexKey(point);
  if (vertexMap.has(exactKey)) {
    return exactKey;
  }
  
  // Fall back to proximity search
  for (const [key, vertex] of vertexMap) {
    if (Math.abs(vertex[0] - point[0]) < eps && Math.abs(vertex[1] - point[1]) < eps) {
      return key;
    }
  }
  return null;
}

/**
 * Reconstructs Voronoi cells from canonical edges, ensuring vertices are shared.
 */
export function reconstructCells(
  originalCells: VoronoiCell[],
  cellEdges: CellEdge[],
  canonicalEdges: Map<number, CanonicalEdge>,
  simulatedVertexMap?: Map<string, Point2D>
): VoronoiCell[] {
  const newCells: VoronoiCell[] = [];
  
  // Get canonical vertex map - use simulated positions if available
  const canonicalVertexMap = getCanonicalVertexMap(originalCells, canonicalEdges, simulatedVertexMap);
  
  // Create a map from cell index to its edges (by vertex pair)
  const cellEdgeMap = new Map<number, Map<string, CellEdge>>();
  for (const cellEdge of cellEdges) {
    if (!cellEdgeMap.has(cellEdge.cellIndex)) {
      cellEdgeMap.set(cellEdge.cellIndex, new Map());
    }
    const edgeMap = cellEdgeMap.get(cellEdge.cellIndex)!;
    const key1 = `${cellEdge.startVertexIndex},${cellEdge.endVertexIndex}`;
    const key2 = `${cellEdge.endVertexIndex},${cellEdge.startVertexIndex}`;
    edgeMap.set(key1, cellEdge);
    edgeMap.set(key2, cellEdge);
  }
  
  // Reconstruct each cell
  for (let cellIndex = 0; cellIndex < originalCells.length; cellIndex++) {
    const originalCell = originalCells[cellIndex];
    const vertexToEdgeMap = cellEdgeMap.get(cellIndex);
    
    if (!vertexToEdgeMap) {
      newCells.push(originalCell);
      continue;
    }
    
    const newPolygon: Point2D[] = [];
    const originalPolygon = originalCell.polygon;
    const eps = 1e-6;
    
    // Reconstruct polygon by following edges in order
    for (let i = 0; i < originalPolygon.length; i++) {
      const startVertex = i;
      const endVertex = (i + 1) % originalPolygon.length;
      
      // Find edge matching this vertex pair
      const key = `${startVertex},${endVertex}`;
      const matchingCellEdge = vertexToEdgeMap.get(key);
      
      if (matchingCellEdge) {
        const canonicalEdge = canonicalEdges.get(matchingCellEdge.canonicalEdgeId);
        if (canonicalEdge && canonicalEdge.linePoints.length > 0) {
          const points = canonicalEdge.linePoints;
          const pointsToAdd = matchingCellEdge.isReversed 
            ? [...points].reverse() 
            : [...points];
          
          // Get canonical vertex keys for start and end (use original positions to find keys)
          const startVertexPos = originalPolygon[startVertex];
          const endVertexPos = originalPolygon[endVertex];
          const startKey = findCanonicalVertexKey(startVertexPos, canonicalVertexMap, eps);
          const endKey = findCanonicalVertexKey(endVertexPos, canonicalVertexMap, eps);
          
          // Add start vertex (shared reference) - only if this is the first edge or vertex changed
          if (i === 0 || newPolygon.length === 0) {
            // First vertex of polygon
            if (startKey && canonicalVertexMap.has(startKey)) {
              newPolygon.push(canonicalVertexMap.get(startKey)!);
            } else {
              // Fallback: use line point position
              if (pointsToAdd.length > 0) {
                newPolygon.push([...pointsToAdd[0].position]);
              }
            }
          }
          
          // Add intermediate line points (skip first and last as they're vertices)
          for (let j = 1; j < pointsToAdd.length - 1; j++) {
            const point = pointsToAdd[j];
            if (distance(newPolygon[newPolygon.length - 1], point.position) > eps) {
              newPolygon.push([...point.position]);
            }
          }
          
          // Add end vertex (shared reference)
          if (endKey && canonicalVertexMap.has(endKey)) {
            const sharedVertex = canonicalVertexMap.get(endKey)!;
            // Only add if different from last point
            if (distance(newPolygon[newPolygon.length - 1], sharedVertex) > eps) {
              newPolygon.push(sharedVertex);
            }
          } else {
            // Fallback: use last line point position
            if (pointsToAdd.length > 0) {
              const lastPoint = pointsToAdd[pointsToAdd.length - 1];
              if (distance(newPolygon[newPolygon.length - 1], lastPoint.position) > eps) {
                newPolygon.push([...lastPoint.position]);
              }
            }
          }
        }
      } else {
        // Fallback: use original edge with shared vertices
        const startVertexPos = originalPolygon[startVertex];
        const endVertexPos = originalPolygon[endVertex];
        const startKey = findCanonicalVertexKey(startVertexPos, canonicalVertexMap, eps);
        const endKey = findCanonicalVertexKey(endVertexPos, canonicalVertexMap, eps);
        
        if (i === 0 || newPolygon.length === 0) {
          // First vertex
          if (startKey && canonicalVertexMap.has(startKey)) {
            newPolygon.push(canonicalVertexMap.get(startKey)!);
          } else {
            newPolygon.push([...startVertexPos]);
          }
        }
        
        // Add end vertex
        if (endKey && canonicalVertexMap.has(endKey)) {
          const sharedVertex = canonicalVertexMap.get(endKey)!;
          if (newPolygon.length === 0 || 
              distance(newPolygon[newPolygon.length - 1], sharedVertex) > eps) {
            newPolygon.push(sharedVertex);
          }
        } else {
          if (newPolygon.length === 0 || 
              distance(newPolygon[newPolygon.length - 1], endVertexPos) > eps) {
            newPolygon.push([...endVertexPos]);
          }
        }
      }
    }
    
    // Ensure polygon is closed with shared vertex reference
    if (newPolygon.length > 0) {
      const first = newPolygon[0];
      const last = newPolygon[newPolygon.length - 1];
      // Check if they're the same reference OR very close
      if (first !== last && distance(first, last) > eps) {
        // Use the first vertex reference to close the polygon (ensures same object reference)
        newPolygon.push(first);
      } else if (first !== last && distance(first, last) <= eps) {
        // They're close but different objects - replace last with first reference
        newPolygon[newPolygon.length - 1] = first;
      }
    }
    
    newCells.push({
      polygon: newPolygon.length > 0 ? newPolygon : originalCell.polygon,
      siteIndex: originalCell.siteIndex,
    });
  }
  
  return newCells;
}

/**
 * Applies force-directed snapping to Voronoi cells.
 * This is a legacy function - use SnapManager for incremental execution.
 */
export function snapEdgesToFeatures(
  cells: VoronoiCell[],
  featurePoints: Point2D[],
  config: SnapConfig
): VoronoiCell[] {
  if (!config.enabled) {
    return cells;
  }

  try {
    // Extract edges and create canonical edge map
    const { cellEdges, canonicalEdges } = extractCellEdges(cells);
    
    // Discretize canonical edges into particles
    discretizeEdges(canonicalEdges, config.segmentSpacing);
    
    // Collect all vertices from cells
    const vertexMap = new Map<string, Point2D>();
    
    for (const cell of cells) {
      for (const vertex of cell.polygon) {
        const key = `${vertex[0]},${vertex[1]}`;
        if (!vertexMap.has(key)) {
          vertexMap.set(key, [...vertex]);
        }
      }
    }
    
    // Initialize vertex velocities
    const vertexVelocities = new Map<string, Point2D>();
    for (const key of vertexMap.keys()) {
      vertexVelocities.set(key, [0, 0]);
    }
    
    // Generate control points
    const controlPoints = createControlPoints(config.controlPointSource, {
      circleCount: config.circleCount,
      circleRadius: config.circleRadius,
      worleyPointCount: config.worleyPointCount,
      worleyThreshold: config.worleyThreshold,
      worleySeed: config.worleySeed,
    });
    
    // Combine feature points with control points
    const allControlPoints = [...featurePoints, ...controlPoints];
    
    // Run simulation
    let totalIterations = 0;
    const maxIterations = config.maxIterations > 0 ? config.maxIterations : Infinity;
    
    while (totalIterations < maxIterations) {
      simulateStep(
        canonicalEdges,
        vertexMap,
        vertexVelocities,
        allControlPoints,
        config
      );
      
      totalIterations += config.iterations;
      
      if (totalIterations >= maxIterations) {
        break;
      }
    }
    
    // Reconstruct cells from canonical edges (pass simulated vertex map)
    const reconstructed = reconstructCells(cells, cellEdges, canonicalEdges, vertexMap);
    
    // Validate: check if reconstruction produced valid cells
    const hasInvalidCells = reconstructed.some(cell => 
      cell.polygon.length < 3 || 
      cell.polygon.some(p => !isFinite(p[0]) || !isFinite(p[1]) || 
                            Math.abs(p[0]) > 10 || Math.abs(p[1]) > 10)
    );
    
    if (hasInvalidCells) {
      console.warn("Edge snapping produced invalid cells, returning original cells");
      return cells;
    }
    
    return reconstructed;
  } catch (error) {
    console.error("Error in edge snapping:", error);
    return cells;
  }
}

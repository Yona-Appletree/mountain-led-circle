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
  cellIndex: number;      // Index of the parent cell
  edgeIndex: number;      // Index of the edge within the cell
  pointIndex: number;     // Index within the edge (0 = start, N = end)
  restLength: number;     // Rest length to next point (for spring forces)
  originalPosition: Point2D;
}

/**
 * Represents an edge of a Voronoi cell.
 */
interface CellEdge {
  cellIndex: number;
  startVertexIndex: number;  // Index within the cell's polygon
  endVertexIndex: number;    // Index within the cell's polygon
  startPoint: Point2D;
  endPoint: Point2D;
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
 * Extracts edges from Voronoi cells.
 */
export function extractCellEdges(cells: VoronoiCell[]): CellEdge[] {
  const edges: CellEdge[] = [];
  
  for (let cellIndex = 0; cellIndex < cells.length; cellIndex++) {
    const cell = cells[cellIndex];
    const polygon = cell.polygon;
    
    for (let i = 0; i < polygon.length; i++) {
      const startVertex = i;
      const endVertex = (i + 1) % polygon.length;
      
      edges.push({
        cellIndex,
        startVertexIndex: startVertex,
        endVertexIndex: endVertex,
        startPoint: polygon[startVertex],
        endPoint: polygon[endVertex],
      });
    }
  }
  
  return edges;
}

/**
 * Discretizes cell edges into equally spaced points.
 */
export function discretizeEdges(
  cells: VoronoiCell[],
  edges: CellEdge[],
  spacing: number
): LinePoint[] {
  const linePoints: LinePoint[] = [];
  
  for (let edgeIdx = 0; edgeIdx < edges.length; edgeIdx++) {
    const edge = edges[edgeIdx];
    const segLength = distance(edge.startPoint, edge.endPoint);
    const numPoints = Math.max(1, Math.ceil(segLength / spacing));
    const restLength = segLength / numPoints;
    
    for (let i = 0; i <= numPoints; i++) {
      const t = i / numPoints;
      const x = edge.startPoint[0] + t * (edge.endPoint[0] - edge.startPoint[0]);
      const y = edge.startPoint[1] + t * (edge.endPoint[1] - edge.startPoint[1]);
      const position: Point2D = [x, y];
      
      linePoints.push({
        position,
        velocity: [0, 0],
        cellIndex: edge.cellIndex,
        edgeIndex: edgeIdx,
        pointIndex: i,
        restLength: restLength,
        originalPosition: [...position] as Point2D,
      });
    }
  }
  
  return linePoints;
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
  allLinePoints: LinePoint[],
  edges: CellEdge[],
  cells: VoronoiCell[],
  springConstant: number
): Point2D {
  let force: Point2D = [0, 0];
  
  // Find adjacent points on the same edge
  for (const otherPoint of allLinePoints) {
    if (otherPoint.edgeIndex !== linePoint.edgeIndex) continue;
    
    const indexDiff = Math.abs(otherPoint.pointIndex - linePoint.pointIndex);
    if (indexDiff !== 1) continue;
    
    const dx = otherPoint.position[0] - linePoint.position[0];
    const dy = otherPoint.position[1] - linePoint.position[1];
    const currentLength = Math.sqrt(dx * dx + dy * dy);
    
    if (currentLength < 1e-10) continue;
    
    const restLength = linePoint.restLength;
    const displacement = currentLength - restLength;
    const magnitude = springConstant * displacement;
    
    force[0] += (dx / currentLength) * magnitude;
    force[1] += (dy / currentLength) * magnitude;
  }
  
  // Add spring force from vertices (endpoints of the edge)
  const edge = edges[linePoint.edgeIndex];
  const cell = cells[edge.cellIndex];
  
  // If this is the first point (pointIndex 0), connect to start vertex
  if (linePoint.pointIndex === 0) {
    const startVertex = cell.polygon[edge.startVertexIndex];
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
  
  // If this is the last point, connect to end vertex
  const pointsOnEdge = allLinePoints.filter(p => p.edgeIndex === linePoint.edgeIndex);
  const maxPointIndex = Math.max(...pointsOnEdge.map(p => p.pointIndex));
  
  if (linePoint.pointIndex === maxPointIndex) {
    const endVertex = cell.polygon[edge.endVertexIndex];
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
  
  return force;
}

/**
 * Applies Laplacian smoothing to line points on the same edge.
 */
function applyLaplacianSmoothing(
  linePoints: LinePoint[],
  edges: CellEdge[],
  cells: VoronoiCell[],
  strength: number
): void {
  const pointsByEdge = new Map<number, LinePoint[]>();
  for (const linePoint of linePoints) {
    if (!pointsByEdge.has(linePoint.edgeIndex)) {
      pointsByEdge.set(linePoint.edgeIndex, []);
    }
    pointsByEdge.get(linePoint.edgeIndex)!.push(linePoint);
  }
  
  const newPositions = new Map<LinePoint, Point2D>();
  
  for (const [edgeIdx, points] of pointsByEdge) {
    const edge = edges[edgeIdx];
    const cell = cells[edge.cellIndex];
    const startVertex = cell.polygon[edge.startVertexIndex];
    const endVertex = cell.polygon[edge.endVertexIndex];
    
    const sortedPoints = [...points].sort((a, b) => a.pointIndex - b.pointIndex);
    
    for (let i = 0; i < sortedPoints.length; i++) {
      const point = sortedPoints[i];
      const currentPos = point.position;
      
      const prevPoint = i > 0 ? sortedPoints[i - 1] : null;
      const nextPoint = i < sortedPoints.length - 1 ? sortedPoints[i + 1] : null;
      
      const isFirstPoint = point.pointIndex === 0;
      const isLastPoint = point.pointIndex === sortedPoints[sortedPoints.length - 1].pointIndex;
      
      if (!prevPoint && !nextPoint) {
        newPositions.set(point, [...currentPos] as Point2D);
        continue;
      }
      
      let avgX = 0;
      let avgY = 0;
      let neighborCount = 0;
      
      if (isFirstPoint) {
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
      
      if (isLastPoint) {
        avgX += endVertex[0];
        avgY += endVertex[1];
        neighborCount++;
      }
      
      avgX /= neighborCount;
      avgY /= neighborCount;
      
      const newX = currentPos[0] * (1 - strength) + avgX * strength;
      const newY = currentPos[1] * (1 - strength) + avgY * strength;
      
      newPositions.set(point, [newX, newY]);
    }
  }
  
  for (const [point, newPos] of newPositions) {
    point.position[0] = newPos[0];
    point.position[1] = newPos[1];
  }
}

/**
 * Runs one iteration of the force simulation.
 */
export function simulateStep(
  linePoints: LinePoint[],
  edges: CellEdge[],
  cells: VoronoiCell[],
  vertices: Point2D[],
  vertexVelocities: Point2D[],
  controlPoints: Point2D[],
  config: SnapConfig
): void {
  const timestep = 0.1;
  
  // Update line points
  for (const linePoint of linePoints) {
    const attractionForce = calculateAttractionForPosition(
      linePoint.position,
      controlPoints,
      config.attractionStrength
    );
    
    const springForce = config.springEnabled
      ? calculateSpringForce(
          linePoint,
          linePoints,
          edges,
          cells,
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
  
  // Update vertices if enabled
  if (config.attractVertices) {
    for (let i = 0; i < vertices.length; i++) {
      const vertex = vertices[i];
      const velocity = vertexVelocities[i];
      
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
    applyLaplacianSmoothing(linePoints, edges, cells, config.smoothingStrength);
  }
}

/**
 * Reconstructs Voronoi cells from line points.
 */
export function reconstructCells(
  linePoints: LinePoint[],
  originalCells: VoronoiCell[],
  edges: CellEdge[]
): VoronoiCell[] {
  const newCells: VoronoiCell[] = [];
  
  // Group points by cell and edge index
  const cellEdgePoints = new Map<number, Map<number, LinePoint[]>>();
  
  for (const linePoint of linePoints) {
    if (!cellEdgePoints.has(linePoint.cellIndex)) {
      cellEdgePoints.set(linePoint.cellIndex, new Map());
    }
    const edgeMap = cellEdgePoints.get(linePoint.cellIndex)!;
    
    if (!edgeMap.has(linePoint.edgeIndex)) {
      edgeMap.set(linePoint.edgeIndex, []);
    }
    edgeMap.get(linePoint.edgeIndex)!.push(linePoint);
  }
  
  // Create a map from vertex pairs to edge indices for each cell
  const cellEdgeMap = new Map<number, Map<string, number>>();
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    if (!cellEdgeMap.has(edge.cellIndex)) {
      cellEdgeMap.set(edge.cellIndex, new Map());
    }
    const edgeMap = cellEdgeMap.get(edge.cellIndex)!;
    const key1 = `${edge.startVertexIndex},${edge.endVertexIndex}`;
    const key2 = `${edge.endVertexIndex},${edge.startVertexIndex}`;
    edgeMap.set(key1, i);
    edgeMap.set(key2, i);
  }
  
  // Reconstruct each cell
  for (let cellIndex = 0; cellIndex < originalCells.length; cellIndex++) {
    const originalCell = originalCells[cellIndex];
    const edgeMap = cellEdgePoints.get(cellIndex);
    
    if (!edgeMap) {
      newCells.push(originalCell);
      continue;
    }
    
    const newPolygon: Point2D[] = [];
    const originalPolygon = originalCell.polygon;
    const vertexToEdgeMap = cellEdgeMap.get(cellIndex);
    
    // Reconstruct polygon by following edges in order
    for (let i = 0; i < originalPolygon.length; i++) {
      const startVertex = i;
      const endVertex = (i + 1) % originalPolygon.length;
      
      // Find edge matching this vertex pair
      let matchingEdgeIndex: number | undefined;
      if (vertexToEdgeMap) {
        const key = `${startVertex},${endVertex}`;
        matchingEdgeIndex = vertexToEdgeMap.get(key);
      }
      
      if (matchingEdgeIndex !== undefined) {
        const edgePoints = edgeMap.get(matchingEdgeIndex);
        if (edgePoints) {
          const matchingEdge = edges[matchingEdgeIndex];
          const sortedPoints = [...edgePoints].sort((a, b) => a.pointIndex - b.pointIndex);
          const isReversed = Math.abs(matchingEdge.startPoint[0] - originalPolygon[startVertex][0]) > 1e-6 ||
                            Math.abs(matchingEdge.startPoint[1] - originalPolygon[startVertex][1]) > 1e-6;
          const pointsToAdd = isReversed ? [...sortedPoints].reverse() : sortedPoints;
          
          for (const point of pointsToAdd) {
            if (newPolygon.length === 0 || 
                distance(newPolygon[newPolygon.length - 1], point.position) > 1e-6) {
              newPolygon.push([...point.position]);
            }
          }
        }
      } else {
        // Fallback: use original edge
        if (newPolygon.length === 0 || 
            distance(newPolygon[newPolygon.length - 1], originalPolygon[endVertex]) > 1e-6) {
          newPolygon.push([...originalPolygon[endVertex]]);
        }
      }
    }
    
    // Ensure polygon is closed
    if (newPolygon.length > 0) {
      const first = newPolygon[0];
      const last = newPolygon[newPolygon.length - 1];
      if (distance(first, last) > 1e-6) {
        newPolygon.push([...first]);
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
 */
export function snapEdgesToFeatures(
  cells: VoronoiCell[],
  featurePoints: Point2D[],
  config: SnapConfig
): VoronoiCell[] {
  if (!config.enabled || featurePoints.length === 0) {
    return cells;
  }

  try {
    // Extract edges from cells
    const edges = extractCellEdges(cells);
    
    // Discretize edges into particles
    const linePoints = discretizeEdges(cells, edges, config.segmentSpacing);
    
    if (linePoints.length === 0) {
      return cells;
    }
    
    // Collect all vertices from cells
    const vertexMap = new Map<string, { vertex: Point2D; index: number }>();
    const vertices: Point2D[] = [];
    let vertexIndex = 0;
    
    for (const cell of cells) {
      for (const vertex of cell.polygon) {
        const key = `${vertex[0]},${vertex[1]}`;
        if (!vertexMap.has(key)) {
          vertices.push([...vertex]);
          vertexMap.set(key, { vertex: vertices[vertices.length - 1], index: vertexIndex++ });
        }
      }
    }
    
    // Initialize vertex velocities
    const vertexVelocities: Point2D[] = vertices.map(() => [0, 0]);
    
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
        linePoints,
        edges,
        cells,
        vertices,
        vertexVelocities,
        allControlPoints,
        config
      );
      
      totalIterations += config.iterations;
      
      if (totalIterations >= maxIterations) {
        break;
      }
    }
    
    // Reconstruct cells from line points
    const reconstructed = reconstructCells(linePoints, cells, edges);
    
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

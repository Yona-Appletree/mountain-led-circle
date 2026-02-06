import type { Point2D } from "../types/point";
import { distance } from "../geometry/point";
// @ts-ignore - worley-noise doesn't have proper TypeScript definitions
import Worley from "worley-noise";

// Type augmentation for worley-noise
declare module "worley-noise" {
  interface WorleyOptions {
    numPoints?: number;
  }
}

/**
 * Configuration for the snapping test simulation.
 */
export interface SnapTestConfig {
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
 * Default configuration values.
 */
export function getDefaultSnapTestConfig(): SnapTestConfig {
  return {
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
    maxIterations: 100, // 0 = unlimited
  };
}

/**
 * Represents a point on a line segment.
 */
export interface LinePoint {
  position: Point2D;
  velocity: Point2D;
  segmentIndex: number;  // Index of the parent line segment
  originalPosition: Point2D;
  pointIndex: number;     // Index within the segment (0 = start, N = end)
  restLength: number;     // Rest length to next point (for spring forces)
}

/**
 * Represents a line segment with start and end vertex indices.
 */
export interface LineSegment {
  startVertexIndex: number;
  endVertexIndex: number;
  startPoint: Point2D;
  endPoint: Point2D;
}

/**
 * Grid data structure containing vertices and line segments.
 */
export interface GridData {
  vertices: Point2D[];
  segments: LineSegment[];
}

/**
 * Creates a 3x3 grid (tic-tac-toe board) with vertices and line segments.
 * Grid spans from [-1, 1] in both X and Y.
 */
export function createGridData(): GridData {
  const vertices: Point2D[] = [];
  const segments: LineSegment[] = [];
  
  // Create 4x4 grid of vertices
  // X positions: [-1, -1/3, 1/3, 1]
  // Y positions: [-1, -1/3, 1/3, 1]
  const xPositions = [-1, -1/3, 1/3, 1];
  const yPositions = [-1, -1/3, 1/3, 1];
  
  // Generate vertices
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      vertices.push([xPositions[x], yPositions[y]]);
    }
  }
  
  // Generate horizontal line segments (12 segments)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const startIdx = row * 4 + col;
      const endIdx = row * 4 + col + 1;
      segments.push({
        startVertexIndex: startIdx,
        endVertexIndex: endIdx,
        startPoint: vertices[startIdx],
        endPoint: vertices[endIdx],
      });
    }
  }
  
  // Generate vertical line segments (12 segments)
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 3; row++) {
      const startIdx = row * 4 + col;
      const endIdx = (row + 1) * 4 + col;
      segments.push({
        startVertexIndex: startIdx,
        endVertexIndex: endIdx,
        startPoint: vertices[startIdx],
        endPoint: vertices[endIdx],
      });
    }
  }
  
  return { vertices, segments };
}

/**
 * Control point source type.
 */
export type ControlPointSource = "circle" | "worley";

/**
 * Generates control points in a circular ring.
 * @param count Number of points (default: 100)
 * @param radius Radius of the circle (default: 0.5)
 * @param center Center point (default: [0, 0])
 */
export function createCircleControlPoints(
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
 * Simple seeded random number generator (Linear Congruential Generator).
 * Returns a function that generates deterministic random numbers based on seed.
 */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2**32;
    return state / 2**32;
  };
}

/**
 * Generates control points using Worley noise threshold sampling.
 * Samples random points in [0,1] space and keeps those where Worley noise exceeds threshold.
 * @param pointCount Number of candidate points to sample (default: 1000)
 * @param threshold Noise threshold (0-1, default: 0.5)
 * @param seed Random seed for Worley noise and point sampling (default: random)
 * @returns Control points in [-1, 1] coordinate space
 */
export function createWorleyControlPoints(
  pointCount: number = 1000,
  threshold: number = 0.5,
  seed?: number
): Point2D[] {
  // Use provided seed or generate one
  const actualSeed = seed ?? Math.floor(Math.random() * 1000000);
  
  // Initialize Worley noise generator with random feature points
  // numPoints determines how many feature points are generated
  // Using a reasonable number for good coverage
  const numFeaturePoints = 50;
  const worley = new Worley({
    numPoints: numFeaturePoints,
    seed: actualSeed,
  });
  
  // Create seeded random number generator for deterministic point sampling
  // Use offset seed to avoid correlation with Worley noise seed
  const random = seededRandom(actualSeed + 1000);
  
  const points: Point2D[] = [];
  
  // Sample random points in [0, 1] space using seeded RNG for determinism
  for (let i = 0; i < pointCount; i++) {
    const x = random();
    const y = random();
    
    // Get Worley noise value at this point
    // Worley noise returns distance to nearest feature point
    // k=1 means use the closest point
    // @ts-ignore - worley-noise type definitions incomplete
    const noiseValue: number = worley.getEuclidean({ x, y }, 1);
    
    // Worley noise returns distance values that can vary
    // We want to normalize and threshold: keep points where noise is BELOW threshold
    // (closer to feature points = lower distance = more interesting)
    // First, we need to normalize the value. Since distances vary, we'll use a relative approach
    // For simplicity, we'll keep points where the normalized distance is below threshold
    // Lower threshold = more points kept (closer to feature points)
    
    // Normalize: assume max distance is around 1.0 (diagonal of unit square)
    // Invert so higher values mean closer to feature points
    const normalizedValue = 1 - Math.min((noiseValue as number) / 1.0, 1);
    
    if (normalizedValue > threshold) {
      // Transform from [0, 1] to [-1, 1]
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
 * Discretizes line segments into equally spaced points.
 */
export function discretizeSegments(
  segments: LineSegment[],
  spacing: number
): LinePoint[] {
  const linePoints: LinePoint[] = [];
  
  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const segment = segments[segIdx];
    const segLength = distance(segment.startPoint, segment.endPoint);
    const numPoints = Math.max(1, Math.ceil(segLength / spacing));
    const restLength = segLength / numPoints; // Rest length between adjacent points
    
    for (let i = 0; i <= numPoints; i++) {
      const t = i / numPoints;
      const x = segment.startPoint[0] + t * (segment.endPoint[0] - segment.startPoint[0]);
      const y = segment.startPoint[1] + t * (segment.endPoint[1] - segment.startPoint[1]);
      const position: Point2D = [x, y];
      
      linePoints.push({
        position,
        velocity: [0, 0],
        segmentIndex: segIdx,
        originalPosition: [...position] as Point2D,
        pointIndex: i,
        restLength: restLength,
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
  const searchRadius = 0.3; // Only consider nearby control points
  const minDistance = 0.01; // Minimum distance to prevent huge forces
  
  for (const controlPoint of controlPoints) {
    const dx = controlPoint[0] - position[0];
    const dy = controlPoint[1] - position[1];
    const r2 = dx * dx + dy * dy;
    const r = Math.sqrt(r2);
    
    if (r > searchRadius || r < 1e-10) continue;
    
    // Inverse square law attraction, capped at minimum distance
    const effectiveR = Math.max(r, minDistance);
    const effectiveR2 = effectiveR * effectiveR;
    const magnitude = (strength * minDistance * minDistance) / effectiveR2;
    
    force[0] += (dx / r) * magnitude;
    force[1] += (dy / r) * magnitude;
  }
  
  return force;
}

/**
 * Calculates attraction force from control points for a line point.
 */
function calculateAttraction(
  linePoint: LinePoint,
  controlPoints: Point2D[],
  strength: number
): Point2D {
  return calculateAttractionForPosition(linePoint.position, controlPoints, strength);
}

/**
 * Calculates spring force from adjacent points on the same line segment and vertices (Hooke's law).
 */
function calculateSpringForce(
  linePoint: LinePoint,
  allLinePoints: LinePoint[],
  segments: LineSegment[],
  vertices: Point2D[],
  springConstant: number
): Point2D {
  let force: Point2D = [0, 0];
  
  // Find adjacent points on the same segment
  for (const otherPoint of allLinePoints) {
    // Must be on the same segment
    if (otherPoint.segmentIndex !== linePoint.segmentIndex) continue;
    
    // Must be adjacent (pointIndex differs by 1)
    const indexDiff = Math.abs(otherPoint.pointIndex - linePoint.pointIndex);
    if (indexDiff !== 1) continue;
    
    // Calculate displacement from rest length
    const dx = otherPoint.position[0] - linePoint.position[0];
    const dy = otherPoint.position[1] - linePoint.position[1];
    const currentLength = Math.sqrt(dx * dx + dy * dy);
    
    if (currentLength < 1e-10) continue; // Avoid division by zero
    
    // Hooke's law: F = -k * (current_length - rest_length)
    // Direction is from this point toward the other point
    const restLength = linePoint.restLength;
    const displacement = currentLength - restLength;
    const magnitude = springConstant * displacement;
    
    // Apply force in the direction of the other point
    force[0] += (dx / currentLength) * magnitude;
    force[1] += (dy / currentLength) * magnitude;
  }
  
  // Add spring force from vertices (endpoints of the segment)
  const segment = segments[linePoint.segmentIndex];
  
  // If this is the first point (pointIndex 0), connect to start vertex
  if (linePoint.pointIndex === 0) {
    const startVertex = vertices[segment.startVertexIndex];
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
  // We need to find the total number of points on this segment to know if we're last
  const pointsOnSegment = allLinePoints.filter(p => p.segmentIndex === linePoint.segmentIndex);
  const maxPointIndex = Math.max(...pointsOnSegment.map(p => p.pointIndex));
  
  if (linePoint.pointIndex === maxPointIndex) {
    const endVertex = vertices[segment.endVertexIndex];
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
 * Applies Laplacian smoothing to line points on the same segment.
 * Each point is moved toward the average of its neighbors.
 * For points adjacent to vertices, includes the vertex position in the average.
 */
function applyLaplacianSmoothing(
  linePoints: LinePoint[],
  segments: LineSegment[],
  vertices: Point2D[],
  strength: number
): void {
  // Group points by segment
  const pointsBySegment = new Map<number, LinePoint[]>();
  for (const linePoint of linePoints) {
    if (!pointsBySegment.has(linePoint.segmentIndex)) {
      pointsBySegment.set(linePoint.segmentIndex, []);
    }
    pointsBySegment.get(linePoint.segmentIndex)!.push(linePoint);
  }
  
  // Store new positions (don't modify while iterating)
  const newPositions = new Map<LinePoint, Point2D>();
  
  // Apply smoothing to each segment
  for (const [segIdx, points] of pointsBySegment) {
    const segment = segments[segIdx];
    const startVertex = vertices[segment.startVertexIndex];
    const endVertex = vertices[segment.endVertexIndex];
    
    // Sort by pointIndex
    const sortedPoints = [...points].sort((a, b) => a.pointIndex - b.pointIndex);
    
    for (let i = 0; i < sortedPoints.length; i++) {
      const point = sortedPoints[i];
      const currentPos = point.position;
      
      // Find neighbors
      const prevPoint = i > 0 ? sortedPoints[i - 1] : null;
      const nextPoint = i < sortedPoints.length - 1 ? sortedPoints[i + 1] : null;
      
      // Check if this is the first or last point (adjacent to a vertex)
      const isFirstPoint = point.pointIndex === 0;
      const isLastPoint = point.pointIndex === sortedPoints[sortedPoints.length - 1].pointIndex;
      
      if (!prevPoint && !nextPoint) {
        // Single point, no smoothing
        newPositions.set(point, [...currentPos] as Point2D);
        continue;
      }
      
      // Calculate average of neighbors (including vertex if at endpoint)
      let avgX = 0;
      let avgY = 0;
      let neighborCount = 0;
      
      // Include vertex position for first point
      if (isFirstPoint) {
        avgX += startVertex[0];
        avgY += startVertex[1];
        neighborCount++;
      }
      
      // Include previous point if it exists
      if (prevPoint) {
        avgX += prevPoint.position[0];
        avgY += prevPoint.position[1];
        neighborCount++;
      }
      
      // Include next point if it exists
      if (nextPoint) {
        avgX += nextPoint.position[0];
        avgY += nextPoint.position[1];
        neighborCount++;
      }
      
      // Include vertex position for last point
      if (isLastPoint) {
        avgX += endVertex[0];
        avgY += endVertex[1];
        neighborCount++;
      }
      
      avgX /= neighborCount;
      avgY /= neighborCount;
      
      // Interpolate between current position and average
      const newX = currentPos[0] * (1 - strength) + avgX * strength;
      const newY = currentPos[1] * (1 - strength) + avgY * strength;
      
      newPositions.set(point, [newX, newY]);
    }
  }
  
  // Apply new positions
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
  segments: LineSegment[],
  vertices: Point2D[],
  vertexVelocities: Point2D[],
  controlPoints: Point2D[],
  config: SnapTestConfig
): void {
  const timestep = 0.1;
  
  // Update line points
  for (const linePoint of linePoints) {
    // Calculate forces
    const attractionForce = calculateAttraction(
      linePoint,
      controlPoints,
      config.attractionStrength
    );
    
    // Calculate spring forces from adjacent points on same segment and vertices
    const springForce = config.springEnabled
      ? calculateSpringForce(
          linePoint,
          linePoints,
          segments,
          vertices,
          config.springStrength
        )
      : [0, 0] as Point2D;
    
    // Combine forces
    const totalForce: Point2D = [
      attractionForce[0] + springForce[0],
      attractionForce[1] + springForce[1],
    ];
    
    // Apply forces with damping
    const scaledForce: Point2D = [
      totalForce[0] * timestep,
      totalForce[1] * timestep,
    ];
    
    linePoint.velocity[0] = linePoint.velocity[0] * config.damping + scaledForce[0];
    linePoint.velocity[1] = linePoint.velocity[1] * config.damping + scaledForce[1];
    
    // Limit velocity magnitude
    const velMag = Math.sqrt(
      linePoint.velocity[0] ** 2 + linePoint.velocity[1] ** 2
    );
    const maxVelocity = 0.05;
    if (velMag > maxVelocity) {
      const scale = maxVelocity / velMag;
      linePoint.velocity[0] *= scale;
      linePoint.velocity[1] *= scale;
    }
    
    // Update position
    linePoint.position[0] += linePoint.velocity[0];
    linePoint.position[1] += linePoint.velocity[1];
  }
  
  // Update vertices if enabled
  if (config.attractVertices) {
    for (let i = 0; i < vertices.length; i++) {
      const vertex = vertices[i];
      const velocity = vertexVelocities[i];
      
      // Calculate attraction force
      const attractionForce = calculateAttractionForPosition(
        vertex,
        controlPoints,
        config.attractionStrength
      );
      
      // Apply forces with damping
      const scaledForce: Point2D = [
        attractionForce[0] * timestep,
        attractionForce[1] * timestep,
      ];
      
      velocity[0] = velocity[0] * config.damping + scaledForce[0];
      velocity[1] = velocity[1] * config.damping + scaledForce[1];
      
      // Limit velocity magnitude
      const velMag = Math.sqrt(velocity[0] ** 2 + velocity[1] ** 2);
      const maxVelocity = 0.05;
      if (velMag > maxVelocity) {
        const scale = maxVelocity / velMag;
        velocity[0] *= scale;
        velocity[1] *= scale;
      }
      
      // Update position
      vertex[0] += velocity[0];
      vertex[1] += velocity[1];
    }
  }
  
  // Apply Laplacian smoothing if enabled
  if (config.smoothingEnabled) {
    applyLaplacianSmoothing(linePoints, segments, vertices, config.smoothingStrength);
  }
}

/**
 * Runs multiple iterations of the simulation.
 */
export function simulate(
  linePoints: LinePoint[],
  segments: LineSegment[],
  vertices: Point2D[],
  vertexVelocities: Point2D[],
  controlPoints: Point2D[],
  config: SnapTestConfig
): void {
  for (let i = 0; i < config.iterations; i++) {
    simulateStep(linePoints, segments, vertices, vertexVelocities, controlPoints, config);
  }
}

import type { Point2D } from "../types/point";
import type { SnapConfig } from "./snap";
import type { VoronoiTopology, LineSegment, CellSegments } from "./extract-topology";
import { distance } from "../geometry/point";

/**
 * Represents a point on a line segment (similar to snap-test).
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
 * Discretizes line segments into equally spaced points.
 */
export function discretizeSegments(
  segments: LineSegment[],
  vertices: Point2D[],
  spacing: number
): LinePoint[] {
  const linePoints: LinePoint[] = [];
  
  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const segment = segments[segIdx];
    const startPoint = vertices[segment.startVertexIndex];
    const endPoint = vertices[segment.endVertexIndex];
    const segLength = distance(startPoint, endPoint);
    const numPoints = Math.max(1, Math.ceil(segLength / spacing));
    const restLength = segLength / numPoints; // Rest length between adjacent points
    
    for (let i = 0; i <= numPoints; i++) {
      const t = i / numPoints;
      const x = startPoint[0] + t * (endPoint[0] - startPoint[0]);
      const y = startPoint[1] + t * (endPoint[1] - startPoint[1]);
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
    
    const effectiveR = Math.max(r, minDistance);
    const effectiveR2 = effectiveR * effectiveR;
    const magnitude = (strength * minDistance * minDistance) / effectiveR2;
    
    force[0] += (dx / r) * magnitude;
    force[1] += (dy / r) * magnitude;
  }
  
  return force;
}

/**
 * Calculates spring force from adjacent points on the same segment and vertices.
 */
function calculateSpringForce(
  linePoint: LinePoint,
  linePoints: LinePoint[],
  segments: LineSegment[],
  vertices: Point2D[],
  springConstant: number
): Point2D {
  let force: Point2D = [0, 0];
  const segment = segments[linePoint.segmentIndex];
  
  // Find adjacent points on the same segment
  const segmentPoints = linePoints.filter(p => p.segmentIndex === linePoint.segmentIndex);
  const sortedPoints = [...segmentPoints].sort((a, b) => a.pointIndex - b.pointIndex);
  
  const pointIndex = sortedPoints.findIndex(p => 
    p.pointIndex === linePoint.pointIndex && 
    p.segmentIndex === linePoint.segmentIndex
  );
  
  if (pointIndex > 0) {
    const prevPoint = sortedPoints[pointIndex - 1];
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
  
  if (pointIndex < sortedPoints.length - 1) {
    const nextPoint = sortedPoints[pointIndex + 1];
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
  
  // Connect to vertices at segment endpoints
  // Note: rest length for vertex connections should be 0 (vertices are at endpoints)
  if (linePoint.pointIndex === 0) {
    const startVertex = vertices[segment.startVertexIndex];
    const dx = startVertex[0] - linePoint.position[0];
    const dy = startVertex[1] - linePoint.position[1];
    const currentLength = Math.sqrt(dx * dx + dy * dy);
    
    if (currentLength > 1e-10) {
      const restLength = 0; // Vertex should be at the endpoint
      const displacement = currentLength - restLength;
      const magnitude = springConstant * displacement;
      
      force[0] += (dx / currentLength) * magnitude;
      force[1] += (dy / currentLength) * magnitude;
    }
  }
  
  if (linePoint.pointIndex === sortedPoints.length - 1) {
    const endVertex = vertices[segment.endVertexIndex];
    const dx = endVertex[0] - linePoint.position[0];
    const dy = endVertex[1] - linePoint.position[1];
    const currentLength = Math.sqrt(dx * dx + dy * dy);
    
    if (currentLength > 1e-10) {
      const restLength = 0; // Vertex should be at the endpoint
      const displacement = currentLength - restLength;
      const magnitude = springConstant * displacement;
      
      force[0] += (dx / currentLength) * magnitude;
      force[1] += (dy / currentLength) * magnitude;
    }
  }
  
  return force;
}

/**
 * Constrains a point to stay within a circle boundary.
 */
function constrainToCircle(point: Point2D, circle: { center: Point2D; radius: number }): void {
  const dx = point[0] - circle.center[0];
  const dy = point[1] - circle.center[1];
  const dist = Math.sqrt(dx * dx + dy * dy);
  
  if (dist > circle.radius) {
    // Clamp to circle boundary
    const scale = circle.radius / dist;
    point[0] = circle.center[0] + dx * scale;
    point[1] = circle.center[1] + dy * scale;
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
  config: SnapConfig,
  boundaryCircle?: { center: Point2D; radius: number } | null
): void {
  const timestep = 0.1;
  
  // Update line points
  for (const linePoint of linePoints) {
    // Calculate forces
    const attractionForce = calculateAttractionForPosition(
      linePoint.position,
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
 * Reconstructs Voronoi cells from snapped segments and line points.
 * Ensures vertices are shared by reference to prevent duplication.
 */
export function reconstructCellsFromTopology(
  topology: VoronoiTopology,
  linePoints: LinePoint[],
  vertices: Point2D[]
): Array<{ polygon: Point2D[]; siteIndex: number }> {
  const cells: Array<{ polygon: Point2D[]; siteIndex: number }> = [];
  const eps = 1e-6;
  
  // Group line points by segment
  const pointsBySegment = new Map<number, LinePoint[]>();
  for (const linePoint of linePoints) {
    if (!pointsBySegment.has(linePoint.segmentIndex)) {
      pointsBySegment.set(linePoint.segmentIndex, []);
    }
    pointsBySegment.get(linePoint.segmentIndex)!.push(linePoint);
  }
  
  // Sort points within each segment by pointIndex
  for (const [segIdx, points] of pointsBySegment) {
    points.sort((a, b) => a.pointIndex - b.pointIndex);
  }
  
  for (const cellSegments of topology.cells) {
    const polygon: Point2D[] = [];
    
    if (cellSegments.segmentIndices.length === 0) {
      cells.push({ polygon: [], siteIndex: cellSegments.siteIndex });
      continue;
    }
    
    // Build polygon by following segments, ensuring consecutive segments share a vertex
    let currentVertexIdx: number | null = null;
    
    for (let segIdx = 0; segIdx < cellSegments.segmentIndices.length; segIdx++) {
      const segmentIndex = cellSegments.segmentIndices[segIdx];
      const segment = topology.segments[segmentIndex];
      const segmentPoints = pointsBySegment.get(segmentIndex) || [];
      
      // Use stored direction information
      let isReversed = cellSegments.segmentReversed[segIdx] ?? false;
      
      // Get start and end vertex indices for this segment
      let startVertexIdx = isReversed ? segment.endVertexIndex : segment.startVertexIndex;
      let endVertexIdx = isReversed ? segment.startVertexIndex : segment.endVertexIndex;
      
      // Add start vertex if this is the first segment, or if it doesn't match current
      if (segIdx === 0) {
        const startVertex = vertices[startVertexIdx];
        polygon.push(startVertex);
        currentVertexIdx = startVertexIdx;
      } else if (currentVertexIdx !== startVertexIdx) {
        // Current vertex doesn't match start - check if it matches end (need to reverse)
        if (currentVertexIdx === endVertexIdx) {
          // End vertex matches - need to reverse
          isReversed = !isReversed;
          startVertexIdx = segment.endVertexIndex;
          endVertexIdx = segment.startVertexIndex;
        } else {
          // Neither matches - error case, but try to continue
          console.warn(`Segment ${segIdx} doesn't connect properly in cell ${cellSegments.siteIndex}: current=${currentVertexIdx}, start=${startVertexIdx}, end=${endVertexIdx}`);
          // Use whichever is closer
          const startDist = currentVertexIdx !== null 
            ? distance(vertices[currentVertexIdx], vertices[startVertexIdx])
            : Infinity;
          const endDist = currentVertexIdx !== null
            ? distance(vertices[currentVertexIdx], vertices[endVertexIdx])
            : Infinity;
          
          if (endDist < startDist) {
            // End is closer - reverse
            isReversed = !isReversed;
            startVertexIdx = segment.endVertexIndex;
            endVertexIdx = segment.startVertexIndex;
          }
          // Add start vertex
          const startVertex = vertices[startVertexIdx];
          if (polygon.length === 0 || distance(polygon[polygon.length - 1], startVertex) > eps) {
            polygon.push(startVertex);
          }
          currentVertexIdx = startVertexIdx;
        }
      }
      
      // Add intermediate line points
      const startVertex = vertices[startVertexIdx];
      const endVertex = vertices[endVertexIdx];
      const pointsToAdd = isReversed ? [...segmentPoints].reverse() : segmentPoints;
      for (let i = 1; i < pointsToAdd.length - 1; i++) {
        const point = pointsToAdd[i];
        if (polygon.length === 0 || 
            distance(polygon[polygon.length - 1], point.position) > eps) {
          polygon.push([...point.position]); // Copy for intermediate points
        }
      }
      
      // Add end vertex (shared reference)
      if (polygon.length === 0 || distance(polygon[polygon.length - 1], endVertex) > eps) {
        polygon.push(endVertex);
      } else {
        // Replace last point with vertex reference if they're close
        polygon[polygon.length - 1] = endVertex;
      }
      
      currentVertexIdx = endVertexIdx;
    }
    
    // Ensure polygon is closed with shared vertex reference
    if (polygon.length > 0) {
      const first = polygon[0];
      const last = polygon[polygon.length - 1];
      if (first !== last) {
        if (distance(first, last) > eps) {
          // Use the first vertex reference to close the polygon
          polygon.push(first);
        } else {
          // They're close but different objects - replace last with first reference
          polygon[polygon.length - 1] = first;
        }
      }
    }
    
    cells.push({
      polygon: polygon.length > 0 ? polygon : [],
      siteIndex: cellSegments.siteIndex,
    });
  }
  
  return cells;
}

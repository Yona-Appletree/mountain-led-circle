import type { Point2D } from "../../core/types/point";
import { distance } from "../../core/geometry/point";
import type { GridData } from "../../core/voronoi/snap-test";
import type { LinePoint } from "../../core/voronoi/snap-test";

/**
 * Renderer for the snapping test visualization.
 */
export interface SnapTestRenderer {
  canvas: HTMLCanvasElement;
  render(
    gridData: GridData,
    linePoints: LinePoint[],
    controlPoints: Point2D[]
  ): void;
}

/**
 * Creates a renderer for the snapping test visualization.
 */
export function createSnapTestRenderer(canvas: HTMLCanvasElement): SnapTestRenderer {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not get 2D context");
  }

  return {
    canvas,
    render(gridData, linePoints, controlPoints) {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Set up coordinate transformation ([-1, 1] to canvas pixels)
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const scale = Math.min(canvas.width, canvas.height) / 2.2; // Leave some margin

      // Draw background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw grid cells (filled squares)
      drawGridCells(ctx, gridData, centerX, centerY, scale);

      // Draw line segments
      drawLineSegments(ctx, gridData, linePoints, centerX, centerY, scale);

      // Draw control points (red circles)
      drawControlPoints(ctx, controlPoints, centerX, centerY, scale);

      // Draw line points (green circles)
      drawLinePoints(ctx, linePoints, centerX, centerY, scale);

      // Draw vertices (blue circles)
      drawVertices(ctx, gridData.vertices, centerX, centerY, scale);
    },
  };
}

/**
 * Transforms a point from [-1, 1] domain to canvas coordinates.
 */
function transformPoint(
  point: Point2D,
  centerX: number,
  centerY: number,
  scale: number
): [number, number] {
  return [
    centerX + point[0] * scale,
    centerY - point[1] * scale, // Flip Y axis
  ];
}

/**
 * Draws grid cells as filled squares.
 */
function drawGridCells(
  ctx: CanvasRenderingContext2D,
  gridData: GridData,
  centerX: number,
  centerY: number,
  scale: number
): void {
  ctx.fillStyle = "#f0f0f0";
  ctx.strokeStyle = "#cccccc";
  ctx.lineWidth = 1;

  // Draw 9 cells (3x3 grid)
  const cellSize = (2 / 3) * scale; // Each cell is 2/3 of the total size
  
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = -1 + (col * 2 / 3);
      const y = -1 + (row * 2 / 3);
      const [cx, cy] = transformPoint([x, y], centerX, centerY, scale);
      
      ctx.fillRect(cx, cy - cellSize, cellSize, cellSize);
      ctx.strokeRect(cx, cy - cellSize, cellSize, cellSize);
    }
  }
}

/**
 * Draws line segments connecting vertices and line points.
 */
function drawLineSegments(
  ctx: CanvasRenderingContext2D,
  gridData: GridData,
  linePoints: LinePoint[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  ctx.strokeStyle = "#888888";
  ctx.lineWidth = 1;

  // Group line points by segment
  const pointsBySegment = new Map<number, LinePoint[]>();
  for (const linePoint of linePoints) {
    if (!pointsBySegment.has(linePoint.segmentIndex)) {
      pointsBySegment.set(linePoint.segmentIndex, []);
    }
    pointsBySegment.get(linePoint.segmentIndex)!.push(linePoint);
  }

  // Draw each segment
  for (const [segIdx, points] of pointsBySegment) {
    if (points.length === 0) continue;

    const segment = gridData.segments[segIdx];
    
    // Sort points by distance from start point to ensure correct order
    const sortedPoints = [...points].sort((a, b) => {
      const distA = distance(segment.startPoint, a.position);
      const distB = distance(segment.startPoint, b.position);
      return distA - distB;
    });

    ctx.beginPath();
    
    // Start from first vertex
    const [startX, startY] = transformPoint(
      segment.startPoint,
      centerX,
      centerY,
      scale
    );
    ctx.moveTo(startX, startY);

    // Draw through line points
    for (const point of sortedPoints) {
      const [x, y] = transformPoint(point.position, centerX, centerY, scale);
      ctx.lineTo(x, y);
    }

    // End at last vertex
    const [endX, endY] = transformPoint(
      segment.endPoint,
      centerX,
      centerY,
      scale
    );
    ctx.lineTo(endX, endY);

    ctx.stroke();
  }
}

/**
 * Draws control points as red circles.
 */
function drawControlPoints(
  ctx: CanvasRenderingContext2D,
  controlPoints: Point2D[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  ctx.fillStyle = "#ff0000";
  ctx.strokeStyle = "#cc0000";
  ctx.lineWidth = 1;

  for (const point of controlPoints) {
    const [x, y] = transformPoint(point, centerX, centerY, scale);
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * Draws line points as green circles.
 */
function drawLinePoints(
  ctx: CanvasRenderingContext2D,
  linePoints: LinePoint[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  ctx.fillStyle = "#00aa00";
  ctx.strokeStyle = "#008800";
  ctx.lineWidth = 1;

  for (const linePoint of linePoints) {
    const [x, y] = transformPoint(linePoint.position, centerX, centerY, scale);
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * Draws vertices as blue circles.
 */
function drawVertices(
  ctx: CanvasRenderingContext2D,
  vertices: Point2D[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  ctx.fillStyle = "#0000ff";
  ctx.strokeStyle = "#000088";
  ctx.lineWidth = 1;

  for (const vertex of vertices) {
    const [x, y] = transformPoint(vertex, centerX, centerY, scale);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
}

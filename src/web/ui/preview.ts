import type { Config } from "../../core/types/config";
import type { Cell } from "../../core/types/cell";
import type { TopoFeature } from "../../core/topo/types";
import type { Point2D } from "../../core/types/point";
import type { LinePoint } from "../../core/voronoi/snap-topology";
import { getFeatureLines } from "../../core/topo/load";

export interface PreviewRenderer {
  canvas: HTMLCanvasElement;
  render(
    config: Config,
    cells: Cell[],
    voronoiVertices?: Point2D[],
    linePoints?: LinePoint[],
    snapVertices?: Point2D[]
  ): void;
  setTopoFeature(feature: TopoFeature | null): void;
}

export function createPreviewRenderer(canvas: HTMLCanvasElement): PreviewRenderer {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not get 2D context");
  }

  let topoFeature: TopoFeature | null = null;

  return {
    canvas,
    render(
      config: Config,
      cells: Cell[],
      voronoiVertices?: Point2D[],
      linePoints?: LinePoint[],
      snapVertices?: Point2D[]
    ) {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Set up coordinate transformation ([-1, 1] to canvas pixels)
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const scale = Math.min(canvas.width, canvas.height) / 2.2; // Leave some margin

      // Draw background
      ctx.fillStyle = config.visualization.backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw circle boundary
      ctx.strokeStyle = config.visualization.circleStrokeColor;
      ctx.lineWidth = config.visualization.strokeWidth;
      ctx.beginPath();
      ctx.arc(
        centerX,
        centerY,
        (config.ring.diameter / 2) * scale,
        0,
        2 * Math.PI
      );
      ctx.stroke();

      // Draw extended circle boundary (if extension > 0)
      if (config.voronoi.extensionAmount > 0) {
        const extendedRadius = (config.ring.diameter / 2) * (1 + config.voronoi.extensionAmount) * scale;
        ctx.strokeStyle = config.visualization.circleStrokeColor;
        ctx.lineWidth = config.visualization.strokeWidth * 0.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(centerX, centerY, extendedRadius, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Voronoi cells
      for (const cell of cells) {
        drawPolygon(ctx, cell.polygon, centerX, centerY, scale, config);
      }

      // Draw line points (green circles) if available
      if (linePoints && linePoints.length > 0) {
        drawLinePoints(ctx, linePoints, centerX, centerY, scale);
      }

      // Draw snap vertices (blue circles) if available, otherwise use original Voronoi vertices
      if (snapVertices && snapVertices.length > 0) {
        drawSnapVertices(ctx, snapVertices, centerX, centerY, scale);
      } else {
        // Draw original Voronoi vertex points with indices (for debugging)
        drawVertices(ctx, voronoiVertices || [], centerX, centerY, scale);
      }

      // Draw LED points
      ctx.fillStyle = config.visualization.ledPointColor;
      for (const cell of cells) {
        const point = transformPoint(cell.centroid, centerX, centerY, scale);
        ctx.beginPath();
        ctx.arc(point[0], point[1], 3, 0, 2 * Math.PI);
        ctx.fill();
      }

      // Render topo features overlay if enabled
      if (config.visualization.showFeatures && topoFeature) {
        renderTopoFeatures(ctx, config, topoFeature, centerX, centerY, scale);
      }
    },
    setTopoFeature(feature: TopoFeature | null) {
      topoFeature = feature;
    },
  };
}

/**
 * Render topographic features overlay.
 */
function renderTopoFeatures(
  ctx: CanvasRenderingContext2D,
  config: Config,
  feature: TopoFeature,
  centerX: number,
  centerY: number,
  scale: number
) {
  const { featurePointColor, featureLineColor } = config.visualization;

  // Render constraint points
  ctx.fillStyle = featurePointColor;
  ctx.strokeStyle = featurePointColor;

  for (const pointType in feature.points) {
    const points = feature.points[pointType];
    for (const point of points) {
      const [x, y] = point; // [x, y, weight]
      const [cx, cy] = transformPoint([x, y], centerX, centerY, scale);

      // Draw small circle for each point
      ctx.beginPath();
      ctx.arc(cx, cy, 2, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  // Render feature lines
  ctx.strokeStyle = featureLineColor;
  ctx.lineWidth = 1;

  const lines = getFeatureLines(feature);
  for (const line of lines) {
    if (line.length < 2) continue;

    ctx.beginPath();
    const [startX, startY] = transformPoint(line[0], centerX, centerY, scale);
    ctx.moveTo(startX, startY);

    for (let i = 1; i < line.length; i++) {
      const [x, y] = transformPoint(line[i], centerX, centerY, scale);
      ctx.lineTo(x, y);
    }

    ctx.stroke();
  }
}

function transformPoint(
  point: [number, number],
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
 * Draws Voronoi vertices (true intersection points from circumcenters) with indices.
 */
function drawVertices(
  ctx: CanvasRenderingContext2D,
  vertices: Point2D[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  if (vertices.length === 0) return;

  ctx.fillStyle = "#ff0000"; // Red for vertices
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 1;
  ctx.font = "10px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < vertices.length; i++) {
    const vertex = vertices[i];
    const [x, y] = transformPoint(vertex, centerX, centerY, scale);
    
    // Draw circle for vertex
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    
    // Show index
    const indicesText = i.toString();
    
    // Draw text with background for readability
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 10, y - 8, 20, 12);
    ctx.fillStyle = "#000000";
    ctx.fillText(indicesText, x, y);
  }
}

/**
 * Draws snap vertices (blue circles) like the test page.
 */
function drawSnapVertices(
  ctx: CanvasRenderingContext2D,
  vertices: Point2D[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  if (vertices.length === 0) return;

  ctx.fillStyle = "#0000ff"; // Blue for snap vertices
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

/**
 * Draws line points (green circles) like the test page.
 */
function drawLinePoints(
  ctx: CanvasRenderingContext2D,
  linePoints: LinePoint[],
  centerX: number,
  centerY: number,
  scale: number
): void {
  if (linePoints.length === 0) return;

  ctx.fillStyle = "#00aa00"; // Green for line points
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

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  polygon: [number, number][],
  centerX: number,
  centerY: number,
  scale: number,
  config: Config
): void {
  if (polygon.length < 2) {
    return;
  }

  // Draw filled polygon
  ctx.fillStyle = config.visualization.cellFillColor;
  ctx.beginPath();
  const firstPoint = transformPoint(polygon[0], centerX, centerY, scale);
  ctx.moveTo(firstPoint[0], firstPoint[1]);
  for (let i = 1; i < polygon.length; i++) {
    const point = transformPoint(polygon[i], centerX, centerY, scale);
    ctx.lineTo(point[0], point[1]);
  }
  ctx.closePath();
  ctx.fill();

  // Draw stroke
  ctx.strokeStyle = config.visualization.cellStrokeColor;
  ctx.lineWidth = config.visualization.strokeWidth;
  ctx.stroke();
}


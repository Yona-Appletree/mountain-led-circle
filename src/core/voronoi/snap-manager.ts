import type { Point2D } from "../types/point";
import type { VoronoiCell } from "./compute";
import type { SnapConfig } from "./snap";
import {
  extractCellEdges,
  discretizeEdges,
  simulateStep,
  reconstructCells,
  createControlPoints,
} from "./snap";

/**
 * Internal state for incremental snapping simulation.
 */
interface SnapSimulationState {
  originalCells: VoronoiCell[];
  edges: ReturnType<typeof extractCellEdges>;
  linePoints: ReturnType<typeof discretizeEdges>;
  vertices: Point2D[];
  vertexVelocities: Point2D[];
  controlPoints: Point2D[];
  config: SnapConfig;
  totalIterations: number;
}

/**
 * Manager for incremental edge snapping simulation.
 * Allows running the simulation across multiple frames to prevent UI blocking.
 */
export class SnapManager {
  private state: SnapSimulationState | null = null;
  private maxTimePerFrame: number; // Maximum milliseconds per frame

  constructor(maxTimePerFrame: number = 16) {
    this.maxTimePerFrame = maxTimePerFrame; // Default ~60fps
  }

  /**
   * Initializes or resets the simulation with new cells and config.
   */
  initialize(
    cells: VoronoiCell[],
    featurePoints: Point2D[],
    config: SnapConfig
  ): void {
    if (!config.enabled) {
      this.state = null;
      return;
    }

    try {
      // Extract edges from cells
      const edges = extractCellEdges(cells);
      
      // Discretize edges into particles
      const linePoints = discretizeEdges(cells, edges, config.segmentSpacing);
      
      if (linePoints.length === 0) {
        this.state = null;
        return;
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
      
      this.state = {
        originalCells: cells,
        edges,
        linePoints,
        vertices,
        vertexVelocities,
        controlPoints: allControlPoints,
        config,
        totalIterations: 0,
      };
    } catch (error) {
      console.error("Error initializing snap simulation:", error);
      this.state = null;
    }
  }

  /**
   * Runs one incremental step of the simulation.
   * Returns true if more work remains, false if complete.
   */
  step(): boolean {
    if (!this.state) {
      return false;
    }

    const startTime = performance.now();
    const { config } = this.state;
    const maxIterations = config.maxIterations > 0 ? config.maxIterations : Infinity;

    // Run simulation steps until we hit max iterations or time limit
    while (this.state.totalIterations < maxIterations) {
      // Check time limit
      if (performance.now() - startTime > this.maxTimePerFrame) {
        return true; // More work remains
      }

      // Run one batch of iterations
      for (let i = 0; i < config.iterations; i++) {
        simulateStep(
          this.state.linePoints,
          this.state.edges,
          this.state.originalCells,
          this.state.vertices,
          this.state.vertexVelocities,
          this.state.controlPoints,
          config
        );
      }

      this.state.totalIterations += config.iterations;

      if (this.state.totalIterations >= maxIterations) {
        break;
      }
    }

    return false; // Complete
  }

  /**
   * Gets the current snapped cells, or null if simulation not initialized.
   */
  getCurrentCells(): VoronoiCell[] | null {
    if (!this.state) {
      return null;
    }

    try {
      // Reconstruct cells from line points
      const reconstructed = reconstructCells(
        this.state.linePoints,
        this.state.originalCells,
        this.state.edges
      );
      
      // Validate: check if reconstruction produced valid cells
      const hasInvalidCells = reconstructed.some(cell => 
        cell.polygon.length < 3 || 
        cell.polygon.some(p => !isFinite(p[0]) || !isFinite(p[1]) || 
                              Math.abs(p[0]) > 10 || Math.abs(p[1]) > 10)
      );
      
      if (hasInvalidCells) {
        console.warn("Edge snapping produced invalid cells, returning original cells");
        return this.state.originalCells;
      }
      
      return reconstructed;
    } catch (error) {
      console.error("Error reconstructing cells:", error);
      return this.state.originalCells;
    }
  }

  /**
   * Gets the current iteration count.
   */
  getIterationCount(): number {
    return this.state?.totalIterations ?? 0;
  }

  /**
   * Checks if simulation is complete.
   */
  isComplete(): boolean {
    if (!this.state) return true;
    const maxIterations = this.state.config.maxIterations > 0 
      ? this.state.config.maxIterations 
      : Infinity;
    return this.state.totalIterations >= maxIterations;
  }

  /**
   * Resets the simulation state (but keeps the same cells/config).
   */
  reset(): void {
    if (!this.state) return;
    
    // Re-initialize with same parameters
    const { originalCells, config } = this.state;
    const featurePoints: Point2D[] = []; // Will be re-set by initialize
    this.initialize(originalCells, featurePoints, config);
  }
}

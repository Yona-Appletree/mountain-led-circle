import type { Point2D } from "../types/point";
import type { VoronoiCell } from "./compute";
import type { SnapConfig } from "./snap";
import {
  extractCellEdges,
  discretizeEdges,
  simulateStep,
  reconstructCells,
  type CanonicalEdge,
  type CellEdge,
} from "./snap";

/**
 * Internal state for incremental snapping simulation.
 */
interface SnapSimulationState {
  originalCells: VoronoiCell[];
  cellEdges: CellEdge[];
  canonicalEdges: Map<number, CanonicalEdge>;
  vertexMap: Map<string, Point2D>;
  vertexVelocities: Map<string, Point2D>;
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
      // Extract edges and create canonical edge map
      const { cellEdges, canonicalEdges } = extractCellEdges(cells);
      
      // Discretize canonical edges into particles
      discretizeEdges(canonicalEdges, config.segmentSpacing);
      
      // Collect all vertices from cells (use consistent key format)
      const vertexMap = new Map<string, Point2D>();
      const cellVertexToKey = new Map<number, Map<number, string>>();
      
      for (let cellIndex = 0; cellIndex < cells.length; cellIndex++) {
        const cell = cells[cellIndex];
        if (!cellVertexToKey.has(cellIndex)) {
          cellVertexToKey.set(cellIndex, new Map());
        }
        const vertexKeyMap = cellVertexToKey.get(cellIndex)!;
        
        for (let vertexIndex = 0; vertexIndex < cell.polygon.length; vertexIndex++) {
          const vertex = cell.polygon[vertexIndex];
          // Use same precision as findCanonicalVertexKey
          const key = `${vertex[0].toFixed(10)},${vertex[1].toFixed(10)}`;
          if (!vertexMap.has(key)) {
            vertexMap.set(key, [...vertex]);
          }
          vertexKeyMap.set(vertexIndex, key);
        }
      }
      
      // Initialize vertex velocities
      const vertexVelocities = new Map<string, Point2D>();
      for (const key of vertexMap.keys()) {
        vertexVelocities.set(key, [0, 0]);
      }
      
      // Control points come only from the feature file
      const allControlPoints = featurePoints;
      
      this.state = {
        originalCells: cells,
        cellEdges,
        canonicalEdges,
        vertexMap,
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
          this.state.canonicalEdges,
          this.state.vertexMap,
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
      // Reconstruct cells from canonical edges (pass simulated vertex map)
      const reconstructed = reconstructCells(
        this.state.originalCells,
        this.state.cellEdges,
        this.state.canonicalEdges,
        this.state.vertexMap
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

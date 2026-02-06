import type { Point2D } from "../types/point";
import type { VoronoiCell } from "./compute";
import type { SnapConfig } from "./snap";
import type { VoronoiTopology } from "./extract-topology";
import type { Circle } from "../geometry/circle";
import { extractVoronoiTopology } from "./extract-topology";
import {
  discretizeSegments,
  simulateStep,
  reconstructCellsFromTopology,
  type LinePoint,
} from "./snap-topology";

/**
 * Internal state for topology-based snapping simulation.
 */
interface TopologySnapState {
  topology: VoronoiTopology;
  vertices: Point2D[];
  vertexVelocities: Point2D[];
  linePoints: LinePoint[];
  controlPoints: Point2D[];
  config: SnapConfig;
  boundaryCircle: Circle | null;
  totalIterations: number;
}

/**
 * Manager for topology-based edge snapping simulation.
 * Uses clean vertex+segment representation to avoid duplication.
 */
export class TopologySnapManager {
  private state: TopologySnapState | null = null;
  private maxTimePerFrame: number; // Maximum milliseconds per frame

  constructor(maxTimePerFrame: number = 16) {
    this.maxTimePerFrame = maxTimePerFrame; // Default ~60fps
  }

  /**
   * Initializes or resets the simulation with new cells, vertices, and config.
   */
  initialize(
    cells: VoronoiCell[],
    vertices: Point2D[],
    featurePoints: Point2D[],
    config: SnapConfig,
    boundaryCircle?: Circle
  ): void {
    if (!config.enabled) {
      this.state = null;
      return;
    }

    try {
      // Extract clean topology (vertices + segments + cells)
      const topology = extractVoronoiTopology(cells, vertices);
      
      // Discretize segments into line points
      const linePoints = discretizeSegments(
        topology.segments,
        topology.vertices,
        config.segmentSpacing
      );
      
      // Initialize vertex velocities
      const vertexVelocities = topology.vertices.map(() => [0, 0] as Point2D);
      
      // Control points come only from the feature file
      const allControlPoints = featurePoints;
      
      this.state = {
        topology,
        vertices: topology.vertices, // Use vertices from topology (may be deduplicated)
        vertexVelocities,
        linePoints,
        controlPoints: allControlPoints,
        config,
        boundaryCircle: boundaryCircle || null,
        totalIterations: 0,
      };
    } catch (error) {
      console.error("Error initializing topology snap simulation:", error);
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
          this.state.topology.segments,
          this.state.vertices,
          this.state.vertexVelocities,
          this.state.controlPoints,
          config,
          this.state.boundaryCircle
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
      // Reconstruct cells from topology and snapped line points
      const reconstructed = reconstructCellsFromTopology(
        this.state.topology,
        this.state.linePoints,
        this.state.vertices
      );
      
      // Validate: check if reconstruction produced valid cells
      const hasInvalidCells = reconstructed.some(cell => 
        cell.polygon.length < 3 || 
        cell.polygon.some(p => !isFinite(p[0]) || !isFinite(p[1]) || 
                              Math.abs(p[0]) > 10 || Math.abs(p[1]) > 10)
      );
      
      if (hasInvalidCells) {
        console.warn("Topology snapping produced invalid cells", reconstructed);
        // Return null to fall back to original cells
        return null;
      }
      
      // Additional validation: check that we have the right number of cells
      if (reconstructed.length !== this.state.topology.cells.length) {
        console.warn(`Cell count mismatch: expected ${this.state.topology.cells.length}, got ${reconstructed.length}`);
        return null;
      }
      
      return reconstructed;
    } catch (error) {
      console.error("Error reconstructing cells:", error);
      return null;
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
   * Gets the current line points for visualization.
   */
  getLinePoints(): LinePoint[] {
    return this.state?.linePoints ?? [];
  }

  /**
   * Gets the current vertices for visualization.
   */
  getVertices(): Point2D[] {
    return this.state?.vertices ?? [];
  }
}

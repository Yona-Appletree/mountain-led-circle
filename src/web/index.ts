import { createParamState, getDefaultConfig, loadConfigFromStorage, saveConfigToStorage } from "./state/params";
import { createControls } from "./ui/controls";
import { createPreviewRenderer } from "./ui/preview";
import { createExportButton } from "./ui/export-button";
import { generateLEDPoints } from "../core/led/generate-points";
import { computeVoronoi } from "../core/voronoi/compute";
import { clipCellsToCircle } from "../core/voronoi/clip";
import { getDefaultSnapConfig } from "../core/voronoi/snap";
import { SnapManager } from "../core/voronoi/snap-manager";
import { centroid } from "../core/geometry/polygon";
import { loadTopoFeature, extractConstraintPoints } from "../core/topo/load";
import type { Cell } from "../core/types/cell";
import type { Config } from "../core/types/config";

// Initialize web UI
console.log("Web UI initialized");

// Get canvas element
const canvas = document.getElementById("canvas") as HTMLCanvasElement;
if (!canvas) {
  throw new Error("Canvas element not found");
}

// Set canvas size
canvas.width = 800;
canvas.height = 800;

// Initialize state and renderer
// Load config from localStorage, falling back to defaults
const config = loadConfigFromStorage();
let currentCells: Cell[] = [];

const renderer = createPreviewRenderer(canvas);

// Snap simulation manager for incremental execution
const snapManager = new SnapManager(16); // ~60fps, 16ms per frame
let animationFrameId: number | null = null;
let currentVoronoiCells: ReturnType<typeof computeVoronoi>["cells"] | null = null;
let currentVoronoiVertices: ReturnType<typeof computeVoronoi>["vertices"] = [];
let currentFeaturePoints: ReturnType<typeof extractConstraintPoints>["points"] = [];
let currentSnapConfig: ReturnType<typeof getDefaultSnapConfig> | null = null;

// Load topo feature if enabled
async function loadTopoFeatureIfEnabled(config: Config): Promise<{ config: Config; feature: any | null }> {
  if (config.topo.enabled && config.topo.featureFile) {
    try {
      const feature = await loadTopoFeature(config.topo.featureFile);
      renderer.setTopoFeature(feature);
      
      // Update config with extraction method if not set
      let updatedConfig = config;
      if (!config.topo.extractionMethod && feature.method) {
        updatedConfig = {
          ...config,
          topo: {
            ...config.topo,
            extractionMethod: feature.method,
          },
        };
      }
      return { config: updatedConfig, feature };
    } catch (error) {
      console.error("Error loading topo feature:", error);
      renderer.setTopoFeature(null);
      return { config, feature: null };
    }
  } else {
    renderer.setTopoFeature(null);
    return { config, feature: null };
  }
}

/**
 * Stops the current animation loop.
 */
function stopAnimation(): void {
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

/**
 * Renders the current state and continues the simulation loop if needed.
 */
function renderAndContinue(): void {
  if (!currentVoronoiCells) return;
  
  try {
    // Get current snapped cells from manager (or use original if not enabled)
    let snappedCells = currentVoronoiCells;
    if (currentSnapConfig?.enabled && snapManager) {
      const managerCells = snapManager.getCurrentCells();
      if (managerCells) {
        snappedCells = managerCells;
      }
    }
    
    // Clip to circle
    const circle = {
      center: state.config.ring.center,
      radius: state.config.ring.diameter / 2,
    };
    const clippedCells = clipCellsToCircle(
      snappedCells,
      circle,
      state.config.voronoi.extensionAmount
    );
    
    // Enrich with metadata
    const ledPoints = generateLEDPoints(state.config.ring);
    currentCells = clippedCells.map((cell, index) => ({
      ledIndex: index,
      ledChannel: ledPoints[cell.siteIndex].channel,
      ledRing: ledPoints[cell.siteIndex].ring,
      polygon: cell.polygon,
      centroid: centroid(cell.polygon),
    }));
    
    // Render
    renderer.render(state.config, currentCells, currentVoronoiVertices);
    
    // Continue simulation if needed
    if (currentSnapConfig?.enabled && snapManager && !snapManager.isComplete()) {
      const hasMoreWork = snapManager.step();
      if (hasMoreWork || !snapManager.isComplete()) {
        animationFrameId = requestAnimationFrame(renderAndContinue);
      }
    }
  } catch (error) {
    console.error("Error rendering:", error);
  }
}

async function updatePreview(newConfig: Config) {
  try {
    // Stop any running animation
    stopAnimation();
    
    // Load topo feature first (may update config with extraction method)
    const { config: configWithTopo, feature: topoFeature } = await loadTopoFeatureIfEnabled(newConfig);
    
    // 1. Generate LED points
    const ledPoints = generateLEDPoints(configWithTopo.ring);
    
    // 2. Compute Voronoi (without constraint points - we'll use force simulation instead)
    const voronoiResult = computeVoronoi(ledPoints);
    currentVoronoiCells = voronoiResult.cells;
    currentVoronoiVertices = voronoiResult.vertices;
    
    // 3. Initialize snap simulation if enabled
    if (configWithTopo.topo.snap?.enabled) {
      currentFeaturePoints = topoFeature 
        ? extractConstraintPoints(topoFeature).points 
        : [];
      
      currentSnapConfig = {
        ...getDefaultSnapConfig(),
        ...configWithTopo.topo.snap,
      };
      
      snapManager.initialize(
        currentVoronoiCells,
        currentFeaturePoints,
        currentSnapConfig
      );
      
      // Start animation loop
      animationFrameId = requestAnimationFrame(renderAndContinue);
    } else {
      currentSnapConfig = null;
      snapManager.initialize(currentVoronoiCells, [], getDefaultSnapConfig());
      // Render immediately without snapping
      renderAndContinue();
    }
    
    // Update state if config was modified (e.g., extraction method detected)
    if (configWithTopo.topo.extractionMethod !== newConfig.topo.extractionMethod) {
      state.config = configWithTopo;
      // Save updated config to localStorage
      saveConfigToStorage(configWithTopo);
    }
  } catch (error) {
    console.error("Error updating preview:", error);
  }
}

const state = createParamState(config, (newConfig) => {
  // Config is automatically saved to localStorage by updateConfig
  updatePreview(newConfig);
});

// Set up controls
const controlsContainer = document.getElementById("controls");
if (controlsContainer) {
  createControls(controlsContainer, state);
}

// Set up export button
const exportContainer = document.getElementById("export");
if (exportContainer) {
  createExportButton(
    exportContainer,
    () => state.config,
    () => currentCells
  );
}

// Initial render
updatePreview(config);

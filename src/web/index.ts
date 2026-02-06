import { createParamState, getDefaultConfig, loadConfigFromStorage, saveConfigToStorage } from "./state/params";
import { createControls } from "./ui/controls";
import { createPreviewRenderer } from "./ui/preview";
import { createExportButton } from "./ui/export-button";
import { generateLEDPoints } from "../core/led/generate-points";
import { computeVoronoi } from "../core/voronoi/compute";
import { clipCellsToCircle } from "../core/voronoi/clip";
// import { snapEdgesToFeatures, getDefaultSnapConfig } from "../core/voronoi/snap";
// Snapping functionality removed - see snap-test.html for new test implementation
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

async function updatePreview(newConfig: Config) {
  try {
    // Load topo feature first (may update config with extraction method)
    const { config: configWithTopo, feature: topoFeature } = await loadTopoFeatureIfEnabled(newConfig);
    
    // 1. Generate LED points
    const ledPoints = generateLEDPoints(configWithTopo.ring);
    
    // 2. Compute Voronoi (without constraint points - we'll use force simulation instead)
    const voronoiCells = computeVoronoi(ledPoints);
    
    // 3. Apply force-directed edge snapping if enabled
    // Snapping functionality removed - see snap-test.html for new test implementation
    let snappedCells = voronoiCells;
    // if (topoFeature && configWithTopo.topo.snap?.enabled) {
    //   const featurePoints = extractConstraintPoints(topoFeature).points;
    //   const snapConfig = {
    //     ...getDefaultSnapConfig(),
    //     ...configWithTopo.topo.snap,
    //   };
    //   snappedCells = snapEdgesToFeatures(voronoiCells, featurePoints, snapConfig);
    // }
    
    // 4. Clip to circle
    const circle = {
      center: configWithTopo.ring.center,
      radius: configWithTopo.ring.diameter / 2,
    };
    const clippedCells = clipCellsToCircle(
      snappedCells,
      circle,
      configWithTopo.voronoi.extensionAmount
    );
    
    // 5. Enrich with metadata (centroid, etc.)
    currentCells = clippedCells.map((cell, index) => ({
      ledIndex: index,
      ledChannel: ledPoints[cell.siteIndex].channel,
      ledRing: ledPoints[cell.siteIndex].ring,
      polygon: cell.polygon,
      centroid: centroid(cell.polygon),
    }));
    
    // 6. Render
    renderer.render(configWithTopo, currentCells);
    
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

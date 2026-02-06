import { createParamState, getDefaultConfig } from "./state/params";
import { createControls } from "./ui/controls";
import { createPreviewRenderer } from "./ui/preview";
import { createExportButton } from "./ui/export-button";
import { generateLEDPoints } from "../core/led/generate-points";
import { computeVoronoi } from "../core/voronoi/compute";
import { clipCellsToCircle } from "../core/voronoi/clip";
import { centroid } from "../core/geometry/polygon";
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
const config = getDefaultConfig();
let currentCells: Cell[] = [];

const renderer = createPreviewRenderer(canvas);

function updatePreview(newConfig: Config) {
  try {
    // 1. Generate LED points
    const ledPoints = generateLEDPoints(newConfig.ring);
    
    // 2. Compute Voronoi
    const voronoiCells = computeVoronoi(ledPoints);
    
    // 3. Clip to circle
    const circle = {
      center: newConfig.ring.center,
      radius: newConfig.ring.diameter / 2,
    };
    const clippedCells = clipCellsToCircle(
      voronoiCells,
      circle,
      newConfig.voronoi.extensionAmount
    );
    
    // 4. Enrich with metadata (centroid, etc.)
    currentCells = clippedCells.map((cell, index) => ({
      ledIndex: index,
      ledChannel: ledPoints[cell.siteIndex].channel,
      ledRing: ledPoints[cell.siteIndex].ring,
      polygon: cell.polygon,
      centroid: centroid(cell.polygon),
    }));
    
    // 5. Render
    renderer.render(newConfig, currentCells);
  } catch (error) {
    console.error("Error updating preview:", error);
  }
}

const state = createParamState(config, (newConfig) => {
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

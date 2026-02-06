import { createSnapTestRenderer } from "./ui/snap-test-renderer";
import {
  createGridData,
  createControlPoints,
  discretizeSegments,
  simulate,
  getDefaultSnapTestConfig,
  type SnapTestConfig,
  type GridData,
  type LinePoint,
  type ControlPointSource,
} from "../core/voronoi/snap-test";
import type { Point2D } from "../core/types/point";

// Initialize
console.log("Snapping test initialized");

// Get canvas element
const canvas = document.getElementById("canvas") as HTMLCanvasElement;
if (!canvas) {
  throw new Error("Canvas element not found");
}

// Set canvas size
canvas.width = 800;
canvas.height = 800;

// Initialize renderer
const renderer = createSnapTestRenderer(canvas);

// Simulation state
let config: SnapTestConfig = getDefaultSnapTestConfig();

// Initialize grid data
let gridData: GridData = createGridData();

// Initialize control points
let controlPoints: Point2D[] = createControlPoints(config.controlPointSource, {
  circleCount: config.circleCount,
  circleRadius: config.circleRadius,
  worleyPointCount: config.worleyPointCount,
  worleyThreshold: config.worleyThreshold,
  worleySeed: config.worleySeed,
});

// Initialize line points
let linePoints: LinePoint[] = discretizeSegments(
  gridData.segments,
  config.segmentSpacing
);

// Initialize vertex velocities
let vertexVelocities: Point2D[] = gridData.vertices.map(() => [0, 0]);
let isPaused = false;
let animationFrameId: number | null = null;
let totalIterations = 0; // Track total iterations

/**
 * Resets the simulation to initial state and resumes it.
 */
function resetSimulation(): void {
  // Regenerate grid data
  gridData = createGridData();
  
  // Regenerate control points
  controlPoints = createControlPoints(config.controlPointSource, {
    circleCount: config.circleCount,
    circleRadius: config.circleRadius,
    worleyPointCount: config.worleyPointCount,
    worleyThreshold: config.worleyThreshold,
    worleySeed: config.worleySeed,
  });
  
  // Regenerate line points with current spacing
  linePoints = discretizeSegments(gridData.segments, config.segmentSpacing);
  
  // Reset vertex velocities
  vertexVelocities = gridData.vertices.map(() => [0, 0]);
  
  // Reset iteration counter
  totalIterations = 0;
  
  // Resume simulation if paused
  isPaused = false;
  const pauseBtn = document.getElementById("pauseBtn") as HTMLButtonElement;
  if (pauseBtn) {
    pauseBtn.textContent = "Pause";
  }
  
  // Ensure animation loop is running
  if (animationFrameId === null) {
    runFrame();
  }
  
  // Render immediately
  renderer.render(gridData, linePoints, controlPoints);
}

/**
 * Runs one frame of the simulation.
 */
function runFrame(): void {
  if (!isPaused) {
    // Check if we've reached max iterations
    if (config.maxIterations > 0 && totalIterations >= config.maxIterations) {
      // Stop simulation
      isPaused = true;
      const pauseBtn = document.getElementById("pauseBtn") as HTMLButtonElement;
      if (pauseBtn) {
        pauseBtn.textContent = "Resume";
      }
      // Still render the current state
      renderer.render(gridData, linePoints, controlPoints);
      // Schedule next frame to check again (in case maxIterations is increased)
      animationFrameId = requestAnimationFrame(runFrame);
      return;
    }
    
    // Run simulation
    simulate(linePoints, gridData.segments, gridData.vertices, vertexVelocities, controlPoints, config);
    totalIterations += config.iterations;
    
    // Render
    renderer.render(gridData, linePoints, controlPoints);
  }
  
  // Schedule next frame
  animationFrameId = requestAnimationFrame(runFrame);
}


/**
 * Sets up UI controls.
 */
function setupControls(): void {
  // Control point source
  const controlPointSourceSelect = document.getElementById("controlPointSource") as HTMLSelectElement;
  const circleControls = document.getElementById("circleControls")!;
  const circleControls2 = document.getElementById("circleControls2")!;
  const worleyControls = document.getElementById("worleyControls")!;
  const worleyControls2 = document.getElementById("worleyControls2")!;
  const worleyControls3 = document.getElementById("worleyControls3")!;
  
  function updateControlVisibility() {
    const source = controlPointSourceSelect.value as ControlPointSource;
    if (source === "circle") {
      circleControls.style.display = "block";
      circleControls2.style.display = "block";
      worleyControls.style.display = "none";
      worleyControls2.style.display = "none";
      worleyControls3.style.display = "none";
    } else {
      circleControls.style.display = "none";
      circleControls2.style.display = "none";
      worleyControls.style.display = "block";
      worleyControls2.style.display = "block";
      worleyControls3.style.display = "block";
    }
  }
  
  controlPointSourceSelect.addEventListener("change", (e) => {
    config.controlPointSource = (e.target as HTMLSelectElement).value as ControlPointSource;
    updateControlVisibility();
    resetSimulation();
  });
  
  updateControlVisibility();
  
  // Circle count
  const circleCountInput = document.getElementById("circleCount") as HTMLInputElement;
  const circleCountValue = document.getElementById("circleCountValue")!;
  circleCountInput.addEventListener("input", (e) => {
    const value = parseInt((e.target as HTMLInputElement).value, 10);
    circleCountValue.textContent = value.toString();
    config.circleCount = value;
    resetSimulation();
  });
  
  // Circle radius
  const circleRadiusInput = document.getElementById("circleRadius") as HTMLInputElement;
  const circleRadiusValue = document.getElementById("circleRadiusValue")!;
  circleRadiusInput.addEventListener("input", (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    circleRadiusValue.textContent = value.toFixed(2);
    config.circleRadius = value;
    resetSimulation();
  });
  
  // Worley point count
  const worleyPointCountInput = document.getElementById("worleyPointCount") as HTMLInputElement;
  const worleyPointCountValue = document.getElementById("worleyPointCountValue")!;
  worleyPointCountInput.addEventListener("input", (e) => {
    const value = parseInt((e.target as HTMLInputElement).value, 10);
    worleyPointCountValue.textContent = value.toString();
    config.worleyPointCount = value;
    resetSimulation();
  });
  
  // Worley threshold
  const worleyThresholdInput = document.getElementById("worleyThreshold") as HTMLInputElement;
  const worleyThresholdValue = document.getElementById("worleyThresholdValue")!;
  worleyThresholdInput.addEventListener("input", (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    worleyThresholdValue.textContent = value.toFixed(2);
    config.worleyThreshold = value;
    resetSimulation();
  });
  
  // Worley seed
  const worleySeedInput = document.getElementById("worleySeed") as HTMLInputElement;
  worleySeedInput.value = config.worleySeed.toString();
  worleySeedInput.addEventListener("input", (e) => {
    const value = parseInt((e.target as HTMLInputElement).value, 10);
    config.worleySeed = value;
    resetSimulation();
  });
  
  // Random seed button
  const randomSeedBtn = document.getElementById("randomSeedBtn") as HTMLButtonElement;
  randomSeedBtn.addEventListener("click", () => {
    const newSeed = Math.floor(Math.random() * 1000000);
    config.worleySeed = newSeed;
    worleySeedInput.value = newSeed.toString();
    resetSimulation();
  });
  
  // Segment spacing
  const segmentSpacingInput = document.getElementById("segmentSpacing") as HTMLInputElement;
  const segmentSpacingValue = document.getElementById("segmentSpacingValue")!;
  
  segmentSpacingInput.addEventListener("input", (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    segmentSpacingValue.textContent = value.toFixed(2);
    config.segmentSpacing = value;
    resetSimulation();
  });

  // Attraction strength
  const attractionStrengthInput = document.getElementById("attractionStrength") as HTMLInputElement;
  const attractionStrengthValue = document.getElementById("attractionStrengthValue")!;
  
  attractionStrengthInput.addEventListener("input", (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    attractionStrengthValue.textContent = value.toFixed(3);
    config.attractionStrength = value;
    resetSimulation();
  });

  // Spring strength
  const springStrengthInput = document.getElementById("springStrength") as HTMLInputElement;
  const springStrengthValue = document.getElementById("springStrengthValue")!;
  
  springStrengthInput.addEventListener("input", (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    springStrengthValue.textContent = value.toFixed(2);
    config.springStrength = value;
    resetSimulation();
  });

  // Spring enabled checkbox
  const springEnabledInput = document.getElementById("springEnabled") as HTMLInputElement;
  springEnabledInput.addEventListener("change", (e) => {
    config.springEnabled = (e.target as HTMLInputElement).checked;
    resetSimulation();
  });

  // Attract vertices checkbox
  const attractVerticesInput = document.getElementById("attractVertices") as HTMLInputElement;
  attractVerticesInput.addEventListener("change", (e) => {
    config.attractVertices = (e.target as HTMLInputElement).checked;
    // Reset vertex velocities when toggling
    if (!config.attractVertices) {
      vertexVelocities = gridData.vertices.map(() => [0, 0]);
    }
    resetSimulation();
  });

  // Damping
  const dampingInput = document.getElementById("damping") as HTMLInputElement;
  const dampingValue = document.getElementById("dampingValue")!;
  
  dampingInput.addEventListener("input", (e) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    dampingValue.textContent = value.toFixed(2);
    config.damping = value;
    resetSimulation();
  });

  // Iterations
  const iterationsInput = document.getElementById("iterations") as HTMLInputElement;
  const iterationsValue = document.getElementById("iterationsValue")!;
  
  iterationsInput.addEventListener("input", (e) => {
    const value = parseInt((e.target as HTMLInputElement).value, 10);
    iterationsValue.textContent = value.toString();
    config.iterations = value;
    resetSimulation();
  });

  // Max iterations
  const maxIterationsInput = document.getElementById("maxIterations") as HTMLInputElement;
  maxIterationsInput.addEventListener("input", (e) => {
    const value = parseInt((e.target as HTMLInputElement).value, 10);
    config.maxIterations = Math.max(0, value);
    // If we're paused due to reaching max, allow resuming if limit increased
    if (isPaused && config.maxIterations > 0 && totalIterations < config.maxIterations) {
      isPaused = false;
      const pauseBtn = document.getElementById("pauseBtn") as HTMLButtonElement;
      if (pauseBtn) {
        pauseBtn.textContent = "Pause";
      }
    }
  });

  // Reset button
  const resetBtn = document.getElementById("resetBtn") as HTMLButtonElement;
  resetBtn.addEventListener("click", () => {
    resetSimulation();
  });

  // Pause button
  const pauseBtn = document.getElementById("pauseBtn") as HTMLButtonElement;
  pauseBtn.addEventListener("click", () => {
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? "Resume" : "Pause";
    
    if (!isPaused && animationFrameId === null) {
      runFrame();
    }
  });
}

// Initialize UI controls
setupControls();

// Initial render
renderer.render(gridData, linePoints, controlPoints);

// Start simulation loop
runFrame();

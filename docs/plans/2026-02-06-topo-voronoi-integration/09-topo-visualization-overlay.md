# Phase 9: Add Topo Visualization Overlay

## Scope of Phase

Add rendering of topographic features (constraint points and feature lines) as an overlay on the Voronoi preview canvas.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Update Preview Renderer (`src/web/ui/preview.ts`)

Add methods to render topo features. The renderer should:
- Store loaded topo feature data
- Render constraint points as small dots
- Render feature lines as paths
- Respect `showFeatures` toggle
- Use colors from `VisualizationConfig`

```typescript
// ... existing imports ...
import type { TopoFeature } from "../../core/topo/types";
import { getFeatureLines } from "../../core/topo/load";

export interface PreviewRenderer {
  render(config: Config, cells: Cell[]): void;
  setTopoFeature(feature: TopoFeature | null): void; // NEW
}

export function createPreviewRenderer(canvas: HTMLCanvasElement): PreviewRenderer {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not get 2D context");
  }

  let topoFeature: TopoFeature | null = null; // NEW: Store loaded feature

  function render(config: Config, cells: Cell[]) {
    // ... existing rendering code ...
    
    // Render topo features overlay if enabled
    if (config.visualization.showFeatures && topoFeature) {
      renderTopoFeatures(ctx, config, topoFeature, canvas.width, canvas.height);
    }
  }

  function setTopoFeature(feature: TopoFeature | null) {
    topoFeature = feature;
  }

  return {
    render,
    setTopoFeature, // NEW
  };
}

/**
 * Render topographic features overlay.
 */
function renderTopoFeatures(
  ctx: CanvasRenderingContext2D,
  config: Config,
  feature: TopoFeature,
  canvasWidth: number,
  canvasHeight: number
) {
  const { featurePointColor, featureLineColor } = config.visualization;
  
  // Transform from [-1, 1] to canvas coordinates
  const scale = Math.min(canvasWidth, canvasHeight) / 2;
  const offsetX = canvasWidth / 2;
  const offsetY = canvasHeight / 2;
  
  function toCanvas(x: number, y: number): [number, number] {
    return [x * scale + offsetX, -y * scale + offsetY]; // Flip Y
  }

  // Render constraint points
  ctx.fillStyle = featurePointColor;
  ctx.strokeStyle = featurePointColor;
  
  for (const pointType in feature.points) {
    const points = feature.points[pointType];
    for (const point of points) {
      const [x, y] = point; // [x, y, weight]
      const [cx, cy] = toCanvas(x, y);
      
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
    const [startX, startY] = toCanvas(line[0][0], line[0][1]);
    ctx.moveTo(startX, startY);
    
    for (let i = 1; i < line.length; i++) {
      const [x, y] = toCanvas(line[i][0], line[i][1]);
      ctx.lineTo(x, y);
    }
    
    ctx.stroke();
  }
}
```

### 2. Update Web Index (`src/web/index.ts`)

Load topo feature and pass to renderer:

```typescript
// ... existing imports ...
import { loadTopoFeature } from "../core/topo/load";

// ... existing code ...

const renderer = createPreviewRenderer(canvas);

// Load topo feature if enabled
async function loadTopoFeatureIfEnabled(config: Config) {
  if (config.topo.enabled && config.topo.featureFile) {
    try {
      const feature = await loadTopoFeature(config.topo.featureFile);
      renderer.setTopoFeature(feature);
    } catch (error) {
      console.error("Error loading topo feature:", error);
      renderer.setTopoFeature(null);
    }
  } else {
    renderer.setTopoFeature(null);
  }
}

async function updatePreview(newConfig: Config) {
  try {
    // Load topo feature first
    await loadTopoFeatureIfEnabled(newConfig);
    
    // ... rest of existing updatePreview code ...
    
    // Render (will include topo overlay if enabled)
    renderer.render(newConfig, currentCells);
  } catch (error) {
    console.error("Error updating preview:", error);
  }
}

// ... rest of existing code ...
```

## Tests to Write

No unit tests needed for canvas rendering (hard to test). Manual testing:
1. Load feature file with constraint points - verify points render
2. Load feature file with lines - verify lines render
3. Toggle `showFeatures` - verify overlay appears/disappears
4. Test with different colors

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# Start dev server and manually test
pnpm dev

# Verify in browser:
# 1. Load a feature JSON file
# 2. Enable topo in config
# 3. Toggle showFeatures
# 4. Verify points and lines render correctly
```

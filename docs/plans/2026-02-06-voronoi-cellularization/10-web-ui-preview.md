# Phase 10: Web UI Preview

## Scope of Phase

Implement Canvas-based 2D preview renderer that displays LED points, Voronoi cells, and circle boundary.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Preview Renderer (`src/web/ui/preview.ts`)

Implement Canvas renderer:
```typescript
import type { Config } from "../../core/types/config";
import type { Cell } from "../../core/types/cell";
import { generateLEDPoints } from "../../core/led/generate-points";
import { computeVoronoi } from "../../core/voronoi/compute";
import { clipCellsToCircle } from "../../core/voronoi/clip";
import { centroid } from "../../core/geometry/polygon";

export interface PreviewRenderer {
  canvas: HTMLCanvasElement;
  render(config: Config, cells: Cell[]): void;
}

export function createPreviewRenderer(canvas: HTMLCanvasElement): PreviewRenderer {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not get 2D context");
  }

  return {
    canvas,
    render(config: Config, cells: Cell[]) {
      // 1. Clear canvas
      // 2. Set up coordinate transformation ([-1, 1] to canvas pixels)
      // 3. Draw background
      // 4. Draw circle boundary
      // 5. Draw Voronoi cells (filled and stroked)
      // 6. Draw LED points
    },
  };
}
```

### 2. Coordinate Transformation

Implement coordinate transformation:
```typescript
function transformPoint(point: Point2D, canvas: HTMLCanvasElement): [number, number] {
  // Transform from [-1, 1] to canvas coordinates
  // Center at canvas center
  // Scale to fit canvas
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const scale = Math.min(canvas.width, canvas.height) / 2;
  return [
    centerX + point[0] * scale,
    centerY - point[1] * scale,  // Flip Y axis
  ];
}
```

### 3. Rendering Functions

Implement drawing functions:
- `drawBackground(ctx, color)`
- `drawCircle(ctx, center, radius, strokeColor, strokeWidth)`
- `drawPolygon(ctx, polygon, fillColor, strokeColor, strokeWidth)`
- `drawPoint(ctx, point, color, radius)`

### 4. Wire Up to State

Update `src/web/index.ts`:
```typescript
import { createPreviewRenderer } from "./ui/preview";
import { generateLEDPoints } from "../core/led/generate-points";
import { computeVoronoi } from "../core/voronoi/compute";
import { clipCellsToCircle } from "../core/voronoi/clip";
import { centroid } from "../core/geometry/polygon";

// ... existing code ...

const renderer = createPreviewRenderer(canvas);

function updatePreview(config: Config) {
  // 1. Generate LED points
  const ledPoints = generateLEDPoints(config.ring);
  
  // 2. Compute Voronoi
  const voronoiCells = computeVoronoi(ledPoints);
  
  // 3. Clip to circle
  const circle = {
    center: config.ring.center,
    radius: config.ring.diameter / 2,
  };
  const clippedCells = clipCellsToCircle(
    voronoiCells,
    circle,
    config.voronoi.extensionAmount
  );
  
  // 4. Enrich with metadata (centroid, etc.)
  const cells: Cell[] = clippedCells.map((cell, index) => ({
    ledIndex: index,
    ledChannel: ledPoints[cell.siteIndex].channel,
    ledRing: ledPoints[cell.siteIndex].ring,
    polygon: cell.polygon,
    centroid: centroid(cell.polygon),
  }));
  
  // 5. Render
  renderer.render(config, cells);
}

const state = createParamState(config, (newConfig) => {
  updatePreview(newConfig);
});

// Initial render
updatePreview(config);
```

## Tests to Write

Create tests:
- `__tests__/web/ui/preview.test.ts` (optional, visual testing)
  - Test renderer creation
  - Test coordinate transformation
  - Test rendering functions

Note: Visual testing is difficult to automate. Manual testing in browser is primary validation.

## Validate

Run the following commands to validate:

```bash
pnpm dev
```

Verify in browser:
- Preview updates when parameters change
- LED points are visible
- Voronoi cells are drawn correctly
- Circle boundary is visible
- Colors match configuration
- Rendering is smooth (no lag)
- Canvas is properly sized

Fix any rendering issues or performance problems.

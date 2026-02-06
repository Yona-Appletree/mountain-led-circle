# Phase 5: Voronoi Computation

## Scope of Phase

Implement Voronoi diagram computation using d3-delaunay library.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Compute Voronoi (`src/core/voronoi/compute.ts`)

Implement main function:
```typescript
import { Delaunay, Voronoi } from "d3-delaunay";
import type { Point2D } from "../types/point";
import type { LEDPoint } from "../led/led-point";

export interface VoronoiCell {
  polygon: Point2D[];
  siteIndex: number;  // Index into original points array
}

export function computeVoronoi(ledPoints: LEDPoint[]): VoronoiCell[] {
  // 1. Extract points array from LEDPoint objects
  // 2. Create Delaunay triangulation
  // 3. Create Voronoi diagram from Delaunay
  // 4. Extract polygons for each cell
  // 5. Handle infinite cells (clip to reasonable bounds)
  // 6. Return array of VoronoiCell objects
}
```

Key implementation details:
- d3-delaunay expects flat array: `[x0, y0, x1, y1, ...]`
- Convert Point2D[] to flat array
- Use `Delaunay.from()` to create triangulation
- Use `delaunay.voronoi()` to get Voronoi diagram
- Use `voronoi.renderCell(i)` to get cell polygon
- Handle infinite cells (they return null or have infinite coordinates)
- Convert back to Point2D[] format

### 2. Handle Infinite Cells

Infinite cells need special handling:
- They extend to infinity
- We'll clip them in the next phase, but for now:
  - Detect infinite coordinates (very large numbers or Infinity)
  - Clip to reasonable bounds (e.g., [-2, 2] for [-1, 1] coordinate space)

## Tests to Write

Create comprehensive tests:
- `__tests__/core/voronoi/compute.test.ts`

Test cases:
1. **Single point**
   - Should handle gracefully (no Voronoi cells, or single infinite cell)

2. **Two points**
   - Should create two cells separated by perpendicular bisector
   - Verify polygon structure

3. **Three points (triangle)**
   - Should create three cells
   - Verify cells meet at Voronoi vertices

4. **Regular grid** (4 points in square)
   - Should create 4 cells
   - Verify cell boundaries

5. **Circular arrangement** (8 points on circle)
   - Should create 8 cells
   - Verify cells radiate from center

6. **Edge cases**:
   - Collinear points
   - Duplicate points (should handle gracefully)

## Validate

Run the following commands to validate:

```bash
pnpm test
```

All Voronoi computation tests should pass. Verify that polygons are correctly structured and cells are properly formed.

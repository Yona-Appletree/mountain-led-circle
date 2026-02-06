# Phase 7: Extend Voronoi Computation

## Scope of Phase

Extend the Voronoi computation to accept optional constraint points, add them as Voronoi sites, and filter out constraint cells from the final result.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Update Voronoi Compute (`src/core/voronoi/compute.ts`)

Modify the `computeVoronoi` function to accept optional constraint points:

```typescript
import { Delaunay } from "d3-delaunay";
import type { Point2D } from "../types/point";
import type { LEDPoint } from "../led/led-point";

export interface VoronoiCell {
  polygon: Point2D[];
  siteIndex: number; // Index into original LED points array (not including constraint points)
}

/**
 * Compute Voronoi diagram from LED points, optionally with constraint points.
 * Constraint points influence the Voronoi pattern but their cells are filtered out.
 * 
 * @param ledPoints - LED center points
 * @param constraintPoints - Optional constraint points to influence Voronoi pattern
 * @returns Voronoi cells for LED points only (constraint cells filtered out)
 */
export function computeVoronoi(
  ledPoints: LEDPoint[],
  constraintPoints?: Point2D[]
): VoronoiCell[] {
  if (ledPoints.length === 0) {
    return [];
  }

  // Combine LED points and constraint points
  const allPoints: [number, number][] = ledPoints.map((p) => [p.center[0], p.center[1]]);
  const numLEDPoints = allPoints.length;
  
  if (constraintPoints && constraintPoints.length > 0) {
    // Add constraint points
    for (const point of constraintPoints) {
      allPoints.push([point[0], point[1]]);
    }
  }

  if (allPoints.length === 0) {
    return [];
  }

  if (allPoints.length === 1) {
    // Single point - return a large cell around it
    const point = ledPoints[0].center;
    const bounds = 2.0; // Large bounds for [-1, 1] space
    return [
      {
        polygon: [
          [point[0] - bounds, point[1] - bounds],
          [point[0] + bounds, point[1] - bounds],
          [point[0] + bounds, point[1] + bounds],
          [point[0] - bounds, point[1] + bounds],
        ],
        siteIndex: 0,
      },
    ];
  }

  // Create Delaunay triangulation from all points
  const delaunay = Delaunay.from(allPoints);

  // Create Voronoi diagram with bounds slightly larger than [-1, 1] to handle edge cases
  const bounds: [number, number, number, number] = [-2, -2, 2, 2]; // [xmin, ymin, xmax, ymax]
  const voronoi = delaunay.voronoi(bounds);

  const cells: VoronoiCell[] = [];

  // Extract polygons for LED points only (filter out constraint cells)
  for (let i = 0; i < numLEDPoints; i++) {
    const pathString = voronoi.renderCell(i);
    
    if (!pathString) {
      continue;
    }
    
    const polygon = parseCellPolygon(pathString);
    
    if (polygon.length > 0) {
      cells.push({
        polygon,
        siteIndex: i, // Index into LED points array
      });
    }
  }

  return cells;
}

// ... existing parseCellPolygon function ...
```

### 2. Update Tests (`src/core/voronoi/compute.test.ts`)

Add test cases for constraint points:
1. Test with constraint points - verify LED cells are returned
2. Test with constraint points - verify constraint cells are filtered out
3. Test with empty constraint points array
4. Test that constraint points influence cell boundaries

Example test:
```typescript
describe("with constraint points", () => {
  it("should include constraint points in computation but filter out their cells", () => {
    const ledPoints: LEDPoint[] = [
      { channel: 0, ring: 0, center: [-0.5, 0] },
      { channel: 1, ring: 0, center: [0.5, 0] },
    ];
    const constraintPoints: Point2D[] = [[0, 0.5], [0, -0.5]];
    
    const cells = computeVoronoi(ledPoints, constraintPoints);
    
    // Should only return cells for LED points
    expect(cells).toHaveLength(2);
    expect(cells[0].siteIndex).toBe(0);
    expect(cells[1].siteIndex).toBe(1);
    
    // Constraint points should influence boundaries
    // (cells should be different from without constraints)
  });
});
```

### 3. Update Usage (`src/web/index.ts`)

Update the `updatePreview` function to pass constraint points:

```typescript
// ... existing code ...

async function updatePreview(newConfig: Config) {
  try {
    // 1. Generate LED points
    const ledPoints = generateLEDPoints(newConfig.ring);
    
    // 2. Load constraint points if topo is enabled
    let constraintPoints: Point2D[] | undefined;
    if (newConfig.topo.enabled && newConfig.topo.featureFile) {
      try {
        const feature = await loadTopoFeature(newConfig.topo.featureFile);
        const constraints = extractConstraintPoints(feature);
        constraintPoints = constraints.points;
      } catch (error) {
        console.error("Error loading topo features:", error);
        // Continue without constraint points
      }
    }
    
    // 3. Compute Voronoi with constraint points
    const voronoiCells = computeVoronoi(ledPoints, constraintPoints);
    
    // ... rest of existing code ...
  } catch (error) {
    console.error("Error updating preview:", error);
  }
}
```

## Tests to Write

Update `src/core/voronoi/compute.test.ts`:
1. Test `computeVoronoi` with constraint points
2. Test that constraint cells are filtered out
3. Test that constraint points influence cell boundaries
4. Test with empty constraint points
5. Test backward compatibility (no constraint points)

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# Run tests
pnpm test src/core/voronoi/compute

# Run all tests
pnpm test
```

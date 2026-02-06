# Phase 6: Implement TypeScript Feature Loading

## Scope of Phase

Implement functionality to load and parse topographic feature JSON files, and extract constraint points for Voronoi computation.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Create Feature Loader (`src/core/topo/load.ts`)

```typescript
import type { TopoFeature, ConstraintPoints, PointsByType } from "./types";
import type { Point2D } from "../types/point";

/**
 * Load topographic feature data from JSON file.
 * 
 * @param url - URL or path to feature JSON file
 * @returns Promise resolving to TopoFeature
 * @throws Error if file cannot be loaded or parsed
 */
export async function loadTopoFeature(url: string): Promise<TopoFeature> {
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Failed to load feature file: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // Validate structure (basic checks)
    if (!data.version || !data.method || !data.transform || !data.points) {
      throw new Error("Invalid feature file format: missing required fields");
    }
    
    return data as TopoFeature;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Error loading topo feature: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Extract constraint points from TopoFeature.
 * Flattens all points from all types into a single array.
 * 
 * @param feature - TopoFeature to extract points from
 * @returns ConstraintPoints with flattened point array
 */
export function extractConstraintPoints(feature: TopoFeature): ConstraintPoints {
  const points: Point2D[] = [];
  
  // Flatten all points from all types
  for (const pointType in feature.points) {
    const typePoints = feature.points[pointType];
    for (const point of typePoints) {
      // Extract [x, y] from [x, y, weight] triple
      points.push([point[0], point[1]]);
    }
  }
  
  return { points };
}

/**
 * Get all feature lines from TopoFeature.
 * 
 * @param feature - TopoFeature to extract lines from
 * @returns Array of feature lines
 */
export function getFeatureLines(feature: TopoFeature): Point2D[][] {
  return feature.lines;
}
```

### 2. Add Tests (`src/core/topo/load.test.ts`)

Test cases:
1. `loadTopoFeature` - successful load with valid JSON
2. `loadTopoFeature` - error handling for invalid URL
3. `loadTopoFeature` - error handling for invalid JSON structure
4. `extractConstraintPoints` - extracts points from all types
5. `extractConstraintPoints` - handles empty feature
6. `getFeatureLines` - extracts lines correctly

Create sample test data:
```typescript
const sampleFeature: TopoFeature = {
  version: "1.0",
  method: "contour",
  transform: {
    bounds: [-1, -1, 1, 1],
    center: [0, 0],
    scale: 1.0
  },
  points: {
    contour: [[0.5, 0.5, 1.0], [-0.5, -0.5, 1.0]]
  },
  lines: [
    [[0, 0], [1, 1]]
  ],
  metadata: {
    totalPoints: 2
  }
};
```

## Tests to Write

Create `src/core/topo/load.test.ts`:
1. `loadTopoFeature` - mock fetch, test successful load
2. `loadTopoFeature` - test error handling
3. `extractConstraintPoints` - test point extraction
4. `extractConstraintPoints` - test with multiple point types
5. `getFeatureLines` - test line extraction

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# Run tests
pnpm test src/core/topo/load
```

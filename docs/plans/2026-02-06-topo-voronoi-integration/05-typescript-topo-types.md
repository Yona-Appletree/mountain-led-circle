# Phase 5: Add TypeScript Topo Types

## Scope of Phase

Create TypeScript type definitions for topographic feature data structures that match the JSON format exported by the Python CLI tool.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Create Topo Types (`src/core/topo/types.ts`)

```typescript
import type { Point2D } from "../types/point";

/**
 * Transform parameters for coordinate mapping.
 */
export interface TransformParams {
  bounds: [number, number, number, number]; // [xmin, ymin, xmax, ymax]
  center: [number, number]; // [x, y]
  scale: number;
}

/**
 * Single topographic feature point.
 * Stored as triple [x, y, weight] in compact format.
 */
export type TopoPoint = [number, number, number]; // [x, y, weight]

/**
 * Points grouped by feature type.
 * Keys are feature types like "contour", "ridge", "valley".
 */
export interface PointsByType {
  [type: string]: TopoPoint[];
}

/**
 * Continuous feature line (list of points).
 */
export type FeatureLine = Point2D[];

/**
 * Metadata about the extraction process.
 */
export interface TopoMetadata {
  contourInterval?: number;
  samplingDistance?: number;
  smooth?: number;
  totalPoints: number;
  totalLines?: number;
  elevationRange?: [number, number];
  contourLevels?: number;
  [key: string]: unknown; // Allow additional metadata
}

/**
 * Complete topographic feature data structure.
 * Matches the JSON format exported by Python CLI tool.
 */
export interface TopoFeature {
  version: string;
  method: string;
  transform: TransformParams;
  points: PointsByType;
  lines: FeatureLine[];
  metadata: TopoMetadata;
}

/**
 * Flattened constraint points for Voronoi computation.
 * Extracted from TopoFeature, all points combined into single array.
 */
export interface ConstraintPoints {
  points: Point2D[];
  // Could add metadata about which points came from which type if needed
}
```

### 2. Add Tests (`src/core/topo/types.test.ts`)

Test cases:
1. Type definitions compile correctly
2. TopoFeature structure matches expected JSON format
3. ConstraintPoints can be created from TopoFeature

## Tests to Write

Create `src/core/topo/types.test.ts`:
1. Verify types compile and are usable
2. Test that sample TopoFeature data matches type structure
3. Test ConstraintPoints type

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# Run tests
pnpm test src/core/topo/types
```

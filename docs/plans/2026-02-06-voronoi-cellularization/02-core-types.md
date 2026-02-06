# Phase 2: Core Types

## Scope of Phase

Define all core TypeScript types used throughout the system:
- Ring configuration types
- Point2D type
- Cell type with metadata
- Ring order enum/type

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Point Type (`src/core/types/point.ts`)

Define `Point2D` type:
```typescript
export type Point2D = [x: number, y: number];
```

This represents a point in [-1, 1] coordinate space.

### 2. Ring Order Type (`src/core/led/ring-order.ts`)

Define ring processing order:
```typescript
export type RingOrder = "InnerFirst" | "OuterFirst";
```

Or use an enum if preferred.

### 3. Configuration Type (`src/core/types/config.ts`)

Define ring configuration:
```typescript
import type { RingOrder } from "../led/ring-order";
import type { Point2D } from "./point";

export interface RingConfig {
  center: Point2D;  // Center of the circle (default: [0, 0])
  diameter: number;  // Diameter in [-1, 1] space (default: 2.0 for full circle)
  startRingInclusive: number;
  endRingExclusive: number;
  ringLampCounts: number[];  // LED count per ring
  offsetAngle: number;  // Angle offset in radians
  order: RingOrder;
}

export interface VoronoiConfig {
  extensionAmount: number;  // Extension beyond circle boundary (as fraction of radius, default: 0.05)
}

export interface VisualizationConfig {
  backgroundColor: string;
  cellStrokeColor: string;
  cellFillColor: string;
  ledPointColor: string;
  circleStrokeColor: string;
  strokeWidth: number;
}

export interface Config {
  ring: RingConfig;
  voronoi: VoronoiConfig;
  visualization: VisualizationConfig;
}
```

### 4. Cell Type (`src/core/types/cell.ts`)

Define cell with metadata:
```typescript
import type { Point2D } from "./point";

export interface Cell {
  ledIndex: number;      // Sequential index (0-based)
  ledChannel: number;    // Channel number (same as ledIndex for now)
  ledRing: number;       // Ring index
  polygon: Point2D[];     // Polygon vertices in [-1, 1] space
  centroid: Point2D;      // Centroid of the polygon
}
```

### 5. LED Point Type (`src/core/led/led-point.ts`)

Define LED point with metadata:
```typescript
import type { Point2D } from "../types/point";

export interface LEDPoint {
  channel: number;
  ring: number;
  center: Point2D;
}
```

## Tests to Write

Create test files:
- `__tests__/core/types/point.test.ts` - Test Point2D type (basic type checking)
- `__tests__/core/types/config.test.ts` - Test config types (validation, defaults)
- `__tests__/core/types/cell.test.ts` - Test cell type structure
- `__tests__/core/led/ring-order.test.ts` - Test ring order type

Tests should verify:
- Types are correctly defined
- Required fields are present
- Type compatibility

## Validate

Run the following commands to validate:

```bash
pnpm test
```

TypeScript should compile without errors, and tests should pass (even if they're just type checks).

# Phase 8: Update Configuration Types

## Scope of Phase

Add `TopoConfig` interface and extend `VisualizationConfig` to support topo feature visualization settings.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Update Config Types (`src/core/types/config.ts`)

Add `TopoConfig` and extend `VisualizationConfig`:

```typescript
import type { RingOrder } from "../led/ring-order";
import type { Point2D } from "./point";

export interface RingConfig {
  center: Point2D; // Center of the circle (default: [0, 0])
  diameter: number; // Diameter in [-1, 1] space (default: 2.0 for full circle)
  startRingInclusive: number;
  endRingExclusive: number;
  ringLampCounts: number[]; // LED count per ring
  offsetAngle: number; // Angle offset in radians
  order: RingOrder;
}

export interface VoronoiConfig {
  extensionAmount: number; // Extension beyond circle boundary (as fraction of radius, default: 0.05)
}

export interface TopoConfig {
  enabled: boolean;
  featureFile?: string; // Path/URL to features JSON (or filename if in standard location)
  extractionMethod?: string; // Which method was used (for UI display)
}

export interface VisualizationConfig {
  backgroundColor: string;
  cellStrokeColor: string;
  cellFillColor: string;
  ledPointColor: string;
  circleStrokeColor: string;
  strokeWidth: number;
  featurePointColor: string; // NEW: Color for constraint points
  featureLineColor: string;   // NEW: Color for feature lines
  showFeatures: boolean;      // NEW: Toggle topo feature visualization
}

export interface Config {
  ring: RingConfig;
  voronoi: VoronoiConfig;
  topo: TopoConfig; // NEW
  visualization: VisualizationConfig;
}
```

### 2. Update Default Config (`src/web/state/params.ts`)

Update `getDefaultConfig` to include topo config:

```typescript
// ... existing imports ...

export function getDefaultConfig(): Config {
  return {
    ring: {
      center: [0, 0],
      diameter: 2.0,
      startRingInclusive: 0,
      endRingExclusive: 9,
      ringLampCounts: [1, 6, 12, 18, 24, 30, 36, 42, 48],
      offsetAngle: 0,
      order: "InnerFirst",
    },
    voronoi: {
      extensionAmount: 0.05,
    },
    topo: {
      enabled: false,
      featureFile: undefined,
      extractionMethod: undefined,
    },
    visualization: {
      backgroundColor: "#ffffff",
      cellStrokeColor: "#333333",
      cellFillColor: "#f0f0f0",
      ledPointColor: "#ff0000",
      circleStrokeColor: "#000000",
      strokeWidth: 1,
      featurePointColor: "#0066ff", // Blue for constraint points
      featureLineColor: "#0066ff80", // Semi-transparent blue for lines
      showFeatures: false,
    },
  };
}
```

### 3. Update Tests (`src/core/types/config.test.ts`)

Add tests for:
1. Default config includes topo section
2. TopoConfig structure validation
3. VisualizationConfig includes new fields

## Tests to Write

Update `src/core/types/config.test.ts`:
1. Test default config includes `topo` section
2. Test default topo config values
3. Test visualization config includes new fields
4. Test config type validation

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# Run tests
pnpm test src/core/types/config

# Run all tests
pnpm test
```

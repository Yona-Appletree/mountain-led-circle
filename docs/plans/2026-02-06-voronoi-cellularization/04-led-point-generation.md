# Phase 4: LED Point Generation

## Scope of Phase

Implement LED center point generation from ring configuration, matching the Rust reference implementation.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Generate LED Points (`src/core/led/generate-points.ts`)

Implement main function:
```typescript
import type { RingConfig } from "../types/config";
import type { RingOrder } from "./ring-order";
import type { LEDPoint } from "./led-point";

export function generateLEDPoints(config: RingConfig): LEDPoint[] {
  // 1. Calculate ring radii (even spacing from center to diameter/2)
  // 2. Process rings in order (InnerFirst or OuterFirst)
  // 3. For each ring:
  //    - Get lamp count from ringLampCounts array
  //    - Calculate angle step: 2π / lamp_count
  //    - Generate points: center + radius * [cos(angle), sin(angle)]
  //    - Apply offsetAngle
  // 4. Assign channel numbers sequentially
  // 5. Return array of LEDPoint objects
}
```

Key implementation details:
- Ring radius calculation: `radius = (diameter / 2) * (ringIndex / maxRingIndex)`
- Handle edge case: single ring (maxRingIndex = 0)
- Angle calculation: `angle = (2π * lampIndex / lampCount) + offsetAngle`
- Convert to [-1, 1] coordinate space (center at [0, 0])
- Channel assignment: sequential based on order

### 2. Helper Functions

If needed, extract helper functions:
- `calculateRingRadius(ringIndex, startRing, endRing, diameter): number`
- `generateRingPoints(center, radius, lampCount, offsetAngle): Point2D[]`

## Tests to Write

Create comprehensive tests:
- `__tests__/core/led/generate-points.test.ts`

Test cases:
1. **Single ring at center** (ring 0, 1 lamp)
   - Should generate 1 point at center [0, 0]
   - Channel should be 0

2. **Single ring with multiple lamps** (ring 0, 8 lamps)
   - Should generate 8 points
   - Points should be evenly spaced around circle
   - All points at same radius (0 for center ring)

3. **Multiple rings** (rings 0-2, counts [1, 8, 16])
   - Should generate 25 points total
   - InnerFirst: channels 0-0, 1-8, 9-24
   - OuterFirst: channels 0-15, 16-23, 24-24
   - Verify ring radii increase

4. **Offset angle** (single ring, offset π/4)
   - First point should be at angle π/4, not 0

5. **Edge cases**:
   - Empty ring counts array
   - Zero lamp count for a ring
   - startRing >= endRing

6. **Coordinate system**:
   - Verify points are in [-1, 1] range
   - Verify center is at [0, 0] for center ring

## Validate

Run the following commands to validate:

```bash
pnpm test
```

All LED generation tests should pass. Compare output with Rust reference implementation to ensure consistency.

# Phase 3: Geometry Utilities

## Scope of Phase

Implement geometry utility functions used throughout the system:
- Point utilities (distance, angle)
- Circle utilities (point-in-circle, circle-line intersection)
- Polygon utilities (centroid, area)

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Point Utilities (`src/core/geometry/point.ts`)

Implement point utility functions:
```typescript
import type { Point2D } from "../types/point";

export function distance(p1: Point2D, p2: Point2D): number {
  // Euclidean distance
}

export function angle(p1: Point2D, p2: Point2D): number {
  // Angle from p1 to p2 in radians
}

export function midpoint(p1: Point2D, p2: Point2D): Point2D {
  // Midpoint between two points
}
```

### 2. Circle Utilities (`src/core/geometry/circle.ts`)

Implement circle utility functions:
```typescript
import type { Point2D } from "../types/point";

export interface Circle {
  center: Point2D;
  radius: number;
}

export function pointInCircle(point: Point2D, circle: Circle): boolean {
  // Check if point is inside circle (including boundary)
}

export function pointOnCircle(point: Point2D, circle: Circle, tolerance?: number): boolean {
  // Check if point is on circle boundary (within tolerance)
}

export function circleLineIntersection(
  circle: Circle,
  p1: Point2D,
  p2: Point2D
): Point2D[] {
  // Find intersection points between circle and line segment
  // Returns array of 0, 1, or 2 intersection points
}
```

### 3. Polygon Utilities (`src/core/geometry/polygon.ts`)

Implement polygon utility functions:
```typescript
import type { Point2D } from "../types/point";

export function centroid(polygon: Point2D[]): Point2D {
  // Calculate centroid of polygon
  // Handle empty/edge cases
}

export function area(polygon: Point2D[]): number {
  // Calculate signed area of polygon (Shoelace formula)
  // Return absolute value
}

export function isConvex(polygon: Point2D[]): boolean {
  // Check if polygon is convex (optional, for validation)
}
```

## Tests to Write

Create comprehensive tests:
- `__tests__/core/geometry/point.test.ts`
  - Test distance calculation with known values
  - Test angle calculation (0°, 90°, 180°, 270°)
  - Test midpoint calculation
  
- `__tests__/core/geometry/circle.test.ts`
  - Test pointInCircle (inside, outside, on boundary)
  - Test pointOnCircle with tolerance
  - Test circleLineIntersection (0, 1, 2 intersections)
  - Test edge cases (tangent, no intersection, line through center)

- `__tests__/core/geometry/polygon.test.ts`
  - Test centroid calculation (square, triangle)
  - Test area calculation (known shapes)
  - Test edge cases (empty, single point, two points, collinear points)

## Validate

Run the following commands to validate:

```bash
pnpm test
```

All geometry tests should pass. Fix any edge cases or bugs discovered during testing.

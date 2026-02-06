# Phase 6: Cell Clipping

## Scope of Phase

Implement clipping of Voronoi cells to circular boundary with configurable extension beyond the boundary.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Clip Cells (`src/core/voronoi/clip.ts`)

Implement main function:
```typescript
import type { Point2D } from "../types/point";
import type { Circle } from "../geometry/circle";
import type { VoronoiCell } from "./compute";

export interface ClippedCell {
  polygon: Point2D[];
  siteIndex: number;
}

export function clipCellsToCircle(
  cells: VoronoiCell[],
  circle: Circle,
  extensionAmount: number
): ClippedCell[] {
  // 1. Calculate extended circle radius: radius * (1 + extensionAmount)
  // 2. For each cell:
  //    - Clip polygon to extended circle
  //    - Use circle-line intersection to find clip points
  //    - Keep points inside extended circle
  //    - Add intersection points at boundaries
  //    - Ensure polygon is closed
  // 3. Return clipped cells
}
```

Key implementation details:
- Extended radius: `extendedRadius = circle.radius * (1 + extensionAmount)`
- For each polygon edge:
  - Check if both endpoints are inside extended circle → keep edge
  - Check if both endpoints are outside → discard edge
  - If one inside, one outside → find intersection point, keep inside point + intersection
- Ensure polygon vertices are ordered correctly (counter-clockwise or clockwise consistently)
- Handle edge cases: empty polygons, single point, collinear points

### 2. Polygon Clipping Algorithm

Use Sutherland-Hodgman style clipping:
1. Iterate through polygon edges
2. For each edge, check intersection with circle
3. Keep points inside, add intersection points
4. Ensure proper ordering

Or use simpler approach:
1. Filter points inside extended circle
2. For edges that cross boundary, add intersection points
3. Sort points around circle to ensure proper order

### 3. Helper Functions

Extract helper functions if needed:
- `clipPolygonToCircle(polygon, circle, extendedRadius): Point2D[]`
- `isPointInsideCircle(point, circle, radius): boolean`
- `sortPointsAroundCircle(points, center): Point2D[]`

## Tests to Write

Create comprehensive tests:
- `__tests__/core/voronoi/clip.test.ts`

Test cases:
1. **Cell entirely inside circle**
   - Should remain unchanged (or all points kept)

2. **Cell entirely outside circle**
   - Should be clipped to empty or boundary only

3. **Cell crossing circle boundary**
   - Should clip to circle boundary
   - Should include intersection points
   - Should maintain polygon structure

4. **Cell with extension**
   - With extensionAmount = 0.1, verify cells extend beyond original circle
   - Verify extended boundary is correct

5. **Edge cases**:
   - Empty polygon
   - Single point polygon
   - Polygon tangent to circle
   - Polygon with multiple boundary crossings

6. **Integration test**:
   - Generate LED points → Voronoi → Clip
   - Verify all cells are properly clipped
   - Verify no cells extend beyond extended boundary

## Validate

Run the following commands to validate:

```bash
pnpm test
```

All clipping tests should pass. Verify that clipped polygons are valid (closed, properly ordered) and respect the extended circle boundary.

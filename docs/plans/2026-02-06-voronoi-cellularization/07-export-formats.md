# Phase 7: Export Formats

## Scope of Phase

Implement export functions to generate JSON data and OpenSCAD code files.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. JSON Export (`src/core/export/json.ts`)

Implement JSON export:
```typescript
import type { Cell } from "../types/cell";
import type { Config } from "../types/config";

export interface ExportData {
  config: Config;
  cells: Cell[];
  metadata: {
    totalCells: number;
    generatedAt: string;  // ISO timestamp
  };
}

export function exportToJSON(config: Config, cells: Cell[]): string {
  // 1. Create ExportData object
  // 2. Convert to JSON string with pretty formatting
  // 3. Return JSON string
}

export function exportToJSONFile(
  config: Config,
  cells: Cell[],
  filepath: string
): Promise<void> {
  // Write JSON to file (for CLI)
}
```

### 2. OpenSCAD Export (`src/core/export/openscad.ts`)

Implement OpenSCAD code generation:
```typescript
import type { Config } from "../types/config";
import type { Cell } from "../types/cell";

export interface OpenSCADExportOptions {
  dataFileName: string;  // Name of JSON data file
  scaleFactor: number;    // Convert [-1, 1] to mm (default: 100 for 200mm diameter)
}

export function generateOpenSCADCode(
  config: Config,
  cells: Cell[],
  options: OpenSCADExportOptions
): string {
  // 1. Generate OpenSCAD code that:
  //    - Imports JSON data file using import()
  //    - Defines module for each cell
  //    - Provides helper functions to access cell data
  // 2. Return OpenSCAD code as string
}
```

OpenSCAD code structure:
```openscad
// Generated Voronoi cell data
// Data file: cells.json

cells_data = import("cells.json");

function get_cell_polygon(cell_index) = cells_data["cells"][cell_index]["polygon"];
function get_cell_centroid(cell_index) = cells_data["cells"][cell_index]["centroid"];
function get_cell_led_ring(cell_index) = cells_data["cells"][cell_index]["ledRing"];
// ... more helper functions

module cell(index) {
  polygon = get_cell_polygon(index);
  // Scale from [-1, 1] to mm
  scaled_polygon = [for (p = polygon) [p[0] * scale, p[1] * scale]];
  linear_extrude(height = 1000) {
    polygon(scaled_polygon);
  }
}
```

### 3. Coordinate Conversion

Add utility to convert coordinates:
```typescript
export function convertToMM(point: Point2D, scaleFactor: number): Point2D {
  // Convert from [-1, 1] to mm
  // [-1, 1] maps to [-scaleFactor, scaleFactor]
}
```

## Tests to Write

Create comprehensive tests:
- `__tests__/core/export/json.test.ts`
  - Test JSON export format
  - Verify all fields are present
  - Verify JSON is valid and parseable
  - Test round-trip: export → parse → verify structure

- `__tests__/core/export/openscad.test.ts`
  - Test OpenSCAD code generation
  - Verify code structure
  - Verify coordinate conversion
  - Test with sample data

- `__tests__/core/export/coordinate-conversion.test.ts`
  - Test coordinate conversion from [-1, 1] to mm
  - Verify scaling is correct
  - Test edge cases (boundaries)

## Validate

Run the following commands to validate:

```bash
pnpm test
```

All export tests should pass. Verify that generated JSON is valid and OpenSCAD code is syntactically correct (can be checked manually or with OpenSCAD if available).

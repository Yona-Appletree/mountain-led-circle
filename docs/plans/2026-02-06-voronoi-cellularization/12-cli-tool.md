# Phase 12: CLI Tool

## Scope of Phase

Build CLI tool to read parameters JSON and generate OpenSCAD files.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Read Parameters (`src/cli/read-params.ts`)

Implement JSON reading:
```typescript
import { readFile } from "fs/promises";
import type { Config } from "../core/types/config";
import type { ExportData } from "../core/export/json";

export async function readParams(filepath: string): Promise<Config> {
  const content = await readFile(filepath, "utf-8");
  const data: ExportData = JSON.parse(content);
  return data.config;
}
```

### 2. Generate OpenSCAD (`src/cli/generate.ts`)

Implement generation logic:
```typescript
import type { Config } from "../core/types/config";
import { generateLEDPoints } from "../core/led/generate-points";
import { computeVoronoi } from "../core/voronoi/compute";
import { clipCellsToCircle } from "../core/voronoi/clip";
import { centroid } from "../core/geometry/polygon";
import { exportToJSONFile, exportToJSON } from "../core/export/json";
import { generateOpenSCADCode } from "../core/export/openscad";
import { writeFile } from "fs/promises";
import type { Cell } from "../core/types/cell";

export async function generateOpenSCADFiles(
  config: Config,
  outputDir: string,
  options: {
    dataFileName?: string;
    scadFileName?: string;
    scaleFactor?: number;
  }
): Promise<void> {
  // 1. Generate LED points
  const ledPoints = generateLEDPoints(config.ring);
  
  // 2. Compute Voronoi
  const voronoiCells = computeVoronoi(ledPoints);
  
  // 3. Clip to circle
  const circle = {
    center: config.ring.center,
    radius: config.ring.diameter / 2,
  };
  const clippedCells = clipCellsToCircle(
    voronoiCells,
    circle,
    config.voronoi.extensionAmount
  );
  
  // 4. Enrich with metadata
  const cells: Cell[] = clippedCells.map((cell, index) => ({
    ledIndex: index,
    ledChannel: ledPoints[cell.siteIndex].channel,
    ledRing: ledPoints[cell.siteIndex].ring,
    polygon: cell.polygon,
    centroid: centroid(cell.polygon),
  }));
  
  // 5. Export JSON data file
  const dataFileName = options.dataFileName || "cells.json";
  const dataPath = `${outputDir}/${dataFileName}`;
  await exportToJSONFile(config, cells, dataPath);
  
  // 6. Generate OpenSCAD code
  const scadFileName = options.scadFileName || "cells.scad";
  const scadPath = `${outputDir}/${scadFileName}`;
  const scadCode = generateOpenSCADCode(config, cells, {
    dataFileName,
    scaleFactor: options.scaleFactor || 100,
  });
  await writeFile(scadPath, scadCode, "utf-8");
  
  console.log(`Generated ${dataPath}`);
  console.log(`Generated ${scadPath}`);
}
```

### 3. CLI Entry Point (`src/cli/index.ts`)

Implement CLI argument parsing:
```typescript
import { readParams } from "./read-params";
import { generateOpenSCADFiles } from "./generate";

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length < 1) {
    console.error("Usage: pnpm cli <params.json> [output-dir] [scale-factor]");
    process.exit(1);
  }
  
  const paramsFile = args[0];
  const outputDir = args[1] || "generated";
  const scaleFactor = args[2] ? parseFloat(args[2]) : 100;
  
  try {
    const config = await readParams(paramsFile);
    await generateOpenSCADFiles(config, outputDir, {
      scaleFactor,
    });
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

main();
```

### 4. Update package.json

Add CLI script:
```json
{
  "scripts": {
    "cli": "tsx src/cli/index.ts"
  }
}
```

Or use `ts-node` if preferred.

## Tests to Write

Create tests:
- `__tests__/cli/read-params.test.ts`
  - Test reading valid JSON
  - Test error handling for invalid JSON
  - Test error handling for missing file

- `__tests__/cli/generate.test.ts`
  - Test generation with sample config
  - Test file creation
  - Test OpenSCAD code structure

## Validate

Run the following commands to validate:

```bash
# First, export a config from web UI
# Then test CLI:
pnpm cli generated/voronoi-config.json generated 100
```

Verify:
- JSON file is read correctly
- OpenSCAD files are generated
- Generated files are valid
- No errors occur

Test with different parameters and verify output.

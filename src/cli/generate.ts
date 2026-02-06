import type { Config } from "../core/types/config";
import { generateLEDPoints } from "../core/led/generate-points";
import { computeVoronoi } from "../core/voronoi/compute";
import { clipCellsToCircle } from "../core/voronoi/clip";
import { centroid } from "../core/geometry/polygon";
import { exportToJSONFile } from "../core/export/json";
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
  const voronoiResult = computeVoronoi(ledPoints);
  const voronoiCells = voronoiResult.cells;
  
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

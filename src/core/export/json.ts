import type { Cell } from "../types/cell";
import type { Config } from "../types/config";

export interface ExportData {
  config: Config;
  cells: Cell[];
  openscad: {
    code: string;
    scaleFactor: number;
  };
  metadata: {
    totalCells: number;
    generatedAt: string; // ISO timestamp
  };
}

/**
 * Export configuration, cells, and OpenSCAD code to JSON string.
 */
export function exportToJSON(config: Config, cells: Cell[], scaleFactor: number = 100): string {
  // Generate OpenSCAD code (using inline data instead of import)
  const openscadCode = generateOpenSCADCodeInline(config, cells, scaleFactor);
  
  const exportData: ExportData = {
    config,
    cells,
    openscad: {
      code: openscadCode,
      scaleFactor,
    },
    metadata: {
      totalCells: cells.length,
      generatedAt: new Date().toISOString(),
    },
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * Generate OpenSCAD code with data embedded inline instead of importing from a file.
 */
function generateOpenSCADCodeInline(
  config: Config,
  cells: Cell[],
  scaleFactor: number
): string {
  const lines: string[] = [];

  // Header comment
  lines.push("// Generated Voronoi cell data");
  lines.push(`// Scale factor: ${scaleFactor} (converts [-1, 1] to mm)`);
  lines.push("// Generated at: " + new Date().toISOString());
  lines.push("");

  // Embed cells data directly in OpenSCAD native format
  lines.push("// Cell data (OpenSCAD native format)");
  lines.push("// cells_data[i] = [polygon, centroid, ledIndex, ledChannel, ledRing]");
  lines.push("cells_data = [");
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const comma = i < cells.length - 1 ? "," : "";
    lines.push(`  [`);
    lines.push(`    ${formatPolygonForOpenSCAD(cell.polygon)},`);
    lines.push(`    ${formatPointForOpenSCAD(cell.centroid)},`);
    lines.push(`    ${cell.ledIndex},`);
    lines.push(`    ${cell.ledChannel},`);
    lines.push(`    ${cell.ledRing}`);
    lines.push(`  ]${comma}`);
  }
  lines.push("];");
  lines.push("");
  
  // Helper functions to access cell data
  lines.push("// Helper functions to access cell data");
  lines.push(`function get_cell_polygon(cell_index) = cells_data[cell_index][0];`);
  lines.push(`function get_cell_centroid(cell_index) = cells_data[cell_index][1];`);
  lines.push(`function get_cell_led_index(cell_index) = cells_data[cell_index][2];`);
  lines.push(`function get_cell_led_channel(cell_index) = cells_data[cell_index][3];`);
  lines.push(`function get_cell_led_ring(cell_index) = cells_data[cell_index][4];`);
  lines.push(`function get_total_cells() = len(cells_data);`);
  lines.push("");


  // Scale polygon points from [-1, 1] to mm
  lines.push("// Scale polygon points from [-1, 1] to mm");
  lines.push(`function scale_polygon(polygon) = [for (p = polygon) [p[0] * ${scaleFactor}, p[1] * ${scaleFactor}]];`);
  lines.push("");

  // Scale a single point
  lines.push("// Scale a single point from [-1, 1] to mm");
  lines.push(`function scale_point(point) = [point[0] * ${scaleFactor}, point[1] * ${scaleFactor}];`);
  lines.push("");

  // Module to create a cell (2D polygon)
  lines.push("// Module to create a cell (2D polygon)");
  lines.push("module cell(index) {");
  lines.push("  polygon = get_cell_polygon(index);");
  lines.push("  scaled_polygon = scale_polygon(polygon);");
  lines.push("  polygon(scaled_polygon);");
  lines.push("}");
  lines.push("");

  // Module to create all cells
  lines.push("// Module to create all cells");
  lines.push("module all_cells() {");
  lines.push("  for (i = [0 : get_total_cells() - 1]) {");
  lines.push("    cell(i);");
  lines.push("  }");
  lines.push("}");
  lines.push("");

  // Export configuration info as variables
  lines.push("// Configuration");
  lines.push(`ring_center = ${JSON.stringify(config.ring.center)};`);
  lines.push(`ring_diameter = ${config.ring.diameter};`);
  lines.push(`voronoi_extension = ${config.voronoi.extensionAmount};`);
  lines.push(`scale_factor = ${scaleFactor};`);

  return lines.join("\n");
}

/**
 * Format a polygon array for OpenSCAD syntax.
 */
function formatPolygonForOpenSCAD(polygon: [number, number][]): string {
  const points = polygon.map(p => formatPointForOpenSCAD(p));
  return `[${points.join(", ")}]`;
}

/**
 * Format a point for OpenSCAD syntax.
 */
function formatPointForOpenSCAD(point: [number, number]): string {
  return `[${point[0]}, ${point[1]}]`;
}

/**
 * Export configuration and cells to JSON file.
 */
export async function exportToJSONFile(
  config: Config,
  cells: Cell[],
  filepath: string
): Promise<void> {
  const { writeFile } = await import("fs/promises");
  const json = exportToJSON(config, cells);
  await writeFile(filepath, json, "utf-8");
}

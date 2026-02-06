import type { Config } from "../types/config";
import type { Cell } from "../types/cell";

export interface OpenSCADExportOptions {
  dataFileName: string; // Name of JSON data file
  scaleFactor: number; // Convert [-1, 1] to mm (default: 100 for 200mm diameter)
}

/**
 * Convert a point from [-1, 1] coordinate space to millimeters.
 */
export function convertToMM(point: [number, number], scaleFactor: number): [number, number] {
  return [point[0] * scaleFactor, point[1] * scaleFactor];
}

/**
 * Generate OpenSCAD code that imports JSON data and provides helper functions.
 */
export function generateOpenSCADCode(
  config: Config,
  cells: Cell[],
  options: OpenSCADExportOptions
): string {
  const { dataFileName, scaleFactor } = options;

  const lines: string[] = [];

  // Header comment
  lines.push("// Generated Voronoi cell data");
  lines.push(`// Data file: ${dataFileName}`);
  lines.push(`// Scale factor: ${scaleFactor} (converts [-1, 1] to mm)`);
  lines.push("// Generated at: " + new Date().toISOString());
  lines.push("");

  // Import JSON data
  lines.push(`cells_data = import("${dataFileName}");`);
  lines.push("");

  // Helper functions to access cell data
  lines.push("// Helper functions to access cell data");
  lines.push(`function get_cell_polygon(cell_index) = cells_data["cells"][cell_index]["polygon"];`);
  lines.push(`function get_cell_centroid(cell_index) = cells_data["cells"][cell_index]["centroid"];`);
  lines.push(`function get_cell_led_index(cell_index) = cells_data["cells"][cell_index]["ledIndex"];`);
  lines.push(`function get_cell_led_channel(cell_index) = cells_data["cells"][cell_index]["ledChannel"];`);
  lines.push(`function get_cell_led_ring(cell_index) = cells_data["cells"][cell_index]["ledRing"];`);
  lines.push(`function get_total_cells() = cells_data["metadata"]["totalCells"];`);
  lines.push("");

  // Scale polygon points from [-1, 1] to mm
  lines.push("// Scale polygon points from [-1, 1] to mm");
  lines.push(`function scale_polygon(polygon) = [for (p = polygon) [p[0] * ${scaleFactor}, p[1] * ${scaleFactor}]];`);
  lines.push("");

  // Scale a single point
  lines.push("// Scale a single point from [-1, 1] to mm");
  lines.push(`function scale_point(point) = [point[0] * ${scaleFactor}, point[1] * ${scaleFactor}];`);
  lines.push("");

  // Module to create a cell (extruded polygon)
  lines.push("// Module to create a cell (extruded polygon)");
  lines.push("module cell(index, height = 1000) {");
  lines.push("  polygon = get_cell_polygon(index);");
  lines.push("  scaled_polygon = scale_polygon(polygon);");
  lines.push("  linear_extrude(height = height) {");
  lines.push("    polygon(scaled_polygon);");
  lines.push("  }");
  lines.push("}");
  lines.push("");

  // Module to create all cells
  lines.push("// Module to create all cells");
  lines.push("module all_cells(height = 1000) {");
  lines.push("  for (i = [0 : get_total_cells() - 1]) {");
  lines.push("    cell(i, height);");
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

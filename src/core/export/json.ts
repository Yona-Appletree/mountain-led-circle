import type { Cell } from "../types/cell";
import type { Config } from "../types/config";

export interface ExportData {
  config: Config;
  cells: Cell[];
  metadata: {
    totalCells: number;
    generatedAt: string; // ISO timestamp
  };
}

/**
 * Export configuration and cells to JSON string.
 */
export function exportToJSON(config: Config, cells: Cell[]): string {
  const exportData: ExportData = {
    config,
    cells,
    metadata: {
      totalCells: cells.length,
      generatedAt: new Date().toISOString(),
    },
  };

  return JSON.stringify(exportData, null, 2);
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

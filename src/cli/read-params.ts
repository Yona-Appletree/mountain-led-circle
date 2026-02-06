import { readFile } from "fs/promises";
import type { Config } from "../core/types/config";
import type { ExportData } from "../core/export/json";

export async function readParams(filepath: string): Promise<Config> {
  const content = await readFile(filepath, "utf-8");
  const data: ExportData = JSON.parse(content);
  return data.config;
}

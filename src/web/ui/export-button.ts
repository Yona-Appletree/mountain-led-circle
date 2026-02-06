import type { Config } from "../../core/types/config";
import type { Cell } from "../../core/types/cell";
import { exportToJSON } from "../../core/export/json";
import { downloadJSON } from "../export/download";

export function createExportButton(
  container: HTMLElement,
  getCurrentConfig: () => Config,
  getCurrentCells: () => Cell[]
): void {
  const button = document.createElement("button");
  button.textContent = "Export JSON";
  button.style.padding = "10px 20px";
  button.style.fontSize = "16px";
  button.style.backgroundColor = "#007bff";
  button.style.color = "white";
  button.style.border = "none";
  button.style.borderRadius = "4px";
  button.style.cursor = "pointer";
  button.addEventListener("click", () => {
    const config = getCurrentConfig();
    const cells = getCurrentCells();
    const json = exportToJSON(config, cells);
    downloadJSON(JSON.parse(json), "voronoi-config.json");
  });
  container.appendChild(button);
}

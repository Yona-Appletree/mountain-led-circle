import type { Config } from "../../core/types/config";
import type { Cell } from "../../core/types/cell";
import { exportToJSON } from "../../core/export/json";
import { downloadJSON, downloadText } from "../export/download";

export function createExportButton(
  container: HTMLElement,
  getCurrentConfig: () => Config,
  getCurrentCells: () => Cell[]
): void {
  // Create container for buttons
  const buttonContainer = document.createElement("div");
  buttonContainer.style.display = "flex";
  buttonContainer.style.gap = "10px";
  
  // Export JSON button
  const jsonButton = document.createElement("button");
  jsonButton.textContent = "Export JSON";
  jsonButton.style.padding = "10px 20px";
  jsonButton.style.fontSize = "16px";
  jsonButton.style.backgroundColor = "#007bff";
  jsonButton.style.color = "white";
  jsonButton.style.border = "none";
  jsonButton.style.borderRadius = "4px";
  jsonButton.style.cursor = "pointer";
  jsonButton.addEventListener("click", () => {
    const config = getCurrentConfig();
    const cells = getCurrentCells();
    const json = exportToJSON(config, cells, 100); // Default scale factor 100mm
    downloadJSON(JSON.parse(json), "voronoi-export.json");
  });
  
  // Export OpenSCAD button
  const scadButton = document.createElement("button");
  scadButton.textContent = "Export OpenSCAD";
  scadButton.style.padding = "10px 20px";
  scadButton.style.fontSize = "16px";
  scadButton.style.backgroundColor = "#28a745";
  scadButton.style.color = "white";
  scadButton.style.border = "none";
  scadButton.style.borderRadius = "4px";
  scadButton.style.cursor = "pointer";
  scadButton.addEventListener("click", () => {
    const config = getCurrentConfig();
    const cells = getCurrentCells();
    const json = exportToJSON(config, cells, 100);
    const exportData = JSON.parse(json);
    // Extract OpenSCAD code from the export
    downloadText(exportData.openscad.code, "cells.scad");
  });
  
  buttonContainer.appendChild(jsonButton);
  buttonContainer.appendChild(scadButton);
  container.appendChild(buttonContainer);
}

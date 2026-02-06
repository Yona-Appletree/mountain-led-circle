# Phase 11: Web UI Export

## Scope of Phase

Add JSON download functionality to export current parameters and generated cells.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Download Utility (`src/web/export/download.ts`)

Implement download functionality:
```typescript
export function downloadJSON(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
```

### 2. Export Button (`src/web/ui/export-button.ts`)

Create export button component:
```typescript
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
  button.addEventListener("click", () => {
    const config = getCurrentConfig();
    const cells = getCurrentCells();
    const json = exportToJSON(config, cells);
    downloadJSON(JSON.parse(json), "voronoi-config.json");
  });
  container.appendChild(button);
}
```

### 3. Wire Up to Entry Point

Update `src/web/index.ts`:
```typescript
import { createExportButton } from "./ui/export-button";

// ... existing code ...

let currentCells: Cell[] = [];

function updatePreview(config: Config) {
  // ... existing preview code ...
  currentCells = cells;  // Store current cells
  renderer.render(config, cells);
}

const exportContainer = document.getElementById("export");
if (exportContainer) {
  createExportButton(
    exportContainer,
    () => state.config,
    () => currentCells
  );
}
```

### 4. Add Export Section to HTML

Update `index.html`:
```html
<div id="export">
  <!-- Export button will be added here -->
</div>
```

## Tests to Write

Create tests:
- `__tests__/web/export/download.test.ts`
  - Test downloadJSON function
  - Mock DOM APIs if needed
  - Verify blob creation and download trigger

Note: Full download testing may require browser automation. Basic unit tests verify the logic.

## Validate

Run the following commands to validate:

```bash
pnpm dev
```

Verify in browser:
- Export button is visible and clickable
- Clicking button downloads JSON file
- Downloaded JSON contains correct data
- JSON is valid and parseable
- File has appropriate name

Fix any download issues or data format problems.

# Phase 10: Add Topo Controls to Web UI

## Scope of Phase

Add UI controls for selecting feature files and displaying extraction method information in the web UI controls panel.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Update Controls (`src/web/ui/controls.ts`)

Add topo controls section to the controls panel:

```typescript
// ... existing imports ...
import type { Config } from "../../core/types/config";

export function createControls(
  container: HTMLElement,
  config: Config,
  onConfigChange: (config: Config) => void
): void {
  // ... existing controls ...

  // Topo Controls Section
  const topoSection = document.createElement("div");
  topoSection.className = "control-section";
  
  const topoTitle = document.createElement("h3");
  topoTitle.textContent = "Topographic Features";
  topoSection.appendChild(topoTitle);

  // Enable toggle
  const enabledLabel = document.createElement("label");
  enabledLabel.textContent = "Enable Topo Features:";
  const enabledCheckbox = document.createElement("input");
  enabledCheckbox.type = "checkbox";
  enabledCheckbox.checked = config.topo.enabled;
  enabledCheckbox.addEventListener("change", () => {
    onConfigChange({
      ...config,
      topo: {
        ...config.topo,
        enabled: enabledCheckbox.checked,
      },
    });
  });
  enabledLabel.appendChild(enabledCheckbox);
  topoSection.appendChild(enabledLabel);

  // Feature file input
  const fileLabel = document.createElement("label");
  fileLabel.textContent = "Feature File:";
  const fileInput = document.createElement("input");
  fileInput.type = "text";
  fileInput.placeholder = "data/features/mt_hood_contour.json";
  fileInput.value = config.topo.featureFile || "";
  fileInput.disabled = !config.topo.enabled;
  fileInput.addEventListener("input", () => {
    onConfigChange({
      ...config,
      topo: {
        ...config.topo,
        featureFile: fileInput.value || undefined,
      },
    });
  });
  fileLabel.appendChild(fileInput);
  topoSection.appendChild(fileLabel);

  // File picker button (optional - for easier file selection)
  const fileButton = document.createElement("button");
  fileButton.textContent = "Browse...";
  fileButton.disabled = !config.topo.enabled;
  fileButton.addEventListener("click", () => {
    // Create file input for browsing
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.addEventListener("change", (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        // For web, we need to handle file loading differently
        // Could use FileReader or just set the path if served statically
        const reader = new FileReader();
        reader.onload = (e) => {
          // For now, just update the path
          // In a real app, you might want to handle file uploads
          fileInput.value = file.name;
          onConfigChange({
            ...config,
            topo: {
              ...config.topo,
              featureFile: file.name,
            },
          });
        };
        // Or just set the filename for static files
        fileInput.value = file.name;
        onConfigChange({
          ...config,
          topo: {
            ...config.topo,
            featureFile: file.name,
          },
        });
      }
    });
    input.click();
  });
  topoSection.appendChild(fileButton);

  // Extraction method display (read-only, shows which method was used)
  if (config.topo.extractionMethod) {
    const methodLabel = document.createElement("div");
    methodLabel.textContent = `Method: ${config.topo.extractionMethod}`;
    methodLabel.style.fontSize = "0.9em";
    methodLabel.style.color = "#666";
    topoSection.appendChild(methodLabel);
  }

  // Show features toggle (in visualization section, but could be here too)
  // Actually, this should be in visualization section - see below

  container.appendChild(topoSection);
}
```

### 2. Update Visualization Controls

Add "Show Features" toggle to visualization section:

```typescript
// In visualization section of controls.ts
const showFeaturesLabel = document.createElement("label");
showFeaturesLabel.textContent = "Show Topo Features:";
const showFeaturesCheckbox = document.createElement("input");
showFeaturesCheckbox.type = "checkbox";
showFeaturesCheckbox.checked = config.visualization.showFeatures;
showFeaturesCheckbox.disabled = !config.topo.enabled; // Disable if topo not enabled
showFeaturesCheckbox.addEventListener("change", () => {
  onConfigChange({
    ...config,
    visualization: {
      ...config.visualization,
      showFeatures: showFeaturesCheckbox.checked,
    },
  });
});
showFeaturesLabel.appendChild(showFeaturesCheckbox);
visualizationSection.appendChild(showFeaturesLabel);
```

### 3. Auto-detect Extraction Method

When a feature file is loaded, extract the method from the JSON and update config:

```typescript
// In web/index.ts, after loading feature:
if (config.topo.enabled && config.topo.featureFile) {
  try {
    const feature = await loadTopoFeature(config.topo.featureFile);
    renderer.setTopoFeature(feature);
    
    // Update config with extraction method if not set
    if (!config.topo.extractionMethod && feature.method) {
      const newConfig = {
        ...config,
        topo: {
          ...config.topo,
          extractionMethod: feature.method,
        },
      };
      // Update state with new config
      // (This depends on your state management)
    }
  } catch (error) {
    // ... error handling ...
  }
}
```

## Tests to Write

Manual testing:
1. Enable/disable topo features - verify controls enable/disable
2. Enter feature file path - verify it loads
3. Toggle show features - verify overlay appears/disappears
4. Verify extraction method displays when file is loaded

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# Start dev server
pnpm dev

# Verify in browser:
# 1. Topo controls section appears
# 2. Enable checkbox works
# 3. File input works
# 4. Show features toggle works
# 5. Extraction method displays when file loaded
```

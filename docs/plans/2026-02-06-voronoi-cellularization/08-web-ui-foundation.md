# Phase 8: Web UI Foundation

## Scope of Phase

Set up the web UI foundation with Vite dev server, HTML entry point, and basic structure.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. HTML Entry Point (`index.html`)

Create basic HTML structure:
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Voronoi LED Cellularization</title>
  <style>
    /* Basic reset and layout styles */
  </style>
</head>
<body>
  <div id="app">
    <h1>Voronoi LED Cellularization</h1>
    <div id="controls">
      <!-- Controls will be added in next phase -->
    </div>
    <div id="preview">
      <canvas id="canvas"></canvas>
    </div>
    <div id="export">
      <!-- Export button will be added later -->
    </div>
  </div>
  <script type="module" src="/src/web/index.ts"></script>
</body>
</html>
```

### 2. Web UI Entry Point (`src/web/index.ts`)

Create basic entry point:
```typescript
// Initialize web UI
console.log("Web UI initialized");

// Get canvas element
const canvas = document.getElementById("canvas") as HTMLCanvasElement;
if (!canvas) {
  throw new Error("Canvas element not found");
}

// Set canvas size
canvas.width = 800;
canvas.height = 800;

// TODO: Wire up controls and preview in next phases
```

### 3. Basic Styles

Add minimal CSS for layout:
- Center content
- Canvas styling
- Basic form styling (for controls)

### 4. Vite Configuration Check

Ensure `vite.config.ts` is configured correctly:
- Root directory
- Entry point: `index.html`
- Build output: `dist/`

## Tests to Write

No tests needed for this phase (UI setup only).

## Validate

Run the following commands to validate:

```bash
pnpm dev
```

Vite dev server should start successfully. Open browser and verify:
- HTML loads correctly
- Canvas element is present
- No console errors
- Auto-reload works when files change

Fix any configuration issues or errors.

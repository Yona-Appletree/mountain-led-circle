# Phase 9: Web UI Controls

## Scope of Phase

Build parameter input controls and state management for the web UI.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Parameter State (`src/web/state/params.ts`)

Implement state management:
```typescript
import type { Config } from "../../core/types/config";

export interface ParamState {
  config: Config;
  onChange: (config: Config) => void;
}

export function createParamState(
  initialConfig: Config,
  onChange: (config: Config) => void
): ParamState {
  return {
    config: initialConfig,
    onChange,
  };
}

export function updateConfig(
  state: ParamState,
  updates: Partial<Config>
): void {
  state.config = { ...state.config, ...updates };
  state.onChange(state.config);
}
```

### 2. Default Configuration

Create default config:
```typescript
export function getDefaultConfig(): Config {
  return {
    ring: {
      center: [0, 0],
      diameter: 2.0,
      startRingInclusive: 0,
      endRingExclusive: 9,
      ringLampCounts: [1, 8, 12, 16, 24, 32, 40, 48, 60],
      offsetAngle: 0,
      order: "InnerFirst",
    },
    voronoi: {
      extensionAmount: 0.05,
    },
    visualization: {
      backgroundColor: "#ffffff",
      cellStrokeColor: "#333333",
      cellFillColor: "#f0f0f0",
      ledPointColor: "#ff0000",
      circleStrokeColor: "#000000",
      strokeWidth: 1,
    },
  };
}
```

### 3. Controls UI (`src/web/ui/controls.ts`)

Implement control inputs:
```typescript
import type { Config } from "../../core/types/config";
import type { ParamState } from "../state/params";

export function createControls(
  container: HTMLElement,
  state: ParamState
): void {
  // Create form inputs for all config parameters:
  // - Center X, Y
  // - Diameter
  // - Ring counts (array input)
  // - Offset angle
  // - Ring order (select)
  // - Extension amount
  // - Visualization colors and stroke width
  
  // Wire up event listeners to update state
  // Use appropriate input types (number, color, select, etc.)
}
```

Control structure:
- **Ring Configuration**:
  - Center X, Y (number inputs)
  - Diameter (number input)
  - Ring counts (text input for array, or individual inputs)
  - Start ring, End ring (number inputs)
  - Offset angle (number input, in degrees or radians)
  - Ring order (select: InnerFirst/OuterFirst)
  
- **Voronoi Configuration**:
  - Extension amount (number input, 0-1 range)
  
- **Visualization**:
  - Background color (color input)
  - Cell stroke color (color input)
  - Cell fill color (color input)
  - LED point color (color input)
  - Circle stroke color (color input)
  - Stroke width (number input)

### 4. Wire Up to Entry Point

Update `src/web/index.ts`:
```typescript
import { createParamState, getDefaultConfig } from "./state/params";
import { createControls } from "./ui/controls";

const config = getDefaultConfig();
const state = createParamState(config, (newConfig) => {
  console.log("Config updated:", newConfig);
  // TODO: Trigger preview update in next phase
});

const controlsContainer = document.getElementById("controls");
if (controlsContainer) {
  createControls(controlsContainer, state);
}
```

## Tests to Write

Create tests:
- `__tests__/web/state/params.test.ts`
  - Test state creation
  - Test config updates
  - Test onChange callback invocation

- `__tests__/web/ui/controls.test.ts` (optional, UI testing)
  - Test control creation
  - Test input value updates

## Validate

Run the following commands to validate:

```bash
pnpm dev
```

Verify in browser:
- All controls are visible and functional
- Changing values updates the state (check console logs)
- No console errors
- Controls are properly styled and accessible

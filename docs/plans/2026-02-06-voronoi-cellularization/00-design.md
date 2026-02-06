# Voronoi Cellularization - Design

## Scope of Work

Build a TypeScript-based system to generate Voronoi cellularization for a circular LED array display with:
- Core math/logic library (separated from UI)
- Web UI for parameter tweaking and preview
- CLI tool to generate OpenSCAD files
- Comprehensive testing with Vitest

## File Structure

```
.
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── index.html                    # Web UI entry point
├── src/
│   ├── core/
│   │   ├── types/
│   │   │   ├── config.ts         # Ring configuration types
│   │   │   ├── point.ts          # Point2D type
│   │   │   └── cell.ts           # Cell type with metadata
│   │   ├── led/
│   │   │   ├── ring-order.ts     # RingOrder enum/type
│   │   │   └── generate-points.ts # Generate LED center points
│   │   ├── voronoi/
│   │   │   ├── compute.ts        # Compute Voronoi diagram
│   │   │   └── clip.ts           # Clip cells to circle boundary
│   │   ├── geometry/
│   │   │   ├── circle.ts         # Circle intersection utilities
│   │   │   ├── polygon.ts        # Polygon utilities (centroid, area)
│   │   │   └── point.ts          # Point utilities (distance, etc.)
│   │   └── export/
│   │       ├── json.ts           # Export to JSON format
│   │       └── openscad.ts       # Generate OpenSCAD code
│   ├── web/
│   │   ├── index.ts              # Web UI entry point
│   │   ├── ui/
│   │   │   ├── controls.ts       # Parameter input controls
│   │   │   └── preview.ts        # 2D preview renderer (Canvas)
│   │   ├── state/
│   │   │   └── params.ts         # Parameter state management
│   │   └── export/
│   │       └── download.ts       # Download JSON functionality
│   └── cli/
│       ├── index.ts              # CLI entry point
│       ├── read-params.ts        # Read parameters JSON
│       └── generate.ts            # Generate OpenSCAD files
└── __tests__/                    # Test files mirror src structure
    ├── core/
    │   ├── led/
    │   │   └── generate-points.test.ts
    │   ├── voronoi/
    │   │   ├── compute.test.ts
    │   │   └── clip.test.ts
    │   └── geometry/
    │       ├── circle.test.ts
    │       └── polygon.test.ts
    └── ...
```

## Conceptual Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Web UI                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐ │
│  │   Controls   │───▶│   Preview    │───▶│   Export     │ │
│  │  (Inputs)    │    │  (Canvas)    │    │  (JSON)      │ │
│  └──────────────┘    └──────────────┘    └──────────────┘ │
│         │                    │                    │         │
│         └────────────────────┼────────────────────┘         │
│                              │                              │
│                              ▼                              │
│                    ┌──────────────────┐                      │
│                    │  Parameter State │                      │
│                    └──────────────────┘                      │
└───────────────────────────────┬──────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                      Core Library                           │
│                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │ LED Points   │───▶│   Voronoi   │───▶│    Clip     │  │
│  │ Generation   │    │  Computation│    │   to Circle │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│         │                    │                    │        │
│         └────────────────────┼────────────────────┘        │
│                              │                              │
│                              ▼                              │
│                    ┌──────────────────┐                     │
│                    │  Cell Metadata   │                     │
│                    │  (polygon, etc.) │                     │
│                    └──────────────────┘                     │
│                              │                              │
│         ┌────────────────────┼────────────────────┐         │
│         │                    │                    │         │
│         ▼                    ▼                    ▼         │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │   Polygon    │    │    Circle    │    │    Point     │  │
│  │  Utilities   │    │  Utilities   │    │  Utilities   │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
└───────────────────────────────┬──────────────────────────────┘
                                │
                ┌───────────────┼───────────────┐
                │               │               │
                ▼               ▼               ▼
        ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
        │  JSON Export │ │ OpenSCAD Gen │ │   CLI Tool  │
        └──────────────┘ └──────────────┘ └──────────────┘
```

## Main Components and Interactions

### Core Library (`src/core/`)

**Types** (`src/core/types/`):
- `config.ts`: Ring configuration (center, diameter, ring counts, offset angle, order)
- `point.ts`: Point2D type `[x: number, y: number]`
- `cell.ts`: Cell type with LED metadata and polygon

**LED Generation** (`src/core/led/`):
- `ring-order.ts`: Enum/type for InnerFirst/OuterFirst
- `generate-points.ts`: Generate LED center points from ring configuration
  - Input: RingConfig
  - Output: Array of Point2D with metadata (channel, ring index)

**Voronoi Computation** (`src/core/voronoi/`):
- `compute.ts`: Compute Voronoi diagram using d3-delaunay
  - Input: Array of Point2D
  - Output: Voronoi diagram (cells as polygons)
- `clip.ts`: Clip Voronoi cells to circular boundary with extension
  - Input: Voronoi cells, circle center/radius, extension amount
  - Output: Clipped polygons

**Geometry Utilities** (`src/core/geometry/`):
- `circle.ts`: Circle-line intersection, point-in-circle checks
- `polygon.ts`: Centroid calculation, area calculation
- `point.ts`: Distance, angle calculations

**Export** (`src/core/export/`):
- `json.ts`: Export cells to JSON format (for web UI)
- `openscad.ts`: Generate OpenSCAD code that imports JSON

### Web UI (`src/web/`)

**Entry Point** (`src/web/index.ts`):
- Initialize UI, wire up controls to preview

**Controls** (`src/web/ui/controls.ts`):
- HTML form inputs for all parameters
- Real-time updates to parameter state

**Preview** (`src/web/ui/preview.ts`):
- Canvas-based 2D renderer
- Draws LED points, Voronoi cells, circle boundary
- Updates on parameter changes

**State** (`src/web/state/params.ts`):
- Manages parameter state
- Triggers recomputation on changes

**Export** (`src/web/export/download.ts`):
- Downloads current parameters as JSON

### CLI Tool (`src/cli/`)

**Entry Point** (`src/cli/index.ts`):
- CLI argument parsing
- Orchestrates reading params and generating OpenSCAD

**Read Params** (`src/cli/read-params.ts`):
- Reads parameters JSON file
- Validates structure

**Generate** (`src/cli/generate.ts`):
- Generates Voronoi cells from parameters
- Exports JSON data file
- Generates OpenSCAD code that imports JSON

## Data Flow

1. **Web UI Flow**:
   - User adjusts parameters → State updates → Core library recomputes → Preview updates
   - User clicks export → Parameters serialized to JSON → Download triggered

2. **CLI Flow**:
   - Read parameters JSON → Core library generates cells → Export JSON data → Generate OpenSCAD code

3. **Core Library Flow**:
   - Config → LED points → Voronoi diagram → Clipped cells → Metadata enrichment → Export

## Key Design Decisions

1. **Granular Files**: One concept per file, main function/type at top
2. **Separation**: Core library has no UI dependencies
3. **Coordinate System**: [-1, 1] internally, convert to mm for OpenSCAD
4. **Testing**: Comprehensive tests for all math/logic, mirror source structure
5. **Export Format**: JSON data + OpenSCAD code that imports it
6. **Package Manager**: Use pnpm

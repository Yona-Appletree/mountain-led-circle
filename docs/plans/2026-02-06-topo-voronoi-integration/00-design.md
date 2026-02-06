# Topo-Voronoi Integration Design

## Scope of Work

Integrate topographic data into the Voronoi cellularization system to perturb the pattern so that cells better follow mountain contours. This initial phase focuses on:

1. **Feature extraction**: Extract high-contrast points from topographic DEM data (GeoTIFF) using pluggable methods
2. **Coordinate transformation**: Transform topo features to match the Voronoi coordinate space `[-1, 1]`
3. **Voronoi integration**: Add extracted feature points as constraint points in the Voronoi computation
4. **Visualization**: Display topo features as overlay in the web UI preview

**Explicitly NOT in scope** (for now):
- Manual adjustment of constraint points
- Post-Voronoi edge snapping/processing
- User interaction with topo features
- Weighted Voronoi (using simple point addition)

## File Structure

```
python/                              # NEW: All Python code (separate from TypeScript)
├── topo/
│   ├── extract/
│   │   ├── __init__.py             # NEW: Export extraction methods
│   │   ├── base.py                 # NEW: Base class for extraction methods
│   │   ├── contour.py              # NEW: Contour extraction method
│   │   └── gradient.py            # NEW: Future gradient method (placeholder)
│   ├── transform.py                # NEW: Coordinate transformation utilities
│   └── extract_features.py        # NEW: CLI tool to extract features from GeoTIFF
├── fetch_topo.py                   # MOVE: from src/ (existing)
├── process_topo.py                 # MOVE: from src/ (existing)
└── verify_api_key.py               # MOVE: from src/ (existing)

src/                                 # TypeScript only
├── core/
│   ├── topo/                       # NEW: TypeScript topo core functionality
│   │   ├── types.ts                # NEW: TopoFeature, TopoPoint, etc.
│   │   ├── load.ts                 # NEW: Load feature JSON files
│   │   └── transform.ts            # NEW: Coordinate transformation (if needed in TS)
│   │
│   ├── voronoi/
│   │   ├── compute.ts              # UPDATE: Accept optional constraint points
│   │   └── clip.ts                 # (existing)
│   │
│   └── types/
│       └── config.ts               # UPDATE: Add TopoConfig, extend VisualizationConfig
│
└── web/
    ├── ui/
    │   ├── preview.ts              # UPDATE: Add topo feature overlay rendering
    │   └── controls.ts             # UPDATE: Add topo controls (file selector, method dropdown)
    └── state/
        └── params.ts                # UPDATE: Handle topo config state

data/
└── features/                       # NEW: Directory for extracted feature JSON files
    ├── mt_hood_contour.json        # Example output
    └── mt_hood_gradient.json       # Future example output
```

## Conceptual Architecture

### Data Flow

```
GeoTIFF (DEM)
    ↓
[Python CLI: extract_features.py]
    ├─→ Load GeoTIFF (rasterio)
    ├─→ Select extraction method (pluggable)
    ├─→ Extract features (contour/gradient/etc.)
    ├─→ Transform coordinates to [-1, 1] space
    └─→ Export JSON feature file
         ↓
    Feature JSON (compact format)
         ↓
[TypeScript: load.ts]
    ├─→ Load JSON file
    ├─→ Parse feature points/lines
    └─→ Return TopoFeature object
         ↓
[TypeScript: compute.ts]
    ├─→ Generate LED points (existing)
    ├─→ Load constraint points from TopoFeature
    ├─→ Combine LED + constraint points
    ├─→ Compute Voronoi (d3-delaunay)
    ├─→ Filter out constraint cells
    └─→ Return LED cells only
         ↓
[TypeScript: preview.ts]
    ├─→ Render Voronoi cells (existing)
    ├─→ Render LED points (existing)
    └─→ Render topo features overlay (NEW)
```

### Component Interactions

#### Python Extraction Pipeline
```
extract_features.py (CLI entry point)
    ↓
    Selects extraction method from extract/ directory
    ↓
    base.ExtractionMethod (abstract base)
        ├─→ contour.ContourExtraction
        └─→ gradient.GradientExtraction (future)
    ↓
    Each method implements:
        - extract(elevation_data, geotransform, params) → features
        - Returns points grouped by type, lines, metadata
    ↓
    transform.py applies coordinate transformation
    ↓
    Exports compact JSON format
```

#### TypeScript Integration
```
Config (with TopoConfig)
    ↓
web/index.ts orchestrates:
    1. Generate LED points (existing)
    2. Load topo features (if enabled) → TopoFeature
    3. Extract constraint points from TopoFeature
    4. Compute Voronoi with constraint points
    5. Clip cells (existing)
    6. Render (with topo overlay if enabled)
```

### Key Abstractions

#### Python Side
- **ExtractionMethod** (base class): Abstract interface for extraction methods
  - `extract(elevation_data, geotransform, params)` → feature dict
  - Each method in its own file, registered in `__init__.py`
- **CoordinateTransform**: Transforms world coordinates to `[-1, 1]` space
  - Preserves aspect ratio
  - Stores transform params in JSON

#### TypeScript Side
- **TopoFeature**: Loaded feature data structure
  - Points grouped by type: `{contour: [[x,y,w]], ridge: [...], ...}`
  - Lines: `[[[x,y], ...], ...]`
  - Transform metadata
- **Constraint Points**: Simple `Point2D[]` extracted from TopoFeature
  - Flattened from grouped points
  - Passed to Voronoi computation

### Configuration

```typescript
interface TopoConfig {
  enabled: boolean;
  featureFile?: string;  // Path/URL to features JSON
  extractionMethod?: string;  // Which method was used
}

interface VisualizationConfig {
  // ... existing fields ...
  featurePointColor: string;  // NEW
  featureLineColor: string;    // NEW
  showFeatures: boolean;       // NEW
}
```

### Feature JSON Format

```json
{
  "version": "1.0",
  "method": "contour",
  "transform": {
    "bounds": [xmin, ymin, xmax, ymax],
    "center": [x, y],
    "scale": number
  },
  "points": {
    "contour": [[x, y, weight], [x, y, weight], ...],
    "ridge": [[x, y, weight], ...],
    "valley": [[x, y, weight], ...]
  },
  "lines": [
    [[x, y], [x, y], ...]
  ],
  "metadata": {
    "contourInterval": number,
    "samplingDistance": number,
    "totalPoints": number
  }
}
```

## Main Components

### 1. Python Extraction System
- **Pluggable architecture**: Each extraction method in separate file
- **Base class**: Defines interface for extraction methods
- **CLI tool**: `extract_features.py` - selects method, runs extraction, exports JSON
- **Coordinate transform**: Transforms world coords to `[-1, 1]` space

### 2. TypeScript Core
- **Feature loading**: Load and parse feature JSON files
- **Type definitions**: TypeScript types for feature data
- **Voronoi extension**: Accept constraint points, filter constraint cells

### 3. Web UI
- **File selector**: Choose feature JSON file to load
- **Method display**: Show which extraction method was used
- **Visualization overlay**: Render constraint points and feature lines
- **Toggle**: Enable/disable topo features

## Implementation Notes

- **Pluggability**: Both Python and TypeScript sides use pluggable method architecture
- **Coordinate space**: All features transformed to `[-1, 1]` before use
- **Performance**: Constraint points filtered out after Voronoi computation
- **Extensibility**: Easy to add new extraction methods in future

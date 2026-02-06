# Voronoi LED Cellularization

Generate Voronoi cellularization patterns for circular LED array displays. This tool creates non-overlapping cells around each LED, which can be extruded and intersected with 3D models to create independent lighting zones.

## Features

- **Web UI**: Interactive parameter tweaking with live 2D preview
- **Voronoi Computation**: Uses d3-delaunay for fast, accurate Voronoi diagrams
- **Cell Clipping**: Clips cells to circular boundary with configurable extension
- **Export**: JSON export for web UI, OpenSCAD code generation for 3D modeling
- **CLI Tool**: Generate OpenSCAD files from JSON configuration

## Quick Start

### Development

```bash
# Install dependencies
pnpm install

# Start dev server (with auto-reload)
pnpm dev

# Run tests
pnpm test

# Build for production
pnpm build
```

### Using the Web UI

1. Start the dev server: `pnpm dev`
2. Open your browser to the URL shown (usually `http://localhost:5173`)
3. Adjust parameters in the left panel:
   - Ring configuration (center, diameter, LED counts per ring, etc.)
   - Voronoi extension amount
   - Visualization colors
4. See live preview update on the right
5. Click "Export JSON" to download your configuration

### Using the CLI

```bash
# Generate OpenSCAD files from exported JSON
pnpm cli <params.json> [output-dir] [scale-factor]

# Example:
pnpm cli voronoi-config.json generated 100
```

This generates:
- `cells.json` - Cell data in JSON format (imported by OpenSCAD)
- `cells.scad` - OpenSCAD code with helper functions and modules

## Project Structure

```
src/
├── core/           # Core math/logic (no UI dependencies)
│   ├── types/      # Type definitions
│   ├── led/        # LED point generation
│   ├── voronoi/    # Voronoi computation & clipping
│   ├── geometry/   # Geometry utilities
│   └── export/     # JSON & OpenSCAD export
├── web/            # Web UI
│   ├── ui/         # Controls & preview renderer
│   ├── state/      # Parameter state management
│   └── export/     # Download functionality
└── cli/            # CLI tool
```

## Coordinate System

The system uses `[-1, 1]` coordinate space with center at `(0, 0)`, matching circular geometry naturally. For OpenSCAD export, coordinates are converted to millimeters using a configurable scale factor (default: 100mm per unit, giving 200mm diameter for full circle).

## Testing

All core functionality is thoroughly tested:

```bash
pnpm test
```

Tests cover:
- Geometry utilities (point, circle, polygon operations)
- LED point generation
- Voronoi computation
- Cell clipping
- Export formats

## License

MIT

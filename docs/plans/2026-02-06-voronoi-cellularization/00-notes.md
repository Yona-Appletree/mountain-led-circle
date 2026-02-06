# Voronoi Cellularization Plan - Notes

## Scope of Work

Build a TypeScript-based system to generate Voronoi cellularization for a circular LED array display:

1. **Core Math/Logic Library** (separated from UI)
   - Generate LED center points from ring configuration
   - Compute Voronoi diagram from LED points
   - Clip Voronoi cells to circular boundary
   - Export cell polygons with metadata

2. **Web UI** (simple, no framework)
   - Parameter tweaking interface
   - 2D preview visualization (Canvas/SVG)
   - Export parameters as JSON
   - Vite for dev server with auto-reload

3. **CLI Tool**
   - Read parameters JSON
   - Generate OpenSCAD file with cell data
   - Data format optimized for OpenSCAD import

4. **Testing**
   - Vitest for all tests
   - Comprehensive tests for all math/logic
   - Granular test files matching source structure

5. **File Organization**
   - Very granular: one concept per file
   - Main function/type at top of each file
   - Tests co-located or in parallel structure

## Current State of Codebase

- **LED Layout Reference**: Rust code at `/Users/yona/dev/photomancer/lp2025/lp-core/lp-engine/src/nodes/fixture/mapping/points.rs`
  - Generates LED points from ring configuration
  - Ring array with configurable: center, diameter, ring counts, offset angle, order
  - Example config: 9 rings with counts [1, 8, 12, 16, 24, 32, 40, 48, 60] = 241 LEDs total

- **OpenSCAD Model**: `mt-led.scad` - currently just imports STL and intersects with cylinder
- **Mountain Model**: `generated/mt_hood_model.stl` - 3D terrain model

- **No TypeScript code yet** - starting from scratch

## Questions to Answer

1. **Voronoi Library Choice**: Which TypeScript library should we use?
   - ✅ **ANSWERED**: Use `d3-delaunay` - modern, fast, well-maintained, includes Voronoi support

2. **Coordinate System**: What coordinate system should we use?
   - ✅ **ANSWERED**: Use [-1, 1] coordinate system with center at (0, 0)
   - Matches circular geometry naturally
   - Matches topo data approach
   - Convert to mm for OpenSCAD export (scale factor configurable)

3. **Cell Clipping**: How should we handle Voronoi cell boundaries?
   - ✅ **ANSWERED**: Extend slightly beyond circle boundary for natural look
   - Extension amount: TBD (suggest 5% of radius as default, make configurable)

4. **Parameter Structure**: What parameters should be tweakable in the UI?
   - ✅ **ANSWERED**: All configuration parameters should be tweakable
   - Ring config: center, diameter, ring counts array, offset angle, order
   - Voronoi params: clipping extension amount
   - Visualization params: colors, stroke width, etc.
   - Purpose: Help preview and iterate on the design

5. **OpenSCAD Data Format**: How should we structure data for OpenSCAD?
   - ✅ **ANSWERED**: Use JSON file that OpenSCAD imports (new feature)
   - Generate JSON data file with cell polygons
   - Generate OpenSCAD code that imports the JSON using `import()`
   - Keep data separate from code for flexibility

6. **Cell Metadata**: What metadata should each cell include?
   - ✅ **ANSWERED**: Include LED index, channel, ring index, polygon points, and centroid
   - Centroid useful for positioning and debugging
   - Area and bounding box can be computed in OpenSCAD if needed

7. **Project Structure**: Where should code live?
   - ✅ **ANSWERED**: Code in `src/` directory, `package.json` at root
   - Structure: `src/core/`, `src/web/`, `src/cli/`
   - Single package with different entry points
   - Tests co-located or in parallel structure
   - Package manager: pnpm

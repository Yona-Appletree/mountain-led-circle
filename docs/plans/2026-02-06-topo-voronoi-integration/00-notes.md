# Topo-Voronoi Integration Plan - Notes

## Scope of Work

Integrate topographic data into the Voronoi cellularization system to perturb the pattern so that cells better follow mountain contours. This initial phase focuses on:

1. **Feature extraction**: Extract high-contrast points from topographic DEM data (GeoTIFF)
2. **Coordinate transformation**: Transform topo features to match the Voronoi coordinate space `[-1, 1]`
3. **Voronoi integration**: Add extracted feature points as constraint points in the Voronoi computation
4. **Visualization**: Display topo features as overlay in the web UI preview

**Explicitly NOT in scope** (for now):
- Manual adjustment of constraint points
- Post-Voronoi edge snapping/processing
- User interaction with topo features
- Weighted Voronoi (using simple point addition)

## Current State of Codebase

### Existing Voronoi System
- **Core computation**: `src/core/voronoi/compute.ts` uses `d3-delaunay` to compute Voronoi diagrams from LED points
- **Coordinate system**: `[-1, 1]` space with center at `(0, 0)`
- **LED point generation**: `src/core/led/generate-points.ts` generates points from ring configuration
- **Cell clipping**: `src/core/voronoi/clip.ts` clips cells to circular boundary
- **Config system**: `src/core/types/config.ts` defines `Config` interface with `RingConfig`, `VoronoiConfig`, `VisualizationConfig`
- **Web UI**: `src/web/index.ts` orchestrates LED generation → Voronoi → clipping → rendering

### Existing Topo Infrastructure
- **GeoTIFF data**: `data/mt_hood_dem.tif` - DEM elevation data
- **Python tools**: 
  - `src/process_topo.py` - Reads GeoTIFF, generates STL models
  - `src/fetch_topo.py` - Fetches DEM data from OpenTopography API
- **Data format**: GeoTIFF with elevation values, geotransform for coordinate mapping

### Key Technical Details
- Voronoi computation accepts `LEDPoint[]` and returns `VoronoiCell[]`
- LED points are in `[-1, 1]` coordinate space
- GeoTIFF uses geographic coordinates (lat/lon) with geotransform
- Need to map geographic bounds to `[-1, 1]` space

## Questions to Answer

### Q1: Feature Extraction Method ✅ ANSWERED
**Question**: What algorithm should we use to extract high-contrast points from the DEM?

**Context**: 
- We need to identify ridges, valleys, and contour lines
- Options: gradient magnitude + threshold, contour extraction, ridge/valley detection
- Python already has numpy/rasterio available for processing
- User wants to compare different methods, so architecture must be pluggable

**Answer**: 
- **Primary method**: Contour extraction (extract elevation contours at regular intervals, sample points along them)
- **Architecture**: Pluggable system - each extraction method in its own file within a directory
- **UI**: Dropdown to select different methods (for future comparison)
- **Start with**: Contour extraction method
- **File structure**: `src/core/topo/extract/` directory with individual method files (e.g., `contour.ts`, `gradient.ts`, etc.)

### Q2: Feature Extraction Location ✅ ANSWERED
**Question**: Should feature extraction be done in Python (CLI tool) or TypeScript (in-browser)?

**Context**:
- Python has numpy/rasterio/scipy for image processing
- TypeScript would need libraries for GeoTIFF reading and convolution
- GeoTIFF files can be large (may not want to load in browser)
- CLI tool could pre-process and export JSON
- User wants pluggable architecture on both Python and TypeScript sides

**Answer**: 
- **Python CLI tool** with pluggable extraction methods (same architecture as TypeScript side)
- Python can generate multiple extraction approaches and export separate JSON files
- UI can load different feature files (from different methods) and switch between them via dropdown
- File structure: `src/topo/extract/` directory with individual method files (e.g., `contour.py`, `gradient.py`, etc.)
- Each method exports its own JSON file, UI selects which one to load

### Q3: Coordinate Transformation Strategy ✅ ANSWERED
**Question**: How should we map GeoTIFF geographic coordinates to `[-1, 1]` Voronoi space?

**Context**:
- GeoTIFF has geotransform: `(x, y) = (lon, lat)` with pixel-to-world mapping
- Voronoi uses `[-1, 1]` centered at `(0, 0)`
- LED circle has configurable center and diameter
- Need to handle aspect ratio differences

**Answer**: 
- Extract bounding box from geotransform (world coordinates)
- Compute center: `(xmin + xmax) / 2, (ymin + ymax) / 2`
- Compute scale: `min(2.0 / width, 2.0 / height)` to fit within `[-1, 1]` while preserving aspect ratio
- Transform all feature points: `transformed = (world - center) * scale`
- Store transformation parameters in feature JSON for reuse

### Q4: Constraint Point Density ✅ ANSWERED
**Question**: How many constraint points should we extract? Should density be configurable?

**Context**:
- Too many points = slow Voronoi computation, cluttered pattern
- Too few points = minimal effect on pattern
- Different terrain features may need different densities
- Contour extraction produces continuous lines that we'll sample points from

**Answer**: 
- Configurable sampling distance along contours (e.g., sample every N pixels/meters)
- Configurable contour interval (e.g., extract contours every 20m elevation)
- Default to moderate density (~100-500 points total for typical mountain DEM)
- Make both parameters adjustable via CLI arguments and config

### Q5: Voronoi Integration Method ✅ ANSWERED
**Question**: How should constraint points be integrated into Voronoi computation?

**Context**:
- Current `computeVoronoi` takes `LEDPoint[]` only
- d3-delaunay doesn't support weighted Voronoi natively
- Options: add constraint points as regular sites, duplicate points for weighting, use different library

**Answer**: 
- Extend `computeVoronoi` to accept optional `constraintPoints: Point2D[]`
- Add constraint points as regular Voronoi sites alongside LED points
- Mark constraint cells in result (e.g., `siteIndex: -1` or separate flag)
- Filter out constraint cells from final output (we only want LED cells)
- Keep it simple for now - can add weighting/enhancements later if needed

### Q6: Feature Data Format ✅ ANSWERED
**Question**: What format should the extracted features be stored in?

**Context**:
- Need to store point coordinates, optionally strength/type
- Should be easy to load in TypeScript
- May want to store transformation parameters
- User wants compact format (points can be very large)

**Answer**: Compact JSON format with triples and grouping by type:
```json
{
  "version": "1.0",
  "method": "contour",  // Which extraction method was used
  "transform": {
    "bounds": [xmin, ymin, xmax, ymax],  // Original DEM bounds
    "center": [x, y],  // Center point
    "scale": number  // Scale factor
  },
  "points": {
    "contour": [[x, y, weight], [x, y, weight], ...],  // Grouped by type
    "ridge": [[x, y, weight], ...],
    "valley": [[x, y, weight], ...]
  },
  "lines": [
    [[x, y], [x, y], ...]  // Optional: continuous feature lines for visualization
  ],
  "metadata": {
    "contourInterval": number,
    "samplingDistance": number,
    "totalPoints": number
  }
}
```
- Points stored as triples `[x, y, weight]` instead of objects
- Grouped by type to avoid repetition
- More compact for large point sets

### Q7: Visualization Strategy ✅ ANSWERED
**Question**: How should topo features be displayed in the web UI preview?

**Context**:
- Current preview shows Voronoi cells, LED points, circle boundary
- Need to overlay topo features without cluttering
- Should be toggleable

**Answer**: 
- Add optional overlay layer showing:
  - Constraint points (small dots, different color than LED points)
  - Feature lines (semi-transparent lines for contours)
- Make it toggleable via config (`showFeatures: boolean`)
- Use semi-transparent colors to avoid cluttering
- Add to `VisualizationConfig`:
  ```typescript
  featurePointColor: string;
  featureLineColor: string;
  showFeatures: boolean;
  ```

### Q8: Configuration Integration ✅ ANSWERED
**Question**: How should topo configuration be integrated into the existing Config system?

**Context**:
- Current `Config` has `ring`, `voronoi`, `visualization` sections
- Need to add topo settings: enabled flag, feature file path, extraction method selection

**Answer**: 
- Add `topo: TopoConfig` section to `Config` interface:
```typescript
interface TopoConfig {
  enabled: boolean;
  featureFile?: string;  // Path/URL to features JSON (or filename if in standard location)
  extractionMethod?: string;  // Which method was used (for UI display)
}
```
- Keep `showFeatures` in `VisualizationConfig` since it's a visual toggle
- Add visualization colors to `VisualizationConfig`:
```typescript
featurePointColor: string;
featureLineColor: string;
showFeatures: boolean;
```

# Phase 2: Implement Python Coordinate Transformation

## Scope of Phase

Implement coordinate transformation utilities to map GeoTIFF world coordinates to the Voronoi `[-1, 1]` coordinate space, preserving aspect ratio.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Create Transform Module (`python/topo/transform.py`)

Implement coordinate transformation functions:

```python
"""
Coordinate transformation utilities for mapping GeoTIFF coordinates to [-1, 1] space.
"""

from typing import Tuple, List
import numpy as np
from rasterio.transform import Affine


def compute_transform_params(
    geotransform: Affine,
    width: int,
    height: int
) -> dict:
    """
    Compute transformation parameters to map world coordinates to [-1, 1] space.
    
    Args:
        geotransform: Rasterio Affine transform from pixel to world coordinates
        width: Image width in pixels
        height: Image height in pixels
    
    Returns:
        Dictionary with:
            - bounds: [xmin, ymin, xmax, ymax] in world coordinates
            - center: [x, y] center point in world coordinates
            - scale: Scale factor to fit within [-1, 1] preserving aspect ratio
    """
    # Get world coordinates of corners
    xmin, ymax = geotransform * (0, 0)  # Top-left
    xmax, ymin = geotransform * (width, height)  # Bottom-right
    
    # Compute center
    center_x = (xmin + xmax) / 2.0
    center_y = (ymin + ymax) / 2.0
    
    # Compute scale to fit within [-1, 1] preserving aspect ratio
    width_world = abs(xmax - xmin)
    height_world = abs(ymax - ymin)
    scale_x = 2.0 / width_world if width_world > 0 else 1.0
    scale_y = 2.0 / height_world if height_world > 0 else 1.0
    scale = min(scale_x, scale_y)  # Use smaller scale to fit both dimensions
    
    return {
        "bounds": [xmin, ymin, xmax, ymax],
        "center": [center_x, center_y],
        "scale": scale
    }


def transform_point(
    x: float,
    y: float,
    center: Tuple[float, float],
    scale: float
) -> Tuple[float, float]:
    """
    Transform a single point from world coordinates to [-1, 1] space.
    
    Args:
        x: World X coordinate
        y: World Y coordinate
        center: Center point [cx, cy] in world coordinates
        scale: Scale factor
    
    Returns:
        Transformed point (x, y) in [-1, 1] space
    """
    cx, cy = center
    tx = (x - cx) * scale
    ty = (y - cy) * scale
    return (tx, ty)


def transform_points(
    points: List[Tuple[float, float]],
    center: Tuple[float, float],
    scale: float
) -> List[Tuple[float, float]]:
    """
    Transform multiple points from world coordinates to [-1, 1] space.
    
    Args:
        points: List of (x, y) tuples in world coordinates
        center: Center point [cx, cy] in world coordinates
        scale: Scale factor
    
    Returns:
        List of transformed (x, y) tuples in [-1, 1] space
    """
    return [transform_point(x, y, center, scale) for x, y in points]


def transform_lines(
    lines: List[List[Tuple[float, float]]],
    center: Tuple[float, float],
    scale: float
) -> List[List[Tuple[float, float]]]:
    """
    Transform multiple lines (each a list of points) from world coordinates to [-1, 1] space.
    
    Args:
        lines: List of lines, each line is a list of (x, y) tuples
        center: Center point [cx, cy] in world coordinates
        scale: Scale factor
    
    Returns:
        List of transformed lines
    """
    return [transform_points(line, center, scale) for line in lines]
```

### 2. Add Tests

Create `python/topo/test_transform.py` (or add to test suite if one exists):

Test cases:
- `compute_transform_params` with square and rectangular bounds
- `transform_point` with various inputs
- `transform_points` with multiple points
- `transform_lines` with multiple lines
- Verify transformed points are within `[-1, 1]` bounds
- Verify aspect ratio is preserved

## Tests to Write

Create test file `python/topo/test_transform.py` with tests for:
1. `compute_transform_params` - square bounds
2. `compute_transform_params` - rectangular bounds
3. `transform_point` - single point transformation
4. `transform_points` - multiple points
5. `transform_lines` - multiple lines
6. Bounds verification (transformed points within [-1, 1])
7. Aspect ratio preservation

## Validate

Run these commands to validate:

```bash
# Run Python tests (if pytest/test framework set up)
# python -m pytest python/topo/test_transform.py

# Or run manually to verify imports work
python -c "from python.topo.transform import compute_transform_params, transform_point; print('Import successful')"
```

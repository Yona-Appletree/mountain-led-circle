# Phase 3: Implement Python Contour Extraction Method

## Scope of Phase

Implement the pluggable extraction system with a base class and the contour extraction method. This extracts elevation contours from DEM data and samples points along them.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Create Base Extraction Class (`python/topo/extract/base.py`)

```python
"""
Base class for topographic feature extraction methods.
"""

from abc import ABC, abstractmethod
from typing import Dict, List, Tuple, Any
import numpy as np
from rasterio.transform import Affine


class ExtractionMethod(ABC):
    """
    Abstract base class for feature extraction methods.
    
    Each extraction method should inherit from this and implement extract().
    """
    
    @abstractmethod
    def extract(
        self,
        elevation_data: np.ndarray,
        geotransform: Affine,
        params: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Extract features from elevation data.
        
        Args:
            elevation_data: 2D numpy array of elevation values
            geotransform: Rasterio Affine transform
            params: Method-specific parameters (e.g., contour interval, sampling distance)
        
        Returns:
            Dictionary with:
                - points: Dict[str, List[Tuple[float, float, float]]] - Points grouped by type
                  Each point is (x, y, weight) in world coordinates
                - lines: List[List[Tuple[float, float]]] - Continuous feature lines
                - metadata: Dict with method-specific metadata
        """
        pass
    
    @staticmethod
    def pixel_to_world(
        row: int,
        col: int,
        geotransform: Affine
    ) -> Tuple[float, float]:
        """
        Convert pixel coordinates to world coordinates.
        
        Args:
            row: Row index (Y)
            col: Column index (X)
            geotransform: Rasterio Affine transform
        
        Returns:
            (x, y) world coordinates
        """
        return geotransform * (col, row)
```

### 2. Implement Contour Extraction (`python/topo/extract/contour.py`)

```python
"""
Contour extraction method - extracts elevation contours and samples points along them.
"""

from typing import Dict, List, Tuple, Any
import numpy as np
from rasterio.transform import Affine
from scipy.ndimage import gaussian_filter
from skimage import measure

from .base import ExtractionMethod


class ContourExtraction(ExtractionMethod):
    """
    Extract elevation contours from DEM data.
    
    Parameters:
        - contour_interval: Elevation interval between contours (in elevation units)
        - sampling_distance: Distance between sampled points along contours (in pixels)
        - smooth: Apply Gaussian smoothing before extraction (sigma in pixels, 0 to disable)
    """
    
    def extract(
        self,
        elevation_data: np.ndarray,
        geotransform: Affine,
        params: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Extract contour lines and sample points along them.
        """
        contour_interval = params.get("contour_interval", 20.0)
        sampling_distance = params.get("sampling_distance", 5.0)  # pixels
        smooth = params.get("smooth", 1.0)  # Gaussian sigma
        
        # Handle no-data values
        elevation_data = elevation_data.copy()
        if params.get("no_data") is not None:
            mask = elevation_data == params["no_data"]
            if np.any(mask):
                elevation_data[mask] = np.nan
        
        # Apply smoothing if requested
        if smooth > 0:
            elevation_data = gaussian_filter(elevation_data, sigma=smooth)
        
        # Determine contour levels
        min_elev = np.nanmin(elevation_data)
        max_elev = np.nanmax(elevation_data)
        contour_levels = np.arange(
            np.ceil(min_elev / contour_interval) * contour_interval,
            max_elev + contour_interval,
            contour_interval
        )
        
        # Extract contours using skimage.measure.find_contours
        all_points = []
        all_lines = []
        
        for level in contour_levels:
            contours = measure.find_contours(elevation_data, level)
            
            for contour in contours:
                # contour is array of (row, col) coordinates
                # Convert to world coordinates and sample points
                world_line = []
                sampled_points = []
                
                # Sample points along contour
                for i in range(len(contour)):
                    row, col = contour[i]
                    x, y = self.pixel_to_world(int(row), int(col), geotransform)
                    world_line.append((x, y))
                    
                    # Sample every N points based on sampling_distance
                    if i == 0 or i == len(contour) - 1:
                        # Always include endpoints
                        sampled_points.append((x, y, 1.0))
                    elif i % max(1, int(sampling_distance)) == 0:
                        sampled_points.append((x, y, 1.0))
                
                if len(sampled_points) > 0:
                    all_points.extend(sampled_points)
                    all_lines.append(world_line)
        
        # Group points by type (all contours for now)
        points_by_type = {
            "contour": all_points
        }
        
        metadata = {
            "contour_interval": contour_interval,
            "sampling_distance": sampling_distance,
            "smooth": smooth,
            "total_points": len(all_points),
            "total_lines": len(all_lines),
            "elevation_range": [float(min_elev), float(max_elev)],
            "contour_levels": len(contour_levels)
        }
        
        return {
            "points": points_by_type,
            "lines": all_lines,
            "metadata": metadata
        }
```

### 3. Register Methods (`python/topo/extract/__init__.py`)

```python
"""
Topographic feature extraction methods.
"""

from .base import ExtractionMethod
from .contour import ContourExtraction

# Registry of available extraction methods
EXTRACTION_METHODS = {
    "contour": ContourExtraction,
    # Future methods can be added here:
    # "gradient": GradientExtraction,
}

def get_extraction_method(name: str) -> ExtractionMethod:
    """
    Get an extraction method by name.
    
    Args:
        name: Method name (e.g., "contour")
    
    Returns:
        ExtractionMethod instance
    
    Raises:
        ValueError: If method name is not found
    """
    if name not in EXTRACTION_METHODS:
        available = ", ".join(EXTRACTION_METHODS.keys())
        raise ValueError(f"Unknown extraction method: {name}. Available: {available}")
    
    method_class = EXTRACTION_METHODS[name]
    return method_class()
```

### 4. Dependencies

Ensure these Python packages are available (add to `requirements.txt` if needed):
- `numpy`
- `rasterio`
- `scipy`
- `scikit-image` (for `skimage.measure.find_contours`)

## Tests to Write

Create `python/topo/extract/test_contour.py`:
1. Test contour extraction on simple synthetic elevation data
2. Test with different contour intervals
3. Test sampling distance parameter
4. Test smoothing parameter
5. Test handling of no-data values
6. Verify output format matches expected structure

## Validate

Run these commands to validate:

```bash
# Check imports work
python -c "from python.topo.extract import get_extraction_method; print('Import successful')"

# Test method registration
python -c "from python.topo.extract import get_extraction_method; m = get_extraction_method('contour'); print('Contour method loaded')"

# Run tests if available
# python -m pytest python/topo/extract/test_contour.py
```

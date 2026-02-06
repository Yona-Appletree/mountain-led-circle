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

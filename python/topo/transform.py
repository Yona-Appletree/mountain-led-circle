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
    
    The transformation fits the [-1, 1] square inside the rectangular topo bounds,
    ensuring the entire display area is covered. Some parts of the rectangle may
    extend beyond [-1, 1] in one dimension.
    
    Args:
        geotransform: Rasterio Affine transform from pixel to world coordinates
        width: Image width in pixels
        height: Image height in pixels
    
    Returns:
        Dictionary with:
            - bounds: [xmin, ymin, xmax, ymax] in world coordinates
            - center: [x, y] center point in world coordinates
            - scale: Scale factor to fit [-1, 1] square inside rectangle bounds
    """
    # Get world coordinates of corners
    xmin, ymax = geotransform * (0, 0)  # Top-left
    xmax, ymin = geotransform * (width, height)  # Bottom-right
    
    # Compute center
    center_x = (xmin + xmax) / 2.0
    center_y = (ymin + ymax) / 2.0
    
    # Compute scale to fit [-1, 1] square inside the rectangular bounds
    # This ensures the entire display area is covered
    width_world = abs(xmax - xmin)
    height_world = abs(ymax - ymin)
    scale_x = 2.0 / width_world if width_world > 0 else 1.0
    scale_y = 2.0 / height_world if height_world > 0 else 1.0
    scale = max(scale_x, scale_y)  # Use larger scale so [-1, 1] square fits inside rectangle
    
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

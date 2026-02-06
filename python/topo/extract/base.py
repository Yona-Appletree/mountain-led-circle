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

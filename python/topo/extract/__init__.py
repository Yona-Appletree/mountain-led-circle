"""
Topographic feature extraction methods.
"""

from .base import ExtractionMethod
from .contour import ContourExtraction
from .ridge_valley import RidgeValleyExtraction
from .density import DensityExtraction

# Registry of available extraction methods
EXTRACTION_METHODS = {
    "contour": ContourExtraction,
    "ridge_valley": RidgeValleyExtraction,
    "density": DensityExtraction,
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

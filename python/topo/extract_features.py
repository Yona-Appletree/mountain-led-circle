#!/usr/bin/env python3
"""
Extract topographic features from GeoTIFF DEM and export as JSON.

Usage:
    python extract_features.py <input.tif> [options]
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
import sys
from pathlib import Path

# Add project root to path for imports
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))

from python.topo.extract import get_extraction_method
from python.topo.transform import compute_transform_params, transform_points, transform_lines


def load_geotiff(filename: str):
    """
    Load elevation data from GeoTIFF file.
    
    Returns:
        (elevation_data, geotransform, no_data, width, height)
    """
    try:
        with rasterio.open(filename) as src:
            elevation_data = src.read(1)  # Read first band
            geotransform = src.transform
            no_data = src.nodata
            width = src.width
            height = src.height
        return elevation_data, geotransform, no_data, width, height
    except Exception as e:
        print(f"Error: Could not open {filename}: {e}", file=sys.stderr)
        sys.exit(1)


def export_features(
    features: dict,
    transform_params: dict,
    method_name: str,
    output_file: str
):
    """
    Export features to compact JSON format.
    
    Args:
        features: Features dict from extraction method (points, lines, metadata)
        transform_params: Transform parameters (bounds, center, scale)
        method_name: Name of extraction method used
        output_file: Output JSON file path
    """
    # Transform points to [-1, 1] space
    center = transform_params["center"]
    scale = transform_params["scale"]
    
    transformed_points = {}
    for point_type, points in features["points"].items():
        # Points are (x, y, weight) tuples in world coordinates
        transformed = transform_points(
            [(x, y) for x, y, w in points],
            center,
            scale
        )
        # Reattach weights: [(x, y, w), ...]
        transformed_points[point_type] = [
            [tx, ty, w] for (tx, ty), (x, y, w) in zip(transformed, points)
        ]
    
    # Transform lines
    transformed_lines = transform_lines(
        features["lines"],
        center,
        scale
    )
    
    # Build output structure
    output = {
        "version": "1.0",
        "method": method_name,
        "transform": transform_params,
        "points": transformed_points,
        "lines": transformed_lines,
        "metadata": features["metadata"]
    }
    
    # Write JSON file
    output_path = Path(output_file)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    
    with open(output_path, 'w') as f:
        json.dump(output, f, indent=2)
    
    print(f"✓ Exported {output_path}")
    print(f"  Method: {method_name}")
    print(f"  Total points: {sum(len(p) for p in transformed_points.values())}")
    print(f"  Total lines: {len(transformed_lines)}")


def main():
    parser = argparse.ArgumentParser(
        description="Extract topographic features from GeoTIFF DEM"
    )
    parser.add_argument(
        "input_file",
        help="Input GeoTIFF file"
    )
    parser.add_argument(
        "-o", "--output",
        default=None,
        help="Output JSON file (default: <input>_<method>.json in data/features/)"
    )
    parser.add_argument(
        "-m", "--method",
        default="contour",
        choices=["contour"],  # Add more as methods are implemented
        help="Extraction method (default: contour)"
    )
    parser.add_argument(
        "--contour-interval",
        type=float,
        default=20.0,
        help="Contour interval in elevation units (default: 20.0)"
    )
    parser.add_argument(
        "--sampling-distance",
        type=float,
        default=5.0,
        help="Sampling distance along contours in pixels (default: 5.0)"
    )
    parser.add_argument(
        "--smooth",
        type=float,
        default=1.0,
        help="Gaussian smoothing sigma in pixels (0 to disable, default: 1.0)"
    )
    
    args = parser.parse_args()
    
    # Generate output filename if not provided
    if args.output is None:
        input_path = Path(args.input_file)
        output_name = f"{input_path.stem}_{args.method}.json"
        args.output = f"data/features/{output_name}"
    
    # Load GeoTIFF
    print(f"Loading GeoTIFF: {args.input_file}")
    elevation_data, geotransform, no_data, width, height = load_geotiff(args.input_file)
    
    print(f"  Size: {width}x{height}")
    print(f"  Elevation range: {np.nanmin(elevation_data):.1f} - {np.nanmax(elevation_data):.1f} m")
    
    # Compute transform parameters
    print("Computing coordinate transformation...")
    transform_params = compute_transform_params(geotransform, width, height)
    print(f"  Bounds: {transform_params['bounds']}")
    print(f"  Center: {transform_params['center']}")
    print(f"  Scale: {transform_params['scale']:.6f}")
    
    # Get extraction method
    print(f"Extracting features using method: {args.method}")
    extractor = get_extraction_method(args.method)
    
    # Extract features
    params = {
        "contour_interval": args.contour_interval,
        "sampling_distance": args.sampling_distance,
        "smooth": args.smooth,
        "no_data": no_data
    }
    
    features = extractor.extract(elevation_data, geotransform, params)
    
    print(f"  Extracted {sum(len(p) for p in features['points'].values())} points")
    print(f"  Extracted {len(features['lines'])} lines")
    
    # Export to JSON
    print(f"Exporting to: {args.output}")
    export_features(features, transform_params, args.method, args.output)
    
    print("✓ Done")


if __name__ == "__main__":
    main()

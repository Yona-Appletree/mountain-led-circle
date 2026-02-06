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
            [(float(x), float(y)) for x, y, w in points],
            center,
            scale
        )
        # Reattach weights: [(x, y, w), ...] - ensure all values are Python native types
        transformed_points[point_type] = [
            [float(tx), float(ty), float(w)] for (tx, ty), (x, y, w) in zip(transformed, points)
        ]
    
    # Transform lines - ensure all coordinates are Python native types
    transformed_lines = []
    for line in features["lines"]:
        transformed_line = transform_points(
            [(float(x), float(y)) for x, y in line],
            center,
            scale
        )
        transformed_lines.append([[float(x), float(y)] for x, y in transformed_line])
    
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
        choices=["contour", "ridge_valley", "density"],
        help="Extraction method (default: contour)"
    )
    parser.add_argument(
        "--contour-interval",
        type=float,
        default=20.0,
        help="Contour interval in elevation units (default: 20.0, contour method only)"
    )
    parser.add_argument(
        "--sampling-distance",
        type=float,
        default=5.0,
        help="Sampling distance along lines in pixels (default: 5.0)"
    )
    parser.add_argument(
        "--smooth",
        type=float,
        default=None,
        help="Gaussian smoothing sigma in pixels (0 to disable). Default: 1.0 for contour, 2.0 for ridge_valley"
    )
    parser.add_argument(
        "--flow-threshold-percentile",
        type=float,
        default=65.0,
        help="Percentile threshold for valley flow accumulation (default: 65.0, ridge_valley method only)"
    )
    parser.add_argument(
        "--curvature-threshold",
        type=float,
        default=0.001,
        help="Minimum curvature strength to keep features (default: 0.001, ridge_valley method only)"
    )
    parser.add_argument(
        "--min-length",
        type=int,
        default=5,
        help="Minimum line length in pixels (default: 5, ridge_valley method only)"
    )
    parser.add_argument(
        "--ridge-emphasis",
        type=float,
        default=1.5,
        help="Weight multiplier for ridges vs valleys (default: 1.5, ridge_valley method only)"
    )
    parser.add_argument(
        "--curvature-weight",
        type=float,
        default=1.0,
        help="Weight for curvature component in feature strength (default: 1.0, density method only)"
    )
    parser.add_argument(
        "--gradient-weight",
        type=float,
        default=1.0,
        help="Weight for gradient magnitude component (default: 1.0, density method only)"
    )
    parser.add_argument(
        "--flow-weight",
        type=float,
        default=0.5,
        help="Weight for flow contrast component (default: 0.5, density method only)"
    )
    parser.add_argument(
        "--min-density",
        type=float,
        default=12.0,
        help="Minimum sampling density in pixels for sparse areas (default: 12.0, density method only)"
    )
    parser.add_argument(
        "--max-density",
        type=float,
        default=2.0,
        help="Maximum sampling density in pixels for dense areas (default: 2.0, density method only)"
    )
    parser.add_argument(
        "--density-power",
        type=float,
        default=1.5,
        help="Power to apply to feature strength for density mapping (default: 1.5, density method only)"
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
    
    # Extract features with method-specific parameters
    params = {
        "sampling_distance": args.sampling_distance,
        "no_data": no_data
    }
    
    # Set smooth default based on method
    if args.smooth is None:
        if args.method == "density":
            params["smooth"] = 2.0
        elif args.method == "ridge_valley":
            params["smooth"] = 2.0
        else:
            params["smooth"] = 1.0
    else:
        params["smooth"] = args.smooth
    
    # Method-specific parameters
    if args.method == "contour":
        params["contour_interval"] = args.contour_interval
    elif args.method == "ridge_valley":
        params["flow_threshold_percentile"] = args.flow_threshold_percentile
        params["curvature_threshold"] = args.curvature_threshold
        params["min_length"] = args.min_length
        params["ridge_emphasis"] = args.ridge_emphasis
    elif args.method == "density":
        params["curvature_weight"] = args.curvature_weight
        params["gradient_weight"] = args.gradient_weight
        params["flow_weight"] = args.flow_weight
        params["min_density"] = args.min_density
        params["max_density"] = args.max_density
        params["density_power"] = args.density_power
    
    features = extractor.extract(elevation_data, geotransform, params)
    
    total_points = sum(len(p) for p in features['points'].values())
    print(f"  Extracted {total_points} points")
    if args.method == "ridge_valley":
        ridge_points = len(features['points'].get('ridge', []))
        valley_points = len(features['points'].get('valley', []))
        print(f"    Ridges: {ridge_points} points")
        print(f"    Valleys: {valley_points} points")
    print(f"  Extracted {len(features['lines'])} lines")
    if args.method == "ridge_valley":
        ridge_lines = features['metadata'].get('total_ridge_lines', 0)
        valley_lines = features['metadata'].get('total_valley_lines', 0)
        print(f"    Ridges: {ridge_lines} lines")
        print(f"    Valleys: {valley_lines} lines")
    
    # Export to JSON
    print(f"Exporting to: {args.output}")
    export_features(features, transform_params, args.method, args.output)
    
    print("✓ Done")


if __name__ == "__main__":
    main()

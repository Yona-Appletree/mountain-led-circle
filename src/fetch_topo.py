#!/usr/bin/env python3
"""
Fetch topographic data from OpenTopography API for Mount Hood
and generate OpenSCAD 3D model code.

Available resolutions:
  Global datasets (via /globaldem):
    - SRTMGL1: 30m (default)
    - SRTMGL3: 90m
    - AW3D30: 30m
    - COP30: 30m
  
  USGS datasets (via /usgsdem) - US locations only:
    - USGS30m: 30m (~1 arc-second)
    - USGS10m: 10m (~1/3 arc-second) - 3x higher resolution!
    - USGS1m: 1m - 30x higher resolution! (academic users only)
"""

import os
import sys
import requests
import numpy as np
import argparse

# Mount Hood summit coordinates
MT_HOOD_LAT = 45.3736
MT_HOOD_LON = -121.6959

# 1km radius in degrees (approximately)
# 1 degree latitude ≈ 111 km
# 1 degree longitude ≈ 111 km * cos(latitude)
KM_TO_DEG_LAT = 1.0 / 111.0
KM_TO_DEG_LON = 1.0 / (111.0 * np.cos(np.radians(MT_HOOD_LAT)))

RADIUS_KM = 1.0

# Calculate bounding box
south = MT_HOOD_LAT - (RADIUS_KM * KM_TO_DEG_LAT)
north = MT_HOOD_LAT + (RADIUS_KM * KM_TO_DEG_LAT)
west = MT_HOOD_LON - (RADIUS_KM * KM_TO_DEG_LON)
east = MT_HOOD_LON + (RADIUS_KM * KM_TO_DEG_LON)

# Get API key from environment
api_key = os.environ.get('OPEN_TOPO_API_KEY')
if not api_key:
    print("Error: OPEN_TOPO_API_KEY environment variable not set")
    sys.exit(1)

def fetch_global_dem(demtype, south, north, west, east, api_key, output_file):
    """Fetch global DEM data."""
    base_url = "https://portal.opentopography.org/API/globaldem"
    
    resolutions = {
        'SRTMGL1': '30m',
        'SRTMGL3': '90m',
        'AW3D30': '30m',
        'COP30': '30m',
        'NASADEM': '30m',
    }
    
    resolution = resolutions.get(demtype, 'unknown')
    
    params = {
        'demtype': demtype,
        'south': south,
        'north': north,
        'west': west,
        'east': east,
        'outputFormat': 'GTiff',
        'API_Key': api_key
    }
    
    print(f"Fetching global DEM: {demtype} ({resolution} resolution)")
    return fetch_dem(base_url, params, output_file)

def fetch_usgs_dem(dataset_name, south, north, west, east, api_key, output_file):
    """Fetch USGS DEM data (US locations only, higher resolution available)."""
    base_url = "https://portal.opentopography.org/API/usgsdem"
    
    resolutions = {
        'USGS30m': '30m (~1 arc-second)',
        'USGS10m': '10m (~1/3 arc-second)',
        'USGS1m': '1m (academic users only)',
    }
    
    resolution = resolutions.get(dataset_name, 'unknown')
    
    params = {
        'datasetName': dataset_name,
        'south': south,
        'north': north,
        'west': west,
        'east': east,
        'outputFormat': 'GTiff',
        'API_Key': api_key
    }
    
    print(f"Fetching USGS DEM: {dataset_name} ({resolution} resolution)")
    if dataset_name == 'USGS1m':
        print("  Note: USGS1m requires academic API key access")
    return fetch_dem(base_url, params, output_file)

def fetch_dem(base_url, params, output_file):
    """Make API request and save the GeoTIFF file."""
    # Create output directory if it doesn't exist
    output_dir = os.path.dirname(output_file)
    if output_dir and not os.path.exists(output_dir):
        os.makedirs(output_dir, exist_ok=True)
    
    response = requests.get(base_url, params=params, stream=True)
    
    if response.status_code == 200:
        with open(output_file, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        file_size_kb = os.path.getsize(output_file) / 1024
        print(f"✓ Downloaded DEM data to {output_file}")
        print(f"  File size: {file_size_kb:.1f} KB")
        return True
    else:
        print(f"✗ Error: API request failed with status {response.status_code}")
        print(f"  Response: {response.text}")
        return False

if __name__ == '__main__':
    parser = argparse.ArgumentParser(
        description='Fetch DEM data from OpenTopography API for Mount Hood',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Available datasets:
  Global (30m max):
    SRTMGL1  - 30m resolution (default)
    SRTMGL3  - 90m resolution
    AW3D30   - 30m resolution
    COP30    - 30m resolution
  
  USGS (US locations only, higher resolution):
    USGS30m  - 30m resolution (~1 arc-second)
    USGS10m  - 10m resolution (~1/3 arc-second) - RECOMMENDED for US
    USGS1m   - 1m resolution (academic users only)

Examples:
  python3 fetch_topo.py                    # Use SRTMGL1 (30m)
  python3 fetch_topo.py --dataset USGS10m  # Use USGS 10m (3x better!)
  python3 fetch_topo.py --dataset USGS1m   # Use USGS 1m (30x better, if academic)
        """
    )
    
    parser.add_argument('--dataset', '-d', default='SRTMGL1',
                        choices=['SRTMGL1', 'SRTMGL3', 'AW3D30', 'COP30', 'NASADEM',
                                'USGS30m', 'USGS10m', 'USGS1m'],
                        help='Dataset to fetch (default: SRTMGL1)')
    parser.add_argument('-o', '--output', default='data/mt_hood_dem.tif',
                        help='Output GeoTIFF file (default: data/mt_hood_dem.tif)')
    parser.add_argument('--radius', type=float, default=1.0,
                        help='Radius in km around Mount Hood (default: 1.0)')
    
    args = parser.parse_args()
    
    # Recalculate bounding box if radius changed
    if args.radius != RADIUS_KM:
        south = MT_HOOD_LAT - (args.radius * KM_TO_DEG_LAT)
        north = MT_HOOD_LAT + (args.radius * KM_TO_DEG_LAT)
        west = MT_HOOD_LON - (args.radius * KM_TO_DEG_LON)
        east = MT_HOOD_LON + (args.radius * KM_TO_DEG_LON)
    
    print(f"Mount Hood coordinates: {MT_HOOD_LAT}, {MT_HOOD_LON}")
    print(f"Bounding box ({args.radius}km radius):")
    print(f"  South: {south:.6f}")
    print(f"  North: {north:.6f}")
    print(f"  West: {west:.6f}")
    print(f"  East: {east:.6f}")
    print()
    
    # Determine which endpoint to use
    if args.dataset.startswith('USGS'):
        success = fetch_usgs_dem(args.dataset, south, north, west, east, api_key, args.output)
    else:
        success = fetch_global_dem(args.dataset, south, north, west, east, api_key, args.output)
    
    if success:
        print(f"\n✓ Done! Next step: process the GeoTIFF with:")
        print(f"  python3 src/process_topo.py {args.output} -o generated/mt_hood_model.stl")
    else:
        sys.exit(1)

#!/usr/bin/env python3
"""
Fetch topographic data from OpenTopography API for various locations.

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

# Location database: name -> (latitude, longitude)
LOCATIONS = {
    'mt_hood': (45.3736, -121.6959),
    # Add more locations here as needed
    # 'example': (lat, lon),
}

def get_resolution_label(dataset_name):
    """Get resolution label for a dataset."""
    resolutions = {
        'SRTMGL1': '30m',
        'SRTMGL3': '90m',
        'AW3D30': '30m',
        'COP30': '30m',
        'NASADEM': '30m',
        'USGS30m': '30m',
        'USGS10m': '10m',
        'USGS1m': '1m',
    }
    return resolutions.get(dataset_name, 'unknown')

def generate_filename(location_name, dataset_name, radius_km):
    """Generate filename with location, resolution, and radius."""
    resolution = get_resolution_label(dataset_name)
    # Remove 'm' from resolution for filename (e.g., '30m' -> '30')
    resolution_num = resolution.replace('m', '')
    filename = f"{location_name}_{resolution_num}m_r{radius_km:.1f}km.tif"
    return os.path.join('data', filename)

def fetch_global_dem(demtype, south, north, west, east, api_key, output_file):
    """Fetch global DEM data."""
    base_url = "https://portal.opentopography.org/API/globaldem"
    
    resolution = get_resolution_label(demtype)
    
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
    
    resolution = get_resolution_label(dataset_name)
    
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
    elif response.status_code == 204:
        print(f"✗ Error: No data available (status 204)")
        print(f"  This could mean:")
        print(f"    - The requested resolution/data is not available for this location")
        print(f"    - The bounding box area has no coverage")
        print(f"    - For USGS1m: Your API key may not have academic access, or data doesn't exist")
        print(f"  Try:")
        print(f"    - A different resolution (e.g., USGS10m)")
        print(f"    - A larger radius")
        print(f"    - Verifying your API key has academic access at https://portal.opentopography.org/myOpenTopo")
        return False
    elif response.status_code == 401:
        print(f"✗ Error: Unauthorized (status 401)")
        print(f"  Your API key may be invalid or not have access to this dataset")
        print(f"  Verify your API key at https://portal.opentopography.org/myOpenTopo")
        return False
    else:
        print(f"✗ Error: API request failed with status {response.status_code}")
        print(f"  Response headers: {dict(response.headers)}")
        if response.text:
            print(f"  Response body: {response.text[:500]}")
        return False

if __name__ == '__main__':
    parser = argparse.ArgumentParser(
        description='Fetch DEM data from OpenTopography API',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=f"""
Available locations:
  {', '.join(LOCATIONS.keys())}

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
  python3 python/fetch_topo.py --location mt_hood --dataset USGS1m --radius 1.0
  python3 python/fetch_topo.py --location mt_hood --dataset USGS10m --radius 2.0
        """
    )
    
    parser.add_argument('--location', '-l', default='mt_hood',
                        choices=list(LOCATIONS.keys()),
                        help=f'Location name (default: mt_hood). Available: {", ".join(LOCATIONS.keys())}')
    parser.add_argument('--dataset', '-d', default='SRTMGL1',
                        choices=['SRTMGL1', 'SRTMGL3', 'AW3D30', 'COP30', 'NASADEM',
                                'USGS30m', 'USGS10m', 'USGS1m'],
                        help='Dataset to fetch (default: SRTMGL1)')
    parser.add_argument('-o', '--output', default=None,
                        help='Output GeoTIFF file (default: auto-generated from location/resolution/radius)')
    parser.add_argument('--radius', type=float, default=1.0,
                        help='Radius in km around location (default: 1.0)')
    
    args = parser.parse_args()
    
    # Get location coordinates
    if args.location not in LOCATIONS:
        print(f"Error: Unknown location '{args.location}'")
        print(f"Available locations: {', '.join(LOCATIONS.keys())}")
        sys.exit(1)
    
    lat, lon = LOCATIONS[args.location]
    
    # Generate filename if not provided
    if args.output is None:
        args.output = generate_filename(args.location, args.dataset, args.radius)
    
    # Calculate bounding box
    # 1 degree latitude ≈ 111 km
    # 1 degree longitude ≈ 111 km * cos(latitude)
    km_to_deg_lat = 1.0 / 111.0
    km_to_deg_lon = 1.0 / (111.0 * np.cos(np.radians(lat)))
    
    south = lat - (args.radius * km_to_deg_lat)
    north = lat + (args.radius * km_to_deg_lat)
    west = lon - (args.radius * km_to_deg_lon)
    east = lon + (args.radius * km_to_deg_lon)
    
    # Get API key from environment
    api_key = os.environ.get('OPEN_TOPO_API_KEY')
    if not api_key:
        print("Error: OPEN_TOPO_API_KEY environment variable not set")
        sys.exit(1)
    
    print(f"Location: {args.location}")
    print(f"Coordinates: {lat}, {lon}")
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
        resolution = get_resolution_label(args.dataset)
        print(f"\n✓ Done! Next step: process the GeoTIFF with:")
        print(f"  python3 python/process_topo.py {args.output} --location {args.location} --resolution {resolution} --radius {args.radius}")
    else:
        sys.exit(1)

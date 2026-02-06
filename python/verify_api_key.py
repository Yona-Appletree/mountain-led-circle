#!/usr/bin/env python3
"""
Verify OpenTopography API key and check access levels.
"""

import os
import sys
import requests

def verify_api_key(api_key):
    """Verify API key by making a test request."""
    print(f"Verifying API key: {api_key[:8]}...{api_key[-4:]}")
    
    # Try a simple request with a known location that should have data
    # Use a small area with 30m data (most accessible)
    base_url = "https://portal.opentopography.org/API/globaldem"
    
    params = {
        'demtype': 'SRTMGL1',
        'south': 45.0,
        'north': 45.1,
        'west': -122.0,
        'east': -121.9,
        'outputFormat': 'GTiff',
        'API_Key': api_key
    }
    
    print("\nTesting with SRTMGL1 (30m, should work for all keys)...")
    response = requests.get(base_url, params=params, stream=True)
    
    if response.status_code == 200:
        print("✓ Basic API key works (SRTMGL1 access confirmed)")
        data_size = len(response.content)
        print(f"  Received {data_size} bytes of test data")
    elif response.status_code == 401:
        print("✗ API key is invalid or expired")
        return False
    else:
        print(f"✗ Unexpected response: {response.status_code}")
        return False
    
    # Try USGS10m (should work for most users)
    print("\nTesting with USGS10m (10m, requires US location)...")
    base_url_usgs = "https://portal.opentopography.org/API/usgsdem"
    params_usgs = {
        'datasetName': 'USGS10m',
        'south': 45.0,
        'north': 45.1,
        'west': -122.0,
        'east': -121.9,
        'outputFormat': 'GTiff',
        'API_Key': api_key
    }
    
    response_usgs = requests.get(base_url_usgs, params=params_usgs, stream=True)
    
    if response_usgs.status_code == 200:
        print("✓ USGS10m access confirmed")
        data_size = len(response_usgs.content)
        print(f"  Received {data_size} bytes of test data")
    elif response_usgs.status_code == 204:
        print("⚠ USGS10m returned no data (may not be available for test area)")
    elif response_usgs.status_code == 401:
        print("✗ USGS10m access denied (API key may not have USGS access)")
    else:
        print(f"⚠ USGS10m returned status {response_usgs.status_code}")
    
    # Try USGS1m (academic only)
    print("\nTesting with USGS1m (1m, academic users only)...")
    params_1m = params_usgs.copy()
    params_1m['datasetName'] = 'USGS1m'
    
    response_1m = requests.get(base_url_usgs, params=params_1m, stream=True)
    
    if response_1m.status_code == 200:
        print("✓ USGS1m access confirmed - You have academic API key access!")
        data_size = len(response_1m.content)
        print(f"  Received {data_size} bytes of test data")
        return True
    elif response_1m.status_code == 204:
        print("⚠ USGS1m returned no data")
        print("  This could mean:")
        print("    - Your API key has access but no 1m data exists for this test area")
        print("    - Try requesting data for a location known to have 1m coverage")
    elif response_1m.status_code == 401:
        print("✗ USGS1m access denied")
        print("  Your API key does not have academic access")
        print("  Academic users can request access at: https://portal.opentopography.org/myOpenTopo")
        return False
    else:
        print(f"⚠ USGS1m returned status {response_1m.status_code}")
        if response_1m.text:
            print(f"  Response: {response_1m.text[:200]}")
    
    return True

if __name__ == '__main__':
    api_key = os.environ.get('OPEN_TOPO_API_KEY')
    if not api_key:
        print("Error: OPEN_TOPO_API_KEY environment variable not set")
        print("Export it with: export OPEN_TOPO_API_KEY='your-key'")
        sys.exit(1)
    
    success = verify_api_key(api_key)
    sys.exit(0 if success else 1)

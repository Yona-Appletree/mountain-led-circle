#!/bin/bash
# Build Mount Hood 3D model from OpenTopography API data
# 
# Usage (run from repo root):
#   ./src/build_model.sh          - Run both steps (fetch + process)
#   ./src/build_model.sh fetch    - Only fetch DEM data from API
#   ./src/build_model.sh process  - Only process existing DEM file

set -e

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Get the repo root (parent of src/)
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Change to repo root
cd "$REPO_ROOT"

STEP=${1:-all}

if [ "$STEP" = "fetch" ] || [ "$STEP" = "all" ]; then
    # Source zshrc to get API key
    if [ -f ~/.zshrc ]; then
        source ~/.zshrc
    fi
    
    # Check for API key
    if [ -z "$OPEN_TOPO_API_KEY" ]; then
        echo "Error: OPEN_TOPO_API_KEY not found in environment"
        echo "Please ensure it's set in your ~/.zshrc or export it manually"
        exit 1
    fi
    
    echo "Step 1: Fetching DEM data from OpenTopography API..."
    echo "  Using USGS10m (10m resolution) for highest available resolution"
    echo "  (Use --dataset USGS1m for 1m if you have academic API key)"
    python3 src/fetch_topo.py --dataset USGS10m -o data/mt_hood_dem.tif
    echo ""
fi

if [ "$STEP" = "process" ] || [ "$STEP" = "all" ]; then
    if [ ! -f "data/mt_hood_dem.tif" ]; then
        echo "Error: data/mt_hood_dem.tif not found. Run './src/build_model.sh fetch' first."
        exit 1
    fi
    
    echo "Step 2: Processing DEM data and generating OpenSCAD model..."
    python3 src/process_topo.py data/mt_hood_dem.tif -o mt_hood_model.scad -s 1.0 -z 0.1
    echo ""
    echo "✓ Complete! Open mt_hood_model.scad in OpenSCAD to view the 3D model."
fi

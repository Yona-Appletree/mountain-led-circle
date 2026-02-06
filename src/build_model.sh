#!/bin/bash
# Build 3D model from OpenTopography API data
# 
# Usage (run from repo root):
#   ./src/build_model.sh [location] [dataset] [radius]  - Run both steps (fetch + process)
#   ./src/build_model.sh fetch [location] [dataset] [radius]  - Only fetch DEM data from API
#   ./src/build_model.sh process [input_file]  - Only process existing DEM file
#
# Examples:
#   ./src/build_model.sh mt_hood USGS1m 1.0
#   ./src/build_model.sh fetch mt_hood USGS1m 1.0
#   ./src/build_model.sh process data/mt_hood_1m_r1.0km.tif

set -e
# Enable error tracing
set -o pipefail

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Get the repo root (parent of src/)
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Change to repo root
cd "$REPO_ROOT"

# Check if first argument is a step command or a location name
# Valid steps: fetch, process, all
STEP=${1:-all}
if [ "$STEP" != "fetch" ] && [ "$STEP" != "process" ] && [ "$STEP" != "all" ]; then
    # First argument is not a step, treat it as location
    STEP="all"
    LOCATION=${1:-mt_hood}
    DATASET=${2:-USGS1m}
    RADIUS=${3:-1.0}
else
    # First argument is a step command
    LOCATION=${2:-mt_hood}
    DATASET=${3:-USGS1m}
    RADIUS=${4:-1.0}
fi

# Check if virtual environment is activated (optional but recommended)
if [ -z "$VIRTUAL_ENV" ]; then
    if [ -d "venv" ]; then
        echo "Note: Python virtual environment not activated."
        echo "  Consider running: source venv/bin/activate"
        echo "  Or run: ./setup_python.sh"
        echo ""
    fi
fi

# Parse arguments based on step
if [ "$STEP" = "fetch" ] || [ "$STEP" = "all" ]; then
    
    # Check for API key in environment
    if [ -z "$OPEN_TOPO_API_KEY" ]; then
        echo "Error: OPEN_TOPO_API_KEY not found in environment"
        echo "Please export it with: export OPEN_TOPO_API_KEY='your-key'"
        exit 1
    fi
    
    echo "Step 1: Fetching DEM data from OpenTopography API..."
    echo "  Location: $LOCATION"
    echo "  Dataset: $DATASET"
    echo "  Radius: ${RADIUS}km"
    python3 python/fetch_topo.py --location "$LOCATION" --dataset "$DATASET" --radius "$RADIUS"
    echo ""
    
    # Generate expected output filename for next step
    # Extract resolution number from dataset name (e.g., USGS1m -> 1, USGS10m -> 10, SRTMGL1 -> 30)
    if [[ "$DATASET" =~ USGS([0-9]+)m ]]; then
        RESOLUTION_NUM="${BASH_REMATCH[1]}"
    elif [[ "$DATASET" == "SRTMGL1" ]] || [[ "$DATASET" == "AW3D30" ]] || [[ "$DATASET" == "COP30" ]] || [[ "$DATASET" == "NASADEM" ]]; then
        RESOLUTION_NUM="30"
    elif [[ "$DATASET" == "SRTMGL3" ]]; then
        RESOLUTION_NUM="90"
    else
        RESOLUTION_NUM="30"  # default
    fi
    INPUT_FILE="data/${LOCATION}_${RESOLUTION_NUM}m_r${RADIUS}km.tif"
else
    # For process step, get input file from args
    INPUT_FILE=${2:-data/mt_hood_dem.tif}
fi

if [ "$STEP" = "process" ] || [ "$STEP" = "all" ]; then
    if [ ! -f "$INPUT_FILE" ]; then
        echo "Error: $INPUT_FILE not found. Run './src/build_model.sh fetch' first."
        exit 1
    fi
    
    # Extract location, resolution, and radius from filename if possible
    # Format: location_resolution_rX.Xkm.tif
    BASENAME=$(basename "$INPUT_FILE" .tif)
    if [[ $BASENAME =~ ^([^_]+)_([0-9]+m)_r([0-9.]+)km$ ]]; then
        LOCATION_NAME="${BASH_REMATCH[1]}"
        RESOLUTION="${BASH_REMATCH[2]}"
        RADIUS_VAL="${BASH_REMATCH[3]}"
        echo "Step 2: Processing DEM data and generating STL model..."
        echo "  Detected: $LOCATION_NAME, ${RESOLUTION}, ${RADIUS_VAL}km radius"
        python3 python/process_topo.py "$INPUT_FILE" --location "$LOCATION_NAME" --resolution "$RESOLUTION" --radius "$RADIUS_VAL" -s 1.0 -z 0.1
    else
        echo "Step 2: Processing DEM data and generating STL model..."
        python3 python/process_topo.py "$INPUT_FILE" -s 1.0 -z 0.1
    fi
    echo ""
    echo "✓ Complete! Check generated/ directory for STL file."
fi

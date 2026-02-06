#!/usr/bin/env python3
"""
Process GeoTIFF DEM data and generate OpenSCAD 3D model.
"""

import numpy as np
import rasterio
import sys

def read_geotiff(filename):
    """Read elevation data from GeoTIFF file."""
    try:
        with rasterio.open(filename) as src:
            elevation_data = src.read(1)  # Read first band
            geotransform = src.transform
            no_data = src.nodata
        return elevation_data, geotransform, no_data
    except Exception as e:
        print(f"Error: Could not open {filename}: {e}")
        sys.exit(1)

def generate_openscad(elevation_data, output_file='mt_hood_model.scad', 
                      scale_factor=1.0, height_scale=0.1, simplify=1, no_data=None):
    """
    Generate OpenSCAD code from elevation data.
    
    Args:
        elevation_data: 2D numpy array of elevation values
        output_file: Output SCAD file name
        scale_factor: Scale factor for X/Y coordinates (meters to mm)
        height_scale: Scale factor for height (meters to mm)
        simplify: Simplify mesh by taking every Nth point
        no_data: No-data value to mask out
    """
    # Simplify data if requested
    if simplify > 1:
        elevation_data = elevation_data[::simplify, ::simplify]
    
    rows, cols = elevation_data.shape
    print(f"Processing {rows}x{cols} elevation grid...")
    
    # Handle no-data values
    if no_data is not None:
        # Mask no-data values
        mask = (elevation_data == no_data) | (elevation_data < -1000)  # Also catch extreme outliers
        if np.any(mask):
            print(f"  Found {np.sum(mask)} no-data pixels")
            # Replace no-data with minimum valid elevation
            valid_data = elevation_data[~mask]
            if len(valid_data) > 0:
                min_valid = np.min(valid_data)
                elevation_data[mask] = min_valid
            else:
                print("  Warning: No valid data found!")
                elevation_data[mask] = 0
    
    # Convert to float and handle any remaining invalid values
    elevation_data = elevation_data.astype(np.float64)
    elevation_data = np.nan_to_num(elevation_data, nan=np.nanmin(elevation_data) if np.any(~np.isnan(elevation_data)) else 0)
    
    # Normalize elevation (subtract minimum so model starts at z=0)
    min_elevation = np.min(elevation_data)
    max_elevation = np.max(elevation_data)
    elevation_data = elevation_data - min_elevation
    
    print(f"  Elevation range: {min_elevation:.1f} - {max_elevation:.1f} m")
    print(f"  Normalized range: 0 - {max_elevation - min_elevation:.1f} m")
    
    # Generate vertices - iterate row by row (Y), then column by column (X)
    # In raster data, array[0,0] is typically top-left
    # For 3D model, we want X increasing right, Y increasing forward, Z up
    vertices = []
    vertex_map = {}  # Map (row, col) to vertex index
    
    for i in range(rows):
        for j in range(cols):
            # X increases with column (j), Y increases with row (i)
            # Note: In OpenSCAD, typically Y is "forward" and we might want to flip
            x = j * scale_factor
            y = (rows - 1 - i) * scale_factor  # Flip Y so first row is at back
            z = elevation_data[i, j] * height_scale
            vertices.append([x, y, z])
            vertex_map[(i, j)] = len(vertices) - 1
    
    print(f"  Generated {len(vertices)} top vertices")
    
    # Add bottom vertices (same X/Y coordinates, but Z=0)
    num_top_vertices = len(vertices)
    for i in range(rows):
        for j in range(cols):
            x = j * scale_factor
            y = (rows - 1 - i) * scale_factor
            z = 0.0  # Bottom is at z=0
            vertices.append([x, y, z])
    
    print(f"  Generated {len(vertices) - num_top_vertices} bottom vertices")
    print(f"  Total vertices: {len(vertices)}")
    
    # Generate top surface faces (triangles for each quad)
    # OpenSCAD polyhedron faces must be ordered counter-clockwise when viewed from outside
    faces = []
    
    # Top surface faces (viewed from above, counter-clockwise)
    for i in range(rows - 1):
        for j in range(cols - 1):
            # Get vertex indices for this quad (top vertices)
            v_tl = i * cols + j           # top-left
            v_tr = i * cols + (j + 1)     # top-right
            v_bl = (i + 1) * cols + j     # bottom-left
            v_br = (i + 1) * cols + (j + 1)  # bottom-right
            
            # Create two triangles per quad (counter-clockwise when viewed from above)
            faces.append([v_tl, v_tr, v_bl])
            faces.append([v_tr, v_br, v_bl])
    
    print(f"  Generated {len(faces)} top surface faces")
    
    # Generate bottom face (triangulated, counter-clockwise when viewed from below)
    # Bottom vertices start at index num_top_vertices
    for i in range(rows - 1):
        for j in range(cols - 1):
            # Bottom vertices (offset by num_top_vertices)
            v_tl_bottom = num_top_vertices + i * cols + j
            v_tr_bottom = num_top_vertices + i * cols + (j + 1)
            v_bl_bottom = num_top_vertices + (i + 1) * cols + j
            v_br_bottom = num_top_vertices + (i + 1) * cols + (j + 1)
            
            # Bottom faces (counter-clockwise when viewed from below = clockwise from above)
            faces.append([v_tl_bottom, v_bl_bottom, v_tr_bottom])
            faces.append([v_tr_bottom, v_bl_bottom, v_br_bottom])
    
    print(f"  Generated {len(faces) - (rows - 1) * (cols - 1) * 2} bottom faces")
    
    # Generate side faces (4 sides connecting top edge to bottom edge)
    
    # North edge (top row, i=0)
    for j in range(cols - 1):
        v_top_left = j
        v_top_right = j + 1
        v_bottom_left = num_top_vertices + j
        v_bottom_right = num_top_vertices + j + 1
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces.append([v_top_left, v_bottom_left, v_top_right])
        faces.append([v_top_right, v_bottom_left, v_bottom_right])
    
    # South edge (bottom row, i=rows-1)
    for j in range(cols - 1):
        v_top_left = (rows - 1) * cols + j
        v_top_right = (rows - 1) * cols + j + 1
        v_bottom_left = num_top_vertices + (rows - 1) * cols + j
        v_bottom_right = num_top_vertices + (rows - 1) * cols + j + 1
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces.append([v_top_right, v_bottom_right, v_top_left])
        faces.append([v_top_left, v_bottom_right, v_bottom_left])
    
    # West edge (left column, j=0)
    for i in range(rows - 1):
        v_top_top = i * cols
        v_top_bottom = (i + 1) * cols
        v_bottom_top = num_top_vertices + i * cols
        v_bottom_bottom = num_top_vertices + (i + 1) * cols
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces.append([v_top_top, v_top_bottom, v_bottom_top])
        faces.append([v_top_bottom, v_bottom_bottom, v_bottom_top])
    
    # East edge (right column, j=cols-1)
    for i in range(rows - 1):
        v_top_top = i * cols + (cols - 1)
        v_top_bottom = (i + 1) * cols + (cols - 1)
        v_bottom_top = num_top_vertices + i * cols + (cols - 1)
        v_bottom_bottom = num_top_vertices + (i + 1) * cols + (cols - 1)
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces.append([v_top_bottom, v_top_top, v_bottom_bottom])
        faces.append([v_top_top, v_bottom_top, v_bottom_bottom])
    
    print(f"  Generated {len(faces) - (rows - 1) * (cols - 1) * 4} side faces")
    print(f"  Total faces: {len(faces)}")
    
    # Write OpenSCAD file
    print(f"Writing OpenSCAD file: {output_file}")
    with open(output_file, 'w') as f:
        f.write("// Mount Hood 3D Model from OpenTopography DEM data\n")
        f.write(f"// Generated from {rows}x{cols} elevation data points\n")
        f.write(f"// Scale: {scale_factor} mm/meter (X/Y), {height_scale} mm/meter (Z)\n")
        f.write(f"// Model dimensions: {cols * scale_factor:.1f} x {rows * scale_factor:.1f} x {(max_elevation - min_elevation) * height_scale:.1f} mm\n\n")
        
        f.write("points = [\n")
        for i, vertex in enumerate(vertices):
            comma = "," if i < len(vertices) - 1 else ""
            f.write(f"  [{vertex[0]:.3f}, {vertex[1]:.3f}, {vertex[2]:.3f}]{comma}\n")
        f.write("];\n\n")
        
        f.write("faces = [\n")
        for i, face in enumerate(faces):
            comma = "," if i < len(faces) - 1 else ""
            f.write(f"  [{face[0]}, {face[1]}, {face[2]}]{comma}\n")
        f.write("];\n\n")
        
        f.write("polyhedron(points=points, faces=faces, convexity=10);\n")
    
    print(f"✓ Generated OpenSCAD file: {output_file}")
    print(f"  Model size: {cols * scale_factor:.1f} x {rows * scale_factor:.1f} x {(max_elevation - min_elevation) * height_scale:.1f} mm")

if __name__ == '__main__':
    import argparse
    
    parser = argparse.ArgumentParser(description='Process DEM GeoTIFF and generate OpenSCAD model')
    parser.add_argument('input_file', default='data/mt_hood_dem.tif', nargs='?',
                        help='Input GeoTIFF file (default: data/mt_hood_dem.tif)')
    parser.add_argument('-o', '--output', default='mt_hood_model.scad',
                        help='Output SCAD file (default: mt_hood_model.scad)')
    parser.add_argument('-s', '--scale', type=float, default=1.0,
                        help='X/Y scale factor: mm per meter (default: 1.0)')
    parser.add_argument('-z', '--height-scale', type=float, default=0.1,
                        help='Height scale factor: mm per meter (default: 0.1)')
    parser.add_argument('--simplify', type=int, default=1,
                        help='Simplify mesh by taking every Nth point (default: 1)')
    
    args = parser.parse_args()
    
    print(f"Reading GeoTIFF: {args.input_file}")
    elevation_data, geotransform, no_data = read_geotiff(args.input_file)
    
    print(f"Data shape: {elevation_data.shape}")
    print(f"Geotransform: {geotransform}")
    print(f"No-data value: {no_data}")
    
    generate_openscad(elevation_data, args.output, args.scale, args.height_scale, args.simplify, no_data)

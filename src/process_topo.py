#!/usr/bin/env python3
"""
Process GeoTIFF DEM data and generate STL 3D model.
"""

import numpy as np
import rasterio
import sys
from stl import mesh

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

def generate_stl(elevation_data, output_file='generated/mt_hood_model.stl', 
                 scale_factor=1.0, height_scale=0.1, simplify=1, no_data=None):
    """
    Generate STL file from elevation data.
    
    Args:
        elevation_data: 2D numpy array of elevation values
        output_file: Output STL file name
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
    
    # Calculate offsets to center the model at (0,0) in XY
    # Model spans from 0 to cols*scale_factor in X and 0 to rows*scale_factor in Y
    x_offset = -(cols * scale_factor) / 2.0
    y_offset = -(rows * scale_factor) / 2.0
    
    # Generate vertices - iterate row by row (Y), then column by column (X)
    # In raster data, array[0,0] is typically top-left
    # For 3D model, we want X increasing right, Y increasing forward, Z up
    # Center the model at (0,0) in XY coordinates
    vertices = []
    
    for i in range(rows):
        for j in range(cols):
            # X increases with column (j), Y increases with row (i)
            # Center at (0,0) by subtracting half the model dimensions
            x = (j * scale_factor) + x_offset
            y = ((rows - 1 - i) * scale_factor) + y_offset  # Flip Y so first row is at back
            z = elevation_data[i, j] * height_scale
            vertices.append([x, y, z])
    
    print(f"  Generated {len(vertices)} top vertices")
    
    # Add bottom vertices (same X/Y coordinates, but Z=0)
    num_top_vertices = len(vertices)
    for i in range(rows):
        for j in range(cols):
            x = (j * scale_factor) + x_offset
            y = ((rows - 1 - i) * scale_factor) + y_offset
            z = 0.0  # Bottom is at z=0
            vertices.append([x, y, z])
    
    print(f"  Generated {len(vertices) - num_top_vertices} bottom vertices")
    print(f"  Total vertices: {len(vertices)}")
    
    # Convert vertices to numpy array
    vertices = np.array(vertices, dtype=np.float32)
    
    # Generate faces (triangles)
    # STL faces are defined by 3 vertices, ordered counter-clockwise when viewed from outside
    faces_list = []
    
    # Top surface faces (viewed from above, counter-clockwise)
    for i in range(rows - 1):
        for j in range(cols - 1):
            # Get vertex indices for this quad (top vertices)
            v_tl = i * cols + j           # top-left
            v_tr = i * cols + (j + 1)     # top-right
            v_bl = (i + 1) * cols + j     # bottom-left
            v_br = (i + 1) * cols + (j + 1)  # bottom-right
            
            # Create two triangles per quad (counter-clockwise when viewed from above)
            faces_list.append([v_tl, v_tr, v_bl])
            faces_list.append([v_tr, v_br, v_bl])
    
    print(f"  Generated {len(faces_list)} top surface faces")
    
    # Generate bottom face (triangulated, counter-clockwise when viewed from below)
    # Bottom vertices start at index num_top_vertices
    for i in range(rows - 1):
        for j in range(cols - 1):
            # Bottom vertices (offset by num_top_vertices)
            v_tl_bottom = num_top_vertices + i * cols + j
            v_tr_bottom = num_top_vertices + i * cols + (j + 1)
            v_bl_bottom = num_top_vertices + (i + 1) * cols + j
            v_br_bottom = num_top_vertices + (i + 1) * cols + (j + 1)
            
            # Bottom faces (counter-clockwise when viewed from below)
            faces_list.append([v_tl_bottom, v_bl_bottom, v_tr_bottom])
            faces_list.append([v_tr_bottom, v_bl_bottom, v_br_bottom])
    
    print(f"  Generated {len(faces_list) - (rows - 1) * (cols - 1) * 2} bottom faces")
    
    # Generate side faces (4 sides connecting top edge to bottom edge)
    
    # North edge (top row, i=0)
    for j in range(cols - 1):
        v_top_left = j
        v_top_right = j + 1
        v_bottom_left = num_top_vertices + j
        v_bottom_right = num_top_vertices + j + 1
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces_list.append([v_top_left, v_bottom_left, v_top_right])
        faces_list.append([v_top_right, v_bottom_left, v_bottom_right])
    
    # South edge (bottom row, i=rows-1)
    for j in range(cols - 1):
        v_top_left = (rows - 1) * cols + j
        v_top_right = (rows - 1) * cols + j + 1
        v_bottom_left = num_top_vertices + (rows - 1) * cols + j
        v_bottom_right = num_top_vertices + (rows - 1) * cols + j + 1
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces_list.append([v_top_right, v_bottom_right, v_top_left])
        faces_list.append([v_top_left, v_bottom_right, v_bottom_left])
    
    # West edge (left column, j=0)
    for i in range(rows - 1):
        v_top_top = i * cols
        v_top_bottom = (i + 1) * cols
        v_bottom_top = num_top_vertices + i * cols
        v_bottom_bottom = num_top_vertices + (i + 1) * cols
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces_list.append([v_top_top, v_top_bottom, v_bottom_top])
        faces_list.append([v_top_bottom, v_bottom_bottom, v_bottom_top])
    
    # East edge (right column, j=cols-1)
    for i in range(rows - 1):
        v_top_top = i * cols + (cols - 1)
        v_top_bottom = (i + 1) * cols + (cols - 1)
        v_bottom_top = num_top_vertices + i * cols + (cols - 1)
        v_bottom_bottom = num_top_vertices + (i + 1) * cols + (cols - 1)
        # Face pointing outward (counter-clockwise when viewed from outside)
        faces_list.append([v_top_bottom, v_top_top, v_bottom_bottom])
        faces_list.append([v_top_top, v_bottom_top, v_bottom_bottom])
    
    print(f"  Generated {len(faces_list) - (rows - 1) * (cols - 1) * 4} side faces")
    print(f"  Total faces: {len(faces_list)}")
    
    # Convert faces to numpy array
    faces_array = np.array(faces_list, dtype=np.int32)
    
    # Create output directory if it doesn't exist
    output_dir = os.path.dirname(output_file)
    if output_dir and not os.path.exists(output_dir):
        os.makedirs(output_dir, exist_ok=True)
        print(f"  Created output directory: {output_dir}")
    
    # Create STL mesh
    print(f"Writing STL file: {output_file}")
    stl_mesh = mesh.Mesh(np.zeros(faces_array.shape[0], dtype=mesh.Mesh.dtype))
    
    for i, face in enumerate(faces_array):
        # Get the three vertices for this face
        # Reverse order to fix normals pointing outward
        v0 = vertices[face[0]]
        v1 = vertices[face[2]]  # Swap v1 and v2
        v2 = vertices[face[1]]
        
        # Calculate normal (cross product of two edges)
        # With reversed order, normal will point outward
        edge1 = v1 - v0
        edge2 = v2 - v0
        normal = np.cross(edge1, edge2)
        normal_length = np.linalg.norm(normal)
        if normal_length > 0:
            normal = normal / normal_length
        
        # Set the triangle vertices and normal
        stl_mesh.vectors[i] = np.array([v0, v1, v2])
        stl_mesh.normals[i] = normal
    
    # Save STL file
    stl_mesh.save(output_file)
    
    print(f"✓ Generated STL file: {output_file}")
    print(f"  Model size: {cols * scale_factor:.1f} x {rows * scale_factor:.1f} x {(max_elevation - min_elevation) * height_scale:.1f} mm")
    print(f"  File size: {os.path.getsize(output_file) / 1024:.1f} KB")

def generate_output_filename(input_file, location=None, resolution=None, radius=None):
    """Generate output filename from input filename or parameters."""
    # If output filename can be inferred from input filename
    if location and resolution and radius:
        # Extract resolution number (e.g., "30m" -> "30")
        resolution_num = resolution.replace('m', '')
        filename = f"{location}_{resolution_num}m_r{radius:.1f}km.stl"
        return os.path.join('generated', filename)
    
    # Otherwise, try to extract from input filename
    # Input format: location_resolution_rX.Xkm.tif
    base_name = os.path.basename(input_file)
    if base_name.endswith('.tif'):
        stl_name = base_name.replace('.tif', '.stl')
        return os.path.join('generated', stl_name)
    
    # Fallback
    return 'generated/model.stl'

if __name__ == '__main__':
    import argparse
    import os
    import re
    
    parser = argparse.ArgumentParser(description='Process DEM GeoTIFF and generate STL model')
    parser.add_argument('input_file', default='data/mt_hood_dem.tif', nargs='?',
                        help='Input GeoTIFF file (default: data/mt_hood_dem.tif)')
    parser.add_argument('-o', '--output', default=None,
                        help='Output STL file (default: auto-generated from input filename or location/resolution/radius)')
    parser.add_argument('--location', default=None,
                        help='Location name (for filename generation)')
    parser.add_argument('--resolution', default=None,
                        help='Resolution label (e.g., "30m", "10m", "1m") (for filename generation)')
    parser.add_argument('--radius', type=float, default=None,
                        help='Radius in km (for filename generation)')
    parser.add_argument('-s', '--scale', type=float, default=1.0,
                        help='X/Y scale factor: mm per meter (default: 1.0)')
    parser.add_argument('-z', '--height-scale', type=float, default=0.1,
                        help='Height scale factor: mm per meter (default: 0.1)')
    parser.add_argument('--simplify', type=int, default=1,
                        help='Simplify mesh by taking every Nth point (default: 1)')
    
    args = parser.parse_args()
    
    # Generate output filename if not provided
    if args.output is None:
        args.output = generate_output_filename(args.input_file, args.location, args.resolution, args.radius)
    
    print(f"Reading GeoTIFF: {args.input_file}")
    elevation_data, geotransform, no_data = read_geotiff(args.input_file)
    
    print(f"Data shape: {elevation_data.shape}")
    print(f"Geotransform: {geotransform}")
    print(f"No-data value: {no_data}")
    
    generate_stl(elevation_data, args.output, args.scale, args.height_scale, args.simplify, no_data)

"""
Ridge and valley extraction method - extracts ridges and valleys using flow accumulation
and profile curvature analysis.
"""

from typing import Dict, List, Tuple, Any
import numpy as np
from rasterio.transform import Affine
from scipy.ndimage import gaussian_filter, label, distance_transform_edt
from skimage.morphology import skeletonize

from .base import ExtractionMethod


class RidgeValleyExtraction(ExtractionMethod):
    """
    Extract ridges and valleys from DEM data using flow accumulation and curvature analysis.
    
    Parameters:
        - smooth: Apply Gaussian smoothing before extraction (sigma in pixels, default: 2.0)
        - flow_threshold_percentile: Percentile threshold for valley flow accumulation (default: 80)
        - curvature_threshold: Minimum curvature strength to keep features (default: 0.01)
        - min_length: Minimum line length in pixels (default: 10)
        - sampling_distance: Distance between sampled points along lines (default: 5.0)
        - ridge_emphasis: Weight multiplier for ridges vs valleys (default: 1.5)
    """
    
    def extract(
        self,
        elevation_data: np.ndarray,
        geotransform: Affine,
        params: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Extract ridge and valley lines using flow accumulation and curvature.
        """
        smooth = params.get("smooth", 2.0)
        flow_threshold_percentile = params.get("flow_threshold_percentile", 80.0)
        curvature_threshold = params.get("curvature_threshold", 0.01)
        min_length = params.get("min_length", 10)
        sampling_distance = params.get("sampling_distance", 5.0)
        ridge_emphasis = params.get("ridge_emphasis", 1.5)
        
        # Handle no-data values
        elevation_data = elevation_data.copy()
        if params.get("no_data") is not None:
            mask = elevation_data == params["no_data"]
            if np.any(mask):
                elevation_data[mask] = np.nan
        
        # Apply smoothing
        if smooth > 0:
            elevation_data = gaussian_filter(elevation_data, sigma=smooth)
        
        # Fill NaN values with nearest neighbor for flow computation
        elevation_filled = self._fill_nans(elevation_data)
        
        # Phase 1: Flow Analysis
        print("  Computing flow direction and accumulation...")
        flow_dir = self._compute_flow_direction(elevation_filled)
        flow_accum = self._compute_flow_accumulation(flow_dir, elevation_filled.shape)
        
        # Phase 2: Curvature Analysis
        print("  Computing profile curvature...")
        profile_curvature = self._compute_profile_curvature(elevation_filled)
        
        # Phase 3: Identify Ridge and Valley Pixels
        print("  Identifying ridge and valley features...")
        ridge_mask, valley_mask = self._identify_features(
            flow_accum,
            profile_curvature,
            elevation_filled,
            flow_threshold_percentile,
            curvature_threshold
        )
        
        # Phase 4: Extract Lines
        print("  Extracting ridge lines...")
        ridge_points, ridge_lines = self._extract_lines(
            ridge_mask,
            elevation_filled,
            geotransform,
            sampling_distance,
            min_length,
            ridge_emphasis
        )
        
        print("  Extracting valley lines...")
        valley_points, valley_lines = self._extract_lines(
            valley_mask,
            elevation_filled,
            geotransform,
            sampling_distance,
            min_length,
            1.0  # No emphasis for valleys
        )
        
        # Build output
        points_by_type = {
            "ridge": ridge_points,
            "valley": valley_points
        }
        
        all_lines = ridge_lines + valley_lines
        
        metadata = {
            "smooth": smooth,
            "flow_threshold_percentile": flow_threshold_percentile,
            "curvature_threshold": curvature_threshold,
            "min_length": min_length,
            "sampling_distance": sampling_distance,
            "ridge_emphasis": ridge_emphasis,
            "total_ridge_points": len(ridge_points),
            "total_valley_points": len(valley_points),
            "total_ridge_lines": len(ridge_lines),
            "total_valley_lines": len(valley_lines),
            "elevation_range": [float(np.nanmin(elevation_data)), float(np.nanmax(elevation_data))]
        }
        
        return {
            "points": points_by_type,
            "lines": all_lines,
            "metadata": metadata
        }
    
    def _fill_nans(self, data: np.ndarray) -> np.ndarray:
        """Fill NaN values using nearest neighbor interpolation."""
        filled = data.copy()
        mask = np.isnan(filled)
        if not np.any(mask):
            return filled
        
        # Use distance transform to find nearest non-NaN value
        indices = distance_transform_edt(mask, return_distances=False, return_indices=True)
        filled[mask] = filled[tuple(indices[:, mask])]
        return filled
    
    def _compute_flow_direction(self, elevation: np.ndarray) -> np.ndarray:
        """
        Compute D8 flow direction (8-direction steepest descent).
        Returns array of direction indices (0-7).
        Vectorized for performance.
        """
        h, w = elevation.shape
        flow_dir = np.full((h, w), -1, dtype=np.int8)
        
        # D8 directions: E, SE, S, SW, W, NW, N, NE
        # Directions: 0=E, 1=SE, 2=S, 3=SW, 4=W, 5=NW, 6=N, 7=NE
        # Create neighbor arrays (excluding borders)
        center = elevation[1:-1, 1:-1]
        
        # Compute slopes to all 8 neighbors (vectorized)
        slopes = np.zeros((h-2, w-2, 8), dtype=np.float32)
        
        # Cardinal directions (distance = 1)
        slopes[:, :, 0] = (center - elevation[1:-1, 2:]) / 1.0  # E
        slopes[:, :, 2] = (center - elevation[2:, 1:-1]) / 1.0    # S
        slopes[:, :, 4] = (center - elevation[1:-1, :-2]) / 1.0   # W
        slopes[:, :, 6] = (center - elevation[:-2, 1:-1]) / 1.0   # N
        
        # Diagonal directions (distance = sqrt(2))
        sqrt2 = np.sqrt(2.0)
        slopes[:, :, 1] = (center - elevation[2:, 2:]) / sqrt2   # SE
        slopes[:, :, 3] = (center - elevation[2:, :-2]) / sqrt2   # SW
        slopes[:, :, 5] = (center - elevation[:-2, :-2]) / sqrt2  # NW
        slopes[:, :, 7] = (center - elevation[:-2, 2:]) / sqrt2  # NE
        
        # Find direction with maximum slope
        max_slopes = np.max(slopes, axis=2)
        best_dirs = np.argmax(slopes, axis=2)
        
        # Only set direction if slope is positive
        valid_mask = max_slopes > 0
        flow_dir[1:-1, 1:-1][valid_mask] = best_dirs[valid_mask]
        
        return flow_dir
    
    def _compute_flow_accumulation(
        self,
        flow_dir: np.ndarray,
        shape: Tuple[int, int]
    ) -> np.ndarray:
        """
        Compute flow accumulation (number of upstream cells draining into each cell).
        Uses topological sort for efficient computation.
        """
        h, w = shape
        flow_accum = np.ones((h, w), dtype=np.int32)
        
        # D8 directions
        dx = np.array([1, 1, 0, -1, -1, -1, 0, 1], dtype=np.int8)
        dy = np.array([0, 1, 1, 1, 0, -1, -1, -1], dtype=np.int8)
        
        # Build upstream dependencies using vectorized operations
        # For each cell, count how many cells flow into it
        upstream_count = np.zeros((h, w), dtype=np.int32)
        
        # Vectorized: find all cells that flow into each cell
        y_coords, x_coords = np.mgrid[0:h, 0:w]
        valid_mask = flow_dir >= 0
        
        if not np.any(valid_mask):
            return flow_accum
        
        valid_y = y_coords[valid_mask]
        valid_x = x_coords[valid_mask]
        valid_dirs = flow_dir[valid_mask]
        
        # Compute downstream coordinates
        downstream_y = valid_y + dy[valid_dirs]
        downstream_x = valid_x + dx[valid_dirs]
        
        # Filter valid downstream coordinates
        valid_downstream = (
            (downstream_y >= 0) & (downstream_y < h) &
            (downstream_x >= 0) & (downstream_x < w)
        )
        
        downstream_y_valid = downstream_y[valid_downstream]
        downstream_x_valid = downstream_x[valid_downstream]
        
        # Count upstream cells for each downstream cell
        np.add.at(upstream_count, (downstream_y_valid, downstream_x_valid), 1)
        
        # Process cells in topological order (from sources to sinks)
        # Use a queue-based approach
        from collections import deque
        
        # Start with cells that have no upstream dependencies (sources) - vectorized
        source_mask = upstream_count == 0
        source_coords = np.argwhere(source_mask)
        queue = deque(tuple(coord) for coord in source_coords)
        
        # Process cells in topological order
        processed = np.zeros((h, w), dtype=bool)
        
        while queue:
            y, x = queue.popleft()
            if processed[y, x]:
                continue
            
            processed[y, x] = True
            
            # Add contribution from upstream cells
            d = flow_dir[y, x]
            if d >= 0:
                ny, nx = y + dy[d], x + dx[d]
                if 0 <= nx < w and 0 <= ny < h:
                    flow_accum[ny, nx] += flow_accum[y, x]
                    upstream_count[ny, nx] -= 1
                    
                    # If all upstream cells processed, add to queue
                    if upstream_count[ny, nx] == 0:
                        queue.append((ny, nx))
        
        return flow_accum
    
    def _compute_profile_curvature(self, elevation: np.ndarray) -> np.ndarray:
        """
        Compute profile curvature (curvature along the steepest descent direction).
        Positive = convex (ridges), Negative = concave (valleys).
        """
        # Compute first derivatives
        grad_y, grad_x = np.gradient(elevation)
        
        # Compute second derivatives
        grad_yy, grad_yx = np.gradient(grad_y)
        grad_xy, grad_xx = np.gradient(grad_x)
        
        # Gradient magnitude
        grad_mag = np.sqrt(grad_x**2 + grad_y**2)
        
        # Avoid division by zero
        grad_mag_safe = np.where(grad_mag > 1e-10, grad_mag, 1e-10)
        
        # Unit gradient vectors
        ux = grad_x / grad_mag_safe
        uy = grad_y / grad_mag_safe
        
        # Profile curvature: curvature along the gradient direction
        # Kp = (grad_xx * ux^2 + 2 * grad_xy * ux * uy + grad_yy * uy^2) / grad_mag
        profile_curvature = (
            grad_xx * ux**2 +
            2 * grad_xy * ux * uy +
            grad_yy * uy**2
        ) / grad_mag_safe
        
        # Handle edge cases
        profile_curvature = np.where(np.isfinite(profile_curvature), profile_curvature, 0)
        
        return profile_curvature
    
    def _identify_features(
        self,
        flow_accum: np.ndarray,
        profile_curvature: np.ndarray,
        elevation: np.ndarray,
        flow_threshold_percentile: float,
        curvature_threshold: float
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Identify ridge and valley pixels based on flow accumulation and curvature.
        Uses more lenient thresholds to capture more features.
        """
        # Compute thresholds
        flow_threshold = np.percentile(flow_accum, flow_threshold_percentile)
        # Use lower elevation threshold for ridges (25th percentile instead of median)
        elevation_threshold = np.percentile(elevation, 25)
        
        # Use percentile-based curvature threshold for better adaptation to data
        curvature_abs = np.abs(profile_curvature)
        curvature_percentile_threshold = np.percentile(curvature_abs[curvature_abs > 0], 20) if np.any(curvature_abs > 0) else curvature_threshold
        effective_curvature_threshold = max(curvature_threshold, curvature_percentile_threshold)
        
        # Valleys: high flow accumulation OR strong negative curvature
        # More lenient: accept if either condition is met strongly
        valley_mask = (
            (flow_accum >= flow_threshold) |
            (profile_curvature <= -effective_curvature_threshold * 2)
        ) & (profile_curvature < 0)  # Must be concave
        
        # Ridges: low flow accumulation AND positive curvature
        # More lenient: don't require high elevation, just positive curvature
        ridge_mask = (
            (flow_accum < flow_threshold) &
            (profile_curvature >= effective_curvature_threshold)
        )
        
        return ridge_mask, valley_mask
    
    def _extract_lines(
        self,
        mask: np.ndarray,
        elevation: np.ndarray,
        geotransform: Affine,
        sampling_distance: float,
        min_length: int,
        weight_multiplier: float
    ) -> Tuple[List[Tuple[float, float, float]], List[List[Tuple[float, float]]]]:
        """
        Extract lines from binary mask by skeletonization and tracing.
        Optimized for performance.
        """
        if not np.any(mask):
            return [], []
        
        # Skeletonize to get 1-pixel-wide lines
        skeleton = skeletonize(mask)
        
        # Find connected components
        labeled, num_features = label(skeleton)
        
        if num_features == 0:
            return [], []
        
        all_points = []
        all_lines = []
        
        # Process components
        sampling_step = max(1, int(sampling_distance))
        
        for label_id in range(1, num_features + 1):
            component_mask = labeled == label_id
            component_pixels = np.argwhere(component_mask)
            
            if len(component_pixels) < min_length:
                continue
            
            # Trace the component into a line
            line_points = self._trace_component(component_pixels, component_mask)
            
            if len(line_points) < 2:
                continue
            
            # Convert to world coordinates and sample (optimized)
            world_line = []
            sampled_points = []
            
            # Pre-compute elevations for all line points
            line_array = np.array(line_points)
            line_rows = line_array[:, 0]
            line_cols = line_array[:, 1]
            line_elevations = elevation[line_rows, line_cols]
            
            # Vectorized coordinate transformation using geotransform
            # geotransform * (col, row) = (x, y)
            cols_array = line_cols.astype(np.float64)
            rows_array = line_rows.astype(np.float64)
            x_coords = geotransform[0] * cols_array + geotransform[1] * rows_array + geotransform[2]
            y_coords = geotransform[3] * cols_array + geotransform[4] * rows_array + geotransform[5]
            
            for i in range(len(line_points)):
                # Convert to Python native float types for JSON serialization
                x = float(x_coords[i])
                y = float(y_coords[i])
                world_line.append((x, y))
                
                # Sample points
                if i == 0 or i == len(line_points) - 1:
                    # Always include endpoints
                    elev = float(line_elevations[i])
                    weight = float(weight_multiplier * (1.0 + abs(elev) / 1000.0))
                    sampled_points.append((x, y, weight))
                elif i % sampling_step == 0:
                    elev = float(line_elevations[i])
                    weight = float(weight_multiplier * (1.0 + abs(elev) / 1000.0))
                    sampled_points.append((x, y, weight))
            
            if len(sampled_points) > 0:
                all_points.extend(sampled_points)
                all_lines.append(world_line)
        
        return all_points, all_lines
    
    def _trace_component(
        self,
        pixels: np.ndarray,
        mask: np.ndarray
    ) -> List[Tuple[int, int]]:
        """
        Trace a connected component into an ordered list of points.
        Optimized with NumPy operations.
        """
        if len(pixels) == 0:
            return []
        
        h, w = mask.shape
        
        # Create a lookup set for faster neighbor checking
        pixel_set = set(tuple(p) for p in pixels)
        
        # Find endpoints (pixels with exactly one neighbor) - vectorized
        endpoints = []
        neighbor_offsets = [(-1,-1), (-1,0), (-1,1), (0,-1), (0,1), (1,-1), (1,0), (1,1)]
        
        for row, col in pixels:
            neighbor_count = sum(
                1 for dy, dx in neighbor_offsets
                if (row + dy, col + dx) in pixel_set
            )
            if neighbor_count == 1:
                endpoints.append((row, col))
        
        # If no endpoints found (closed loop), start from any pixel
        if len(endpoints) == 0:
            start = tuple(pixels[0])
        else:
            start = endpoints[0]
        
        # Trace the line
        traced = []
        visited = set()
        current = start
        
        while current is not None:
            traced.append(current)
            visited.add(current)
            
            # Find next unvisited neighbor
            next_pixel = None
            row, col = current
            
            # Check 8-connected neighbors
            for dy, dx in neighbor_offsets:
                neighbor = (row + dy, col + dx)
                if neighbor in pixel_set and neighbor not in visited:
                    next_pixel = neighbor
                    break
            
            current = next_pixel
        
        return traced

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
        """
        h, w = elevation.shape
        flow_dir = np.zeros((h, w), dtype=np.int8)
        
        # D8 directions: E, SE, S, SW, W, NW, N, NE
        # Directions: 0=E, 1=SE, 2=S, 3=SW, 4=W, 5=NW, 6=N, 7=NE
        dx = [1, 1, 0, -1, -1, -1, 0, 1]
        dy = [0, 1, 1, 1, 0, -1, -1, -1]
        dist = [1, np.sqrt(2), 1, np.sqrt(2), 1, np.sqrt(2), 1, np.sqrt(2)]
        
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                max_slope = -np.inf
                best_dir = 0
                
                for d in range(8):
                    nx, ny = x + dx[d], y + dy[d]
                    if 0 <= nx < w and 0 <= ny < h:
                        slope = (elevation[y, x] - elevation[ny, nx]) / dist[d]
                        if slope > max_slope:
                            max_slope = slope
                            best_dir = d
                
                if max_slope > 0:
                    flow_dir[y, x] = best_dir
                else:
                    # Flat area or local minimum
                    flow_dir[y, x] = -1
        
        return flow_dir
    
    def _compute_flow_accumulation(
        self,
        flow_dir: np.ndarray,
        shape: Tuple[int, int]
    ) -> np.ndarray:
        """
        Compute flow accumulation (number of upstream cells draining into each cell).
        """
        h, w = shape
        flow_accum = np.ones((h, w), dtype=np.int32)
        
        # D8 directions
        dx = [1, 1, 0, -1, -1, -1, 0, 1]
        dy = [0, 1, 1, 1, 0, -1, -1, -1]
        
        # Build dependency graph: for each cell, which cells flow into it?
        dependencies = {}
        for y in range(h):
            for x in range(w):
                d = flow_dir[y, x]
                if d >= 0:
                    nx, ny = x + dx[d], y + dy[d]
                    if 0 <= nx < w and 0 <= ny < h:
                        key = (ny, nx)
                        if key not in dependencies:
                            dependencies[key] = []
                        dependencies[key].append((y, x))
        
        # Compute accumulation using iterative approach
        changed = True
        iterations = 0
        max_iterations = h * w  # Safety limit
        
        while changed and iterations < max_iterations:
            changed = False
            iterations += 1
            
            for y in range(h):
                for x in range(w):
                    key = (y, x)
                    if key in dependencies:
                        new_accum = 1 + sum(
                            flow_accum[py, px] for py, px in dependencies[key]
                        )
                        if new_accum != flow_accum[y, x]:
                            flow_accum[y, x] = new_accum
                            changed = True
        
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
        """
        # Compute thresholds
        flow_threshold = np.percentile(flow_accum, flow_threshold_percentile)
        elevation_threshold = np.percentile(elevation, 50)  # Median elevation
        
        # Valleys: high flow accumulation AND negative curvature
        valley_mask = (
            (flow_accum >= flow_threshold) &
            (profile_curvature <= -curvature_threshold)
        )
        
        # Ridges: low flow accumulation AND positive curvature AND high elevation
        ridge_mask = (
            (flow_accum < flow_threshold) &
            (profile_curvature >= curvature_threshold) &
            (elevation >= elevation_threshold)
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
        """
        if not np.any(mask):
            return [], []
        
        # Skeletonize to get 1-pixel-wide lines
        skeleton = skeletonize(mask)
        
        # Find connected components
        labeled, num_features = label(skeleton)
        
        all_points = []
        all_lines = []
        
        for label_id in range(1, num_features + 1):
            component_mask = labeled == label_id
            component_pixels = np.argwhere(component_mask)
            
            if len(component_pixels) < min_length:
                continue
            
            # Trace the component into a line
            line_points = self._trace_component(component_pixels, component_mask)
            
            if len(line_points) < 2:
                continue
            
            # Convert to world coordinates and sample
            world_line = []
            sampled_points = []
            
            for i, (row, col) in enumerate(line_points):
                x, y = self.pixel_to_world(int(row), int(col), geotransform)
                world_line.append((x, y))
                
                # Sample points
                if i == 0 or i == len(line_points) - 1:
                    # Always include endpoints
                    elev = elevation[int(row), int(col)]
                    weight = weight_multiplier * (1.0 + abs(elev) / 1000.0)  # Weight by elevation prominence
                    sampled_points.append((x, y, weight))
                elif i % max(1, int(sampling_distance)) == 0:
                    elev = elevation[int(row), int(col)]
                    weight = weight_multiplier * (1.0 + abs(elev) / 1000.0)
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
        Uses a simple approach: start from an endpoint and follow neighbors.
        """
        if len(pixels) == 0:
            return []
        
        # Find endpoints (pixels with exactly one neighbor)
        h, w = mask.shape
        endpoints = []
        
        for row, col in pixels:
            neighbors = 0
            for dy in [-1, 0, 1]:
                for dx in [-1, 0, 1]:
                    if dx == 0 and dy == 0:
                        continue
                    ny, nx = row + dy, col + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx]:
                        neighbors += 1
            
            if neighbors == 1:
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
            for dy in [-1, 0, 1]:
                for dx in [-1, 0, 1]:
                    if dx == 0 and dy == 0:
                        continue
                    ny, nx = row + dy, col + dx
                    neighbor = (ny, nx)
                    
                    if (0 <= ny < h and 0 <= nx < w and
                        mask[ny, nx] and neighbor not in visited):
                        next_pixel = neighbor
                        break
                
                if next_pixel is not None:
                    break
            
            current = next_pixel
        
        return traced

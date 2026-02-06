"""
Density-based point extraction method - generates dense points around ridges/valleys
and sparse points away from them using a feature strength map.
"""

from typing import Dict, List, Tuple, Any
import numpy as np
from rasterio.transform import Affine
from scipy.ndimage import gaussian_filter, distance_transform_edt, uniform_filter

from .base import ExtractionMethod


class DensityExtraction(ExtractionMethod):
    """
    Extract points with adaptive density based on feature strength.
    Dense points near ridges/valleys, sparse points elsewhere.
    
    Parameters:
        - smooth: Apply Gaussian smoothing before extraction (sigma in pixels, default: 2.0)
        - curvature_weight: Weight for curvature component (default: 1.0)
        - gradient_weight: Weight for gradient magnitude component (default: 1.0)
        - flow_weight: Weight for flow contrast component (default: 0.5)
        - min_density: Minimum sampling density in pixels (default: 20.0)
        - max_density: Maximum sampling density in pixels (default: 3.0)
        - density_power: Power to apply to feature strength for density mapping (default: 2.0)
    """
    
    def extract(
        self,
        elevation_data: np.ndarray,
        geotransform: Affine,
        params: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Extract points with adaptive density based on feature strength.
        """
        smooth = params.get("smooth", 2.0)
        curvature_weight = params.get("curvature_weight", 1.0)
        gradient_weight = params.get("gradient_weight", 1.0)
        flow_weight = params.get("flow_weight", 0.5)
        min_density = params.get("min_density", 20.0)  # Sparse areas: sample every 20 pixels
        max_density = params.get("max_density", 3.0)    # Dense areas: sample every 3 pixels
        density_power = params.get("density_power", 2.0)
        
        # Handle no-data values
        elevation_data = elevation_data.copy()
        if params.get("no_data") is not None:
            mask = elevation_data == params["no_data"]
            if np.any(mask):
                elevation_data[mask] = np.nan
        
        # Apply smoothing
        if smooth > 0:
            elevation_data = gaussian_filter(elevation_data, sigma=smooth)
        
        # Fill NaN values for computation
        elevation_filled = self._fill_nans(elevation_data)
        
        # Phase 1: Compute feature strength components
        print("  Computing feature strength components...")
        
        # Curvature magnitude
        profile_curvature = self._compute_profile_curvature(elevation_filled)
        curvature_magnitude = np.abs(profile_curvature)
        
        # Gradient magnitude
        grad_y, grad_x = np.gradient(elevation_filled)
        gradient_magnitude = np.sqrt(grad_x**2 + grad_y**2)
        
        # Flow contrast (normalized flow accumulation difference)
        flow_dir = self._compute_flow_direction(elevation_filled)
        flow_accum = self._compute_flow_accumulation(flow_dir, elevation_filled.shape)
        flow_contrast = self._compute_flow_contrast(flow_accum)
        
        # Phase 2: Combine into feature strength map
        print("  Computing feature strength map...")
        feature_strength = (
            curvature_weight * self._normalize(curvature_magnitude) +
            gradient_weight * self._normalize(gradient_magnitude) +
            flow_weight * self._normalize(flow_contrast)
        )
        
        # Normalize feature strength to [0, 1]
        feature_strength = self._normalize(feature_strength)
        
        # Debug: print feature strength statistics
        print(f"  Feature strength stats: min={np.nanmin(feature_strength):.4f}, "
              f"max={np.nanmax(feature_strength):.4f}, "
              f"mean={np.nanmean(feature_strength):.4f}, "
              f"median={np.nanmedian(feature_strength):.4f}")
        
        # Phase 3: Sample points with adaptive density
        print("  Sampling points with adaptive density...")
        points = self._sample_adaptive_density(
            feature_strength,
            elevation_filled,
            geotransform,
            min_density,
            max_density,
            density_power
        )
        
        # Build output
        points_by_type = {
            "density": points
        }
        
        metadata = {
            "smooth": smooth,
            "curvature_weight": curvature_weight,
            "gradient_weight": gradient_weight,
            "flow_weight": flow_weight,
            "min_density": min_density,
            "max_density": max_density,
            "density_power": density_power,
            "total_points": len(points),
            "elevation_range": [float(np.nanmin(elevation_data)), float(np.nanmax(elevation_data))]
        }
        
        return {
            "points": points_by_type,
            "lines": [],  # No lines needed
            "metadata": metadata
        }
    
    def _fill_nans(self, data: np.ndarray) -> np.ndarray:
        """Fill NaN values using nearest neighbor interpolation."""
        filled = data.copy()
        mask = np.isnan(filled)
        if not np.any(mask):
            return filled
        
        indices = distance_transform_edt(mask, return_distances=False, return_indices=True)
        filled[mask] = filled[tuple(indices[:, mask])]
        return filled
    
    def _normalize(self, data: np.ndarray) -> np.ndarray:
        """Normalize array to [0, 1] range."""
        data_min = np.nanmin(data)
        data_max = np.nanmax(data)
        if data_max - data_min < 1e-10:
            return np.zeros_like(data)
        return (data - data_min) / (data_max - data_min)
    
    def _compute_profile_curvature(self, elevation: np.ndarray) -> np.ndarray:
        """Compute profile curvature magnitude."""
        grad_y, grad_x = np.gradient(elevation)
        grad_yy, grad_yx = np.gradient(grad_y)
        grad_xy, grad_xx = np.gradient(grad_x)
        
        grad_mag = np.sqrt(grad_x**2 + grad_y**2)
        grad_mag_safe = np.where(grad_mag > 1e-10, grad_mag, 1e-10)
        
        ux = grad_x / grad_mag_safe
        uy = grad_y / grad_mag_safe
        
        profile_curvature = (
            grad_xx * ux**2 +
            2 * grad_xy * ux * uy +
            grad_yy * uy**2
        ) / grad_mag_safe
        
        return np.where(np.isfinite(profile_curvature), profile_curvature, 0)
    
    def _compute_flow_direction(self, elevation: np.ndarray) -> np.ndarray:
        """Compute D8 flow direction (vectorized)."""
        h, w = elevation.shape
        flow_dir = np.full((h, w), -1, dtype=np.int8)
        
        center = elevation[1:-1, 1:-1]
        slopes = np.zeros((h-2, w-2, 8), dtype=np.float32)
        
        slopes[:, :, 0] = (center - elevation[1:-1, 2:]) / 1.0  # E
        slopes[:, :, 2] = (center - elevation[2:, 1:-1]) / 1.0    # S
        slopes[:, :, 4] = (center - elevation[1:-1, :-2]) / 1.0   # W
        slopes[:, :, 6] = (center - elevation[:-2, 1:-1]) / 1.0   # N
        
        sqrt2 = np.sqrt(2.0)
        slopes[:, :, 1] = (center - elevation[2:, 2:]) / sqrt2   # SE
        slopes[:, :, 3] = (center - elevation[2:, :-2]) / sqrt2   # SW
        slopes[:, :, 5] = (center - elevation[:-2, :-2]) / sqrt2  # NW
        slopes[:, :, 7] = (center - elevation[:-2, 2:]) / sqrt2  # NE
        
        max_slopes = np.max(slopes, axis=2)
        best_dirs = np.argmax(slopes, axis=2)
        
        valid_mask = max_slopes > 0
        flow_dir[1:-1, 1:-1][valid_mask] = best_dirs[valid_mask]
        
        return flow_dir
    
    def _compute_flow_accumulation(
        self,
        flow_dir: np.ndarray,
        shape: Tuple[int, int]
    ) -> np.ndarray:
        """Compute flow accumulation using topological sort."""
        h, w = shape
        flow_accum = np.ones((h, w), dtype=np.int32)
        
        dx = np.array([1, 1, 0, -1, -1, -1, 0, 1], dtype=np.int8)
        dy = np.array([0, 1, 1, 1, 0, -1, -1, -1], dtype=np.int8)
        
        upstream_count = np.zeros((h, w), dtype=np.int32)
        
        y_coords, x_coords = np.mgrid[0:h, 0:w]
        valid_mask = flow_dir >= 0
        
        if not np.any(valid_mask):
            return flow_accum
        
        valid_y = y_coords[valid_mask]
        valid_x = x_coords[valid_mask]
        valid_dirs = flow_dir[valid_mask]
        
        downstream_y = valid_y + dy[valid_dirs]
        downstream_x = valid_x + dx[valid_dirs]
        
        valid_downstream = (
            (downstream_y >= 0) & (downstream_y < h) &
            (downstream_x >= 0) & (downstream_x < w)
        )
        
        downstream_y_valid = downstream_y[valid_downstream]
        downstream_x_valid = downstream_x[valid_downstream]
        
        np.add.at(upstream_count, (downstream_y_valid, downstream_x_valid), 1)
        
        from collections import deque
        
        source_mask = upstream_count == 0
        source_coords = np.argwhere(source_mask)
        queue = deque(tuple(coord) for coord in source_coords)
        
        processed = np.zeros((h, w), dtype=bool)
        
        while queue:
            y, x = queue.popleft()
            if processed[y, x]:
                continue
            
            processed[y, x] = True
            
            d = flow_dir[y, x]
            if d >= 0:
                ny, nx = y + dy[d], x + dx[d]
                if 0 <= nx < w and 0 <= ny < h:
                    flow_accum[ny, nx] += flow_accum[y, x]
                    upstream_count[ny, nx] -= 1
                    
                    if upstream_count[ny, nx] == 0:
                        queue.append((ny, nx))
        
        return flow_accum
    
    def _compute_flow_contrast(self, flow_accum: np.ndarray) -> np.ndarray:
        """
        Compute flow contrast - local variation in flow accumulation.
        High contrast indicates ridges (divides) or valleys (convergence).
        """
        # Compute local standard deviation of flow accumulation
        # Local mean
        local_mean = uniform_filter(flow_accum.astype(np.float64), size=5)
        
        # Local variance
        local_var = uniform_filter((flow_accum.astype(np.float64) - local_mean)**2, size=5)
        
        # Contrast as normalized local standard deviation
        contrast = np.sqrt(local_var)
        
        return contrast
    
    def _sample_adaptive_density(
        self,
        feature_strength: np.ndarray,
        elevation: np.ndarray,
        geotransform: Affine,
        min_density: float,
        max_density: float,
        density_power: float
    ) -> List[Tuple[float, float, float]]:
        """
        Sample points with density proportional to feature strength.
        Higher strength = denser sampling.
        """
        h, w = feature_strength.shape
        points = []
        
        # Use percentile-based approach to ensure we get points even in low-strength areas
        # Map feature strength to sampling density
        # Higher strength -> smaller step (denser)
        # Apply power to make the density curve more aggressive
        strength_powered = feature_strength ** density_power
        
        # Use percentile-based mapping instead of min/max to handle skewed distributions
        # This ensures we get reasonable density even if most values are low
        p10 = np.percentile(strength_powered, 10)
        p90 = np.percentile(strength_powered, 90)
        
        # Normalize using percentiles, then map to density range
        if p90 - p10 > 1e-10:
            strength_normalized = np.clip((strength_powered - p10) / (p90 - p10), 0, 1)
        else:
            strength_normalized = strength_powered
        
        # Map [0, 1] to [min_density, max_density]
        # Inverted: high strength -> low step (dense), low strength -> high step (sparse)
        density_map = max_density + (min_density - max_density) * (1.0 - strength_normalized)
        
        # Sample points adaptively
        y = 0
        while y < h:
            x = 0
            while x < w:
                # Get local density for this position
                y_idx = int(np.clip(y, 0, h - 1))
                x_idx = int(np.clip(x, 0, w - 1))
                step_size = density_map[y_idx, x_idx]
                
                # Sample point at this location
                world_x, world_y = self.pixel_to_world(y_idx, x_idx, geotransform)
                strength = float(feature_strength[y_idx, x_idx])
                elev = float(elevation[y_idx, x_idx])
                
                # Weight combines strength and elevation prominence
                weight = strength * (1.0 + abs(elev) / 1000.0)
                points.append((world_x, world_y, weight))
                
                # Move to next sample position
                x += step_size
            
            # Use average density for this row to determine vertical step
            row_avg_density = np.mean(density_map[int(y), :])
            y += row_avg_density
        
        print(f"  Sampled {len(points)} points")
        print(f"  Density map stats: min={np.min(density_map):.2f}, "
              f"max={np.max(density_map):.2f}, mean={np.mean(density_map):.2f}")
        
        return points

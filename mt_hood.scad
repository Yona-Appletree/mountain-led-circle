// Include cells data
include <generated/mt_hood_cells.scad>

// Height for extrusion (should be taller than the mountain)
extrusion_height = 1000;

// Mountain STL model
mountain_stl = "generated/mt_hood_model.stl";

// Get total number of cells
total_cells = get_total_cells();

echo("total_cells", total_cells);

// Maximum distance from center (for saturation calculation)
// Assuming cells are within a circle of radius ~100mm (scale_factor)
max_distance = scale_factor;

// Clamp a value to [0, 1] range
function clamp01(v) = max(0, min(1, v));

// Convert HSB to RGB
// h: hue [0-360], s: saturation [0-1], b: brightness [0-1]
function hsb_to_rgb(h, s, b) =
  let (
    // Clamp inputs to valid ranges
    h_clamped = h % 360,
    s_clamped = clamp01(s),
    b_clamped = clamp01(b),
    c = b_clamped * s_clamped,
    x = c * (1 - abs((h_clamped / 60) % 2 - 1)),
    m = b_clamped - c,
    // Calculate RGB components
    rgb = h_clamped < 60 ? [c + m, x + m, m]
    : h_clamped < 120 ? [x + m, c + m, m]
    : h_clamped < 180 ? [m, c + m, x + m]
    : h_clamped < 240 ? [m, x + m, c + m]
    : h_clamped < 300 ? [x + m, m, c + m]
    : [c + m, m, x + m]
  ) [clamp01(rgb[0]), clamp01(rgb[1]), clamp01(rgb[2])];

// Simple hash function to generate pseudo-random values from an integer
// Returns a value between 0 and 1
function hash(n) =
  let (
    // Simple hash: multiply by large primes and take fractional part
    h = (n * 73856093) % 2147483647,
    normalized = h / 2147483647
  ) normalized;

// 2D hash function for position-based noise
// Returns a value between 0 and 1
function hash2d(x, y) =
  let (
    // Combine x and y with primes, use abs to handle negative values
    h = abs(( (x * 73856093) + (y * 19349663)) % 2147483647),
    normalized = clamp01(h / 2147483647)
  ) normalized;

// Calculate color for a cell based on its centroid position
// Hue = angle from center, Saturation = distance from center (min 0.5)
// Brightness = noise-based variation
function cell_color(centroid, cell_index) =
  let (
    // Get distance from center
    dist = sqrt(centroid[0] * centroid[0] + centroid[1] * centroid[1]),
    // Normalize distance (0 to 1), assuming max distance is scale_factor
    dist_norm = clamp01(dist / max_distance),
    // Saturation: distance-based, clamped to [0.5, 1.0]
    sat = clamp01(0.5 + (dist_norm * 0.5)),
    // Hue: angle in degrees (0-360)
    angle = atan2(centroid[1], centroid[0]),
    hue = (angle < 0 ? angle + 360 : angle) % 360,
    // Brightness: use noise for variation
    // Use position-based hash for better spatial coherence
    noise_value = hash2d(centroid[0], centroid[1]),
    // Map noise to brightness range [0.3, 1.0] for good contrast
    brightness = clamp01(0.2 + (noise_value * 0.8))
  ) hsb_to_rgb(hue, sat, brightness);

module mountain_stl() {
  import(mountain_stl);
}

// Module to create a cell section of the mountain
module cell_section(index) {
  polygon = get_cell_polygon(index);
  scaled_polygon = scale_polygon(polygon);
  centroid = get_cell_centroid(index);
  scaled_centroid = scale_point(centroid);
  cell_rgb = cell_color(scaled_centroid, index);

  // Intersect the mountain STL with the cell polygon
  color(cell_rgb) render(convexity=6) intersection() {
        // intersection() {
        //   import(mountain_stl);
        //   linear_extrude(1000)
        //     translate(centroid)
        //       circle(r=20, $fn=4);
        // }
        mountain_stl();
        // Create a 3D shape from the polygon
        linear_extrude(height=extrusion_height, center=false) {
          offset(-.5) {
            polygon(scaled_polygon);
          }
        }
      }
}

// Render all cell sections
for (i = [0:240]) {
  cell_section(i);
}

*mountain_stl();

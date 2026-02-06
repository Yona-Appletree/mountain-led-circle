# Phase 11: Cleanup & Validation

## Scope of Phase

Clean up any temporary code, fix warnings/errors, validate end-to-end functionality, and ensure everything works together.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Cleanup Temporary Code

Search for and remove:
- TODO comments (unless they're legitimate future work)
- Debug console.log statements
- Commented-out code
- Unused imports
- Temporary test files

```bash
# Search for TODOs
grep -r "TODO" src/ python/

# Search for console.log (keep error logging)
grep -r "console.log" src/

# Search for commented code blocks
grep -r "^[[:space:]]*//.*[a-zA-Z]" src/
```

### 2. Fix TypeScript Errors and Warnings

```bash
# Check for TypeScript errors
pnpm run build

# Check for linting issues (if linter configured)
# pnpm lint
```

### 3. Run All Tests

```bash
# Run TypeScript tests
pnpm test

# Verify Python scripts work (if tests exist)
# python -m pytest python/topo/
```

### 4. End-to-End Validation

Test the complete workflow:

1. **Python extraction**:
   ```bash
   python python/topo/extract_features.py data/mt_hood_dem.tif -m contour -o data/features/mt_hood_contour.json
   ```
   - Verify JSON file is created
   - Verify JSON structure is correct
   - Verify coordinates are in [-1, 1] range

2. **TypeScript loading**:
   - Start dev server: `pnpm dev`
   - Load feature file in UI
   - Verify no console errors

3. **Voronoi computation**:
   - Enable topo features
   - Verify Voronoi cells are computed
   - Verify constraint points influence cell boundaries
   - Verify constraint cells are filtered out

4. **Visualization**:
   - Toggle show features
   - Verify constraint points render
   - Verify feature lines render
   - Verify colors are correct

5. **Export**:
   - Export JSON config
   - Verify topo config is included
   - Verify exported config can be reloaded

### 5. Update Documentation

Update README if needed:
- Document new Python CLI tool
- Document topo feature workflow
- Document feature JSON format

### 6. Check File Organization

Verify all files are in correct locations:
- Python files in `python/`
- TypeScript files in `src/`
- Feature JSON files in `data/features/`

## Tests to Write

Ensure all existing tests still pass and add any missing tests:
- Integration test: Load feature → compute Voronoi → verify cells
- Edge cases: Empty feature file, invalid JSON, etc.

## Validate

Run these commands to validate:

```bash
# TypeScript compilation
pnpm run build

# All tests
pnpm test

# Check for TODOs and temporary code
grep -r "TODO" src/ python/ | grep -v "legitimate" || echo "No TODOs found"

# Verify Python CLI works
python python/topo/extract_features.py --help

# End-to-end test
python python/topo/extract_features.py data/mt_hood_dem.tif -m contour -o data/features/test.json
pnpm dev
# Then manually test in browser

# Final validation
echo "✓ All validation complete"
```

# Phase 1: Set Up Python Directory Structure

## Scope of Phase

Create the `python/` directory structure and move existing Python scripts from `src/` to maintain clean separation between Python and TypeScript code.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Create Python Directory Structure

Create the following directory structure:

```
python/
├── topo/
│   └── extract/
```

### 2. Move Existing Python Scripts

Move these files from `src/` to `python/`:
- `src/fetch_topo.py` → `python/fetch_topo.py`
- `src/process_topo.py` → `python/process_topo.py`
- `src/verify_api_key.py` → `python/verify_api_key.py`

### 3. Update References

Check for any references to these scripts and update them:
- `src/build_model.sh` - Update paths to Python scripts
- Any documentation that references these paths
- README if it mentions these scripts

### 4. Create Empty Module Files

Create placeholder files for the extraction system (will be implemented in later phases):
- `python/topo/__init__.py` - Empty for now
- `python/topo/extract/__init__.py` - Empty for now

### 5. Create Data Directory

Create directory for extracted feature files:
- `data/features/` - Will hold JSON feature files

## Tests to Write

No tests needed for this phase (directory structure setup).

## Validate

Run these commands to validate:

```bash
# Check that Python scripts moved successfully
ls python/fetch_topo.py python/process_topo.py python/verify_api_key.py

# Check directory structure exists
ls -d python/topo/extract/

# Check that old files are gone (or will be moved)
# (Don't fail if they still exist - we'll move them)

# Verify Python scripts still work (if they have entry points)
# python python/fetch_topo.py --help  # If applicable
```

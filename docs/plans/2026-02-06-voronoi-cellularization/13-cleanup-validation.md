# Phase 13: Cleanup & Validation

## Scope of Phase

Final cleanup, fix warnings, validate everything works end-to-end.

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Search for Temporary Code

Grep for:
- `TODO` comments
- `FIXME` comments
- `console.log` debug statements (except CLI)
- Commented-out code
- Temporary test files

### 2. Fix Warnings

Run TypeScript compiler and fix:
- Type errors
- Unused variables
- Implicit any types
- Other warnings

### 3. Run All Tests

Ensure all tests pass:
```bash
pnpm test
```

### 4. Validate End-to-End

Test complete workflow:
1. Start web UI: `pnpm dev`
2. Adjust parameters in UI
3. Verify preview updates correctly
4. Export JSON from UI
5. Run CLI: `pnpm cli <exported-json>`
6. Verify OpenSCAD files are generated
7. Verify OpenSCAD code is valid (if OpenSCAD available)

### 5. Check Code Quality

- Ensure consistent code style
- Verify all files follow naming conventions
- Check that all exports are used
- Remove any dead code

### 6. Documentation

Add/update:
- README.md with setup and usage instructions
- Comments for complex algorithms
- JSDoc comments for public APIs (if needed)

## Tests to Write

No new tests - ensure existing tests all pass.

## Validate

Run the following commands to validate:

```bash
# Type check
pnpm exec tsc --noEmit

# Run tests
pnpm test

# Build web UI
pnpm build

# Test CLI (with sample data)
pnpm cli <sample-config.json>
```

All commands should succeed without errors or warnings.

Fix any issues found during validation.

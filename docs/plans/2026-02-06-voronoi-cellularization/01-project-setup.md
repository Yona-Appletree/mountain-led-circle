# Phase 1: Project Setup

## Scope of Phase

Initialize the TypeScript project with all necessary tooling:
- pnpm package manager
- TypeScript configuration
- Vite for web UI dev server
- Vitest for testing
- Basic project structure

## Code Organization Reminders

- Prefer a granular file structure, one concept per file
- Place more abstract things, entry points, and tests **first**
- Place helper utility functions **at the bottom** of files
- Keep related functionality grouped together
- Any temporary code should have a TODO comment so we can find it later

## Implementation Details

### 1. Initialize pnpm project

Create `package.json` with:
- Project metadata (name, version, etc.)
- Scripts:
  - `dev`: Vite dev server for web UI
  - `build`: Build web UI
  - `test`: Run Vitest tests
  - `cli`: Run CLI tool (via tsx or similar)
- Dependencies:
  - `d3-delaunay`: Voronoi computation
  - `vite`: Dev server and build tool
  - `vitest`: Testing framework
  - `typescript`: TypeScript compiler
  - `tsx`: Run TypeScript CLI directly (or use ts-node)
- Dev dependencies:
  - `@types/node`: Node types for CLI
  - TypeScript types for other dependencies

### 2. TypeScript Configuration

Create `tsconfig.json`:
- Target ES2020 or later
- Module: ES2020 or ESNext
- Module resolution: Node or Bundler
- Strict mode enabled
- Include `src/` directory
- Exclude node_modules and build outputs

### 3. Vite Configuration

Create `vite.config.ts`:
- Root: project root
- Build output: `dist/`
- Entry point: `index.html` (for web UI)
- TypeScript plugin support

### 4. Vitest Configuration

Create `vitest.config.ts`:
- Test file patterns: `**/*.test.ts`, `**/*.spec.ts`
- TypeScript support
- Coverage configuration (optional)

### 5. Create Directory Structure

Create directories:
- `src/core/types/`
- `src/core/led/`
- `src/core/voronoi/`
- `src/core/geometry/`
- `src/core/export/`
- `src/web/`
- `src/cli/`
- `__tests__/` (or use inline tests)

### 6. Create Basic Entry Points

Create placeholder files:
- `index.html` - Web UI entry point (minimal HTML)
- `src/web/index.ts` - Web UI TypeScript entry
- `src/cli/index.ts` - CLI entry point (minimal)

### 7. Add .gitignore

Add entries for:
- `node_modules/`
- `dist/`
- `*.log`
- IDE files
- Build outputs

## Tests to Write

No tests needed for this phase (setup only).

## Validate

Run the following commands to validate:

```bash
pnpm install
pnpm test  # Should run with no tests (or empty test suite)
pnpm dev   # Should start Vite dev server (may need index.html)
```

Fix any configuration errors or warnings.

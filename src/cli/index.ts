import { readParams } from "./read-params";
import { generateOpenSCADFiles } from "./generate";
import { mkdir } from "fs/promises";
import { existsSync } from "fs";

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length < 1) {
    console.error("Usage: pnpm cli <params.json> [output-dir] [scale-factor]");
    process.exit(1);
  }
  
  const paramsFile = args[0];
  const outputDir = args[1] || "generated";
  const scaleFactor = args[2] ? parseFloat(args[2]) : 100;
  
  try {
    // Ensure output directory exists
    if (!existsSync(outputDir)) {
      await mkdir(outputDir, { recursive: true });
    }
    
    const config = await readParams(paramsFile);
    await generateOpenSCADFiles(config, outputDir, {
      scaleFactor,
    });
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

main();

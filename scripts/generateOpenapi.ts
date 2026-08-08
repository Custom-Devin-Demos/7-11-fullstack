import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import { openApiDocument } from "../docs/openapi.js";

/**
 * Validates `docs/openapi.ts` and writes it to `openapi.json`.
 *
 * With `--check` nothing is written: the script fails when the committed
 * `openapi.json` differs from the spec, which is how CI detects drift.
 */

const outputPath = path.resolve(process.cwd(), "openapi.json");

async function main(): Promise<void> {
  await SwaggerParser.validate(structuredClone(openApiDocument));

  const serialized = `${JSON.stringify(openApiDocument, null, 2)}\n`;
  const checkOnly = process.argv.includes("--check");

  if (checkOnly) {
    const committed = await readFile(outputPath, "utf8");
    if (committed !== serialized) {
      throw new Error(
        "openapi.json is out of date. Run `npm run openapi:generate`.",
      );
    }
    console.log("openapi.json is valid and up to date.");
    return;
  }

  await writeFile(outputPath, serialized, "utf8");
  console.log(`Wrote ${outputPath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

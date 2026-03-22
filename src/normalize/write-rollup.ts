import fs from "node:fs/promises";
import path from "node:path";
import { ROLLUP_JSON_PATH } from "../constants/artifacts.js";
import type { ContributorRollup } from "./types.js";

export async function writeRollupJson(
  rollup: ContributorRollup,
  filePath: string = ROLLUP_JSON_PATH,
): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(rollup, null, 2)}\n`, "utf8");
}

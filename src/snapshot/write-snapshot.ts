import fs from "node:fs/promises";
import path from "node:path";
import { SNAPSHOT_JSON_PATH } from "../constants/artifacts.js";
import type { Snapshot } from "./types.js";

export async function writeSnapshot(
  snapshot: Snapshot,
  filePath: string = SNAPSHOT_JSON_PATH,
): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  await fs.writeFile(filePath, json, "utf8");
}

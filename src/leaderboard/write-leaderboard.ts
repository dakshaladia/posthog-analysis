import fs from "node:fs/promises";
import path from "node:path";
import { LEADERBOARD_JSON_PATH } from "../constants/artifacts.js";
import type { LeaderboardPayload } from "./types.js";

export async function writeLeaderboardJson(
  payload: LeaderboardPayload,
  filePath: string = LEADERBOARD_JSON_PATH,
): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

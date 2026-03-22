/**
 * Category H — Validate submission artifacts (project.md).
 * - approach.txt: ≤300 characters (after trim; # lines are comments and ignored for the limit)
 * - timer.txt: warn if elapsed still empty (use --strict to exit non-zero)
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const approachPath = path.join(root, "submission", "approach.txt");
const timerPath = path.join(root, "submission", "timer.txt");
const MAX_APPROACH_CHARS = 300;

function stripCommentLines(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => !/^\s*#/.test(line))
    .join("\n")
    .trim();
}

function main(): void {
  const strict = process.argv.includes("--strict");

  if (!fs.existsSync(approachPath)) {
    console.error(`Missing ${approachPath}`);
    process.exitCode = 1;
    return;
  }

  const approachRaw = fs.readFileSync(approachPath, "utf8");
  const approach = stripCommentLines(approachRaw);
  if (approach.length === 0) {
    console.error("submission/approach.txt: no non-comment text (max 300 chars).");
    process.exitCode = 1;
    return;
  }

  const charCount = [...approach].length;
  if (charCount > MAX_APPROACH_CHARS) {
    console.error(
      `submission/approach.txt: ${charCount} characters (max ${MAX_APPROACH_CHARS}). Shorten before submitting.`,
    );
    process.exitCode = 1;
    return;
  }
  console.error(
    `submission:approach OK — ${charCount} character(s) (limit ${MAX_APPROACH_CHARS}).`,
  );

  if (!fs.existsSync(timerPath)) {
    console.error(`Missing ${timerPath}`);
    process.exitCode = 1;
    return;
  }

  const timer = fs.readFileSync(timerPath, "utf8");
  const elapsedMatch = timer.match(/^\s*elapsed:\s*(.*)$/im);
  const elapsedVal = elapsedMatch?.[1]?.trim() ?? "";
  const unfilled =
    elapsedVal === "" ||
    /^(todo|tbd|fill|n\/a|\?+)$/i.test(elapsedVal);

  if (unfilled) {
    const msg =
      "submission/timer.txt: fill in `elapsed:` with your timer result before final submit.";
    if (strict) {
      console.error(msg);
      process.exitCode = 1;
      return;
    }
    console.error(`WARN: ${msg}`);
  } else {
    console.error(`submission:timer OK — elapsed: ${elapsedVal}`);
  }
}

main();

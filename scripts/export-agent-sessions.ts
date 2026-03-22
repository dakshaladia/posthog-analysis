/**
 * Category H — Copy Cursor agent transcript JSONL files into submission/agent-sessions/
 * for assignment handoff (project.md: export of coding agent sessions).
 *
 * Resolution order:
 * 1) CURSOR_AGENT_TRANSCRIPTS_DIR if set
 * 2) ~/.cursor/projects/<cwd-derived-slugs>/agent-transcripts
 * 3) Scan ~/.cursor/projects/…/agent-transcripts for dirs containing .jsonl files
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const destDir = path.join(root, "submission", "agent-sessions");

function listJsonl(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".jsonl"))
    .map((f) => path.join(dir, f));
}

function candidateTranscriptDirs(cwd: string): string[] {
  const home = os.homedir();
  const rel = cwd.replace(/^\/+/, "").replace(/\//g, "-");
  const relHyphenUnderscore = rel.replace(/_/g, "-");
  const base = path.join(home, ".cursor", "projects");
  return [
    path.join(base, rel, "agent-transcripts"),
    path.join(base, relHyphenUnderscore, "agent-transcripts"),
    path.join(base, path.basename(cwd), "agent-transcripts"),
  ];
}

function scanProjectsForTranscripts(home: string): string | null {
  const projectsRoot = path.join(home, ".cursor", "projects");
  if (!fs.existsSync(projectsRoot)) return null;
  const cwdBase = path.basename(root).toLowerCase();
  for (const name of fs.readdirSync(projectsRoot)) {
    if (!name.toLowerCase().includes(cwdBase.replace(/_/g, "-"))) continue;
    const at = path.join(projectsRoot, name, "agent-transcripts");
    if (fs.existsSync(at) && listJsonl(at).length > 0) return at;
  }
  return null;
}

function resolveSourceDir(): string | null {
  const env = process.env.CURSOR_AGENT_TRANSCRIPTS_DIR?.trim();
  if (env) {
    return fs.existsSync(env) ? path.resolve(env) : null;
  }
  for (const c of candidateTranscriptDirs(root)) {
    if (fs.existsSync(c) && listJsonl(c).length > 0) return c;
  }
  return scanProjectsForTranscripts(os.homedir());
}

function main(): void {
  const sourceDir = resolveSourceDir();
  if (!sourceDir) {
    console.error(
      "export-agent-sessions: could not find agent-transcripts (.jsonl).",
    );
    console.error(
      "Set CURSOR_AGENT_TRANSCRIPTS_DIR to the folder that contains your *.jsonl exports",
      "(often ~/.cursor/projects/<project-folder>/agent-transcripts).",
    );
    process.exitCode = 1;
    return;
  }

  const files = listJsonl(sourceDir);
  if (files.length === 0) {
    console.error(`export-agent-sessions: no .jsonl in ${sourceDir}`);
    process.exitCode = 1;
    return;
  }

  fs.mkdirSync(destDir, { recursive: true });
  const lines: string[] = [
    `# Copied ${new Date().toISOString()}`,
    `# source: ${sourceDir}`,
    "",
  ];

  for (const src of files) {
    const base = path.basename(src);
    const dest = path.join(destDir, base);
    fs.copyFileSync(src, dest);
    const st = fs.statSync(src);
    lines.push(`${base}\tsize=${st.size}\tmtime=${st.mtime.toISOString()}`);
    console.error(`[export-agent-sessions] ${base}`);
  }

  fs.writeFileSync(path.join(destDir, "MANIFEST.txt"), `${lines.join("\n")}\n`, "utf8");
  console.error(
    `export-agent-sessions: wrote ${files.length} file(s) → ${destDir}`,
  );
}

main();

// Secret scanner used by the pre-commit hook, CI, and on the built bundle.
// Usage: node scripts/check-secrets.mjs            → scans git-staged files (or all tracked files in CI)
//        node scripts/check-secrets.mjs dist       → scans a directory recursively
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const PATTERNS = [
  ["Hugging Face token", /hf_[A-Za-z0-9]{30,}/],
  ["Kaggle API token", /KGAT_[A-Za-z0-9]{20,}/],
  ["Legacy kaggle.json key", /"key"\s*:\s*"[a-f0-9]{32}"/],
  ["Private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{36,}/],
  ["Vercel token", /vercel_[A-Za-z0-9]{24,}/i],
];

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const target = process.argv[2];
let files;
if (target) files = walk(target);
else {
  const cmd = process.env.CI ? "git ls-files" : "git diff --cached --name-only --diff-filter=ACM";
  files = execSync(cmd, { encoding: "utf8" }).split("\n").filter(Boolean);
}

const hits = [];
for (const f of files) {
  let text;
  try {
    if (statSync(f).size > 20_000_000) continue;
    text = readFileSync(f, "latin1");
  } catch {
    continue;
  }
  for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${f}: ${name}`);
}

if (hits.length) {
  console.error(`✖ Possible secrets found — commit blocked:\n  ${hits.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ secret scan clean (${files.length} files)`);

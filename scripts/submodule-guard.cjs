"use strict";

const { execFileSync } = require("node:child_process");
const path = require("node:path");

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function resolveCommit(cwd, ref) {
  return git(cwd, ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`]);
}

function submoduleChanges(cwd, base, head = "HEAD") {
  const before = resolveCommit(cwd, base);
  const after = resolveCommit(cwd, head);
  const diff = execFileSync("git", [
    "diff", "--raw", "-z", "--no-renames", "--no-abbrev", before, after, "--",
  ], { cwd, encoding: "utf8" });
  const fields = diff.split("\0");
  const changes = [];
  for (let index = 0; index < fields.length - 1; index += 2) {
    const [oldMode, newMode, , target] = fields[index].slice(1).split(" ");
    const file = fields[index + 1];
    if (oldMode === "160000" || newMode === "160000" || file === ".gitmodules") {
      changes.push({ file, gitlink: newMode === "160000", target });
    }
  }
  return changes;
}

function notesError(changes, body) {
  if (changes.length === 0) return null;
  const source = (body ?? "").replace(/<!--[\s\S]*?(?:-->|$)/g, "");
  const notes = [];
  let fence;
  let inSection = false;
  let found = false;
  for (const line of source.split(/\r?\n/)) {
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (delimiter && delimiter[1][0] === fence[0] &&
          delimiter[1].length >= fence.length && !delimiter[2].trim()) fence = undefined;
      continue;
    }
    if (delimiter) {
      fence = delimiter[1];
      continue;
    }
    const heading = /^ {0,3}(#{1,2})[ \t]+(.+?)\s*$/.exec(line);
    if (heading) {
      if (inSection) break;
      const title = heading[2].replace(/[ \t]+#+$/, "");
      inSection = heading[1] === "##" && /^submodule updates$/i.test(title);
      found ||= inSection;
    } else if (inSection) {
      notes.push(line);
    }
  }
  if (!found) {
    return "Submodule changes require a '## Submodule Updates' section.";
  }
  const section = notes.join("\n");
  const compact = section.replace(/[`*_>\-\s]/g, "");
  if (compact.length < 15 || /describe\s+why/i.test(section)) {
    return "Explain concretely what changed and why under '## Submodule Updates'.";
  }
  return null;
}

function verifyPointers(cwd, base) {
  const current = submoduleChanges(cwd, base).filter(({ gitlink }) => gitlink);
  if (current.length === 0) {
    console.log("No active changed gitlinks.");
    return;
  }
  const paths = current.map(({ file }) => file);
  git(cwd, ["--literal-pathspecs", "submodule", "sync", "--", ...paths]);
  git(cwd, ["--literal-pathspecs", "submodule", "update", "--init", "--", ...paths]);
  for (const { file, target } of current) {
    const actual = resolveCommit(path.join(cwd, file), "HEAD");
    if (actual !== target) {
      throw new Error(`${file}: expected ${target}, checked out ${actual}`);
    }
    console.log(`${file}: ${actual}`);
  }
}

if (require.main === module) {
  const cwd = process.cwd();
  const requestedBase = process.env.BASE_SHA;
  try {
    let base = requestedBase;
    if (process.env.GITHUB_EVENT_NAME === "push") {
      try {
        base = resolveCommit(cwd, requestedBase);
      } catch {
        base = "HEAD^";
      }
    }
    verifyPointers(cwd, base);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { submoduleChanges, notesError };

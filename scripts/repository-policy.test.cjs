"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { submoduleChanges, notesError } = require("./submodule-guard.cjs");

const root = path.resolve(__dirname, "..");

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), "zenith-policy-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  git(cwd, "init", "--quiet", "--initial-branch=main");
  git(cwd, "config", "user.name", "Policy test");
  git(cwd, "config", "user.email", "policy@example.invalid");
  return cwd;
}

test("Zenith no longer owns downstream release state or recovery", () => {
  for (const retired of [
    ".github/release-train.config.json",
    ".github/workflows/release-train.yml",
    ".github/workflows/nightly-release.yml",
    ".github/workflows/recover-bodhi-release.yml",
    ".github/workflows/release-policy.yml",
    "scripts/release-train-policy.cjs",
    "scripts/release-publication.cjs",
    "scripts/verify-bamboo-publication.cjs",
    "scripts/verify-bamboo-publication.py",
    "scripts/finalize-bodhi-release.cjs",
  ]) {
    assert.equal(existsSync(path.join(root, retired)), false, `${retired} must remain retired`);
  }
});

test("wrapper workflows only check source and cannot dispatch or publish", () => {
  const workflows = path.join(root, ".github/workflows");
  const files = readdirSync(workflows).filter((file) => /\.ya?ml$/.test(file));
  assert.ok(files.includes("submodule-guard.yml"), "Preserve source pointer validation");
  for (const file of files) {
    const body = readFileSync(path.join(workflows, file), "utf8");
    assert.match(body, /\bcontents:\s*read\b/, `${file} must be read-only`);
    assert.doesNotMatch(body, /:\s*write\b/, `${file} must not have write permissions`);
    assert.doesNotMatch(body, /workflow_dispatch:|schedule:|RELEASE_ORCHESTRATOR_TOKEN/, `${file} must not be a publisher entrypoint`);
    assert.doesNotMatch(body, /gh\s+(?:workflow\s+run|release\s+)|git\s+(?:push|commit)\b/, `${file} must not orchestrate releases or write versions`);
  }
});

test("repository policy runs for every wrapper pull request without repeating on Main", () => {
  const policy = readFileSync(path.join(root, ".github/workflows/repository-policy.yml"), "utf8");
  assert.doesNotMatch(policy, /^  push:/m, "Main must not repeat feature policy tests");
  const pullRequest = policy.match(/^  pull_request:\n([\s\S]*?)^permissions:/m)?.[1];
  assert.ok(pullRequest, "Wrapper pull requests must run repository policy");
  assert.doesNotMatch(pullRequest, /^\s+paths(?:-ignore)?:/m, "Path filters can bypass the source policy");
});

test("internal planning and audit prose belongs outside the wrapper source tree", () => {
  const operationalDocuments = new Set([
    ".github/pull_request_template.md",
    "AGENTS.md",
    "CLAUDE.md",
    "README.md",
    "README.zh-CN.md",
    "docs/ci-workflow-audit.md",
    "docs/delivery-workflow.md",
  ]);
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
  const unexpected = tracked.split("\0")
    .filter((file) => /\.(?:md|mdx|markdown|rst|adoc|asciidoc|org|wiki|txt)$/i.test(file))
    .filter((file) => !operationalDocuments.has(file))
    .sort();
  assert.deepEqual(unexpected, [], "Capture current behavior in executable source and future work in Issues");
});

test("current playbook and READMEs point to repository-owned publishers", () => {
  for (const file of ["AGENTS.md", "README.md", "README.zh-CN.md"]) {
    const body = readFileSync(path.join(root, file), "utf8");
    assert.match(body, /bigduu\/Bodhi-AI\/blob\/main\/docs\/releasing\.md/, `${file} must link Bodhi's playbook`);
    assert.doesNotMatch(body, /\]\([^)]*(?:release-train|nightly-release|recover-bodhi-release|release-policy)/, `${file} must not link a retired release authority`);
  }
});

test("the release playbook links the shared release notes contract", () => {
  const playbook = readFileSync(path.join(root, "AGENTS.md"), "utf8").split("## Release Playbook")[1];
  const workflow = readFileSync(path.join(root, "docs/delivery-workflow.md"), "utf8");
  assert.match(playbook, /\]\(docs\/delivery-workflow\.md#release-notes\)/);
  assert.match(workflow, /^## Release notes$/m);
});

test("changed gitlinks include additions, removals, updates and literal names", (t) => {
  const cwd = fixture(t);
  const original = "a".repeat(40);
  const updated = "b".repeat(40);
  const link = (file, target) => git(cwd, "update-index", "--add", "--cacheinfo", `160000,${target},${file}`);
  link("jiandu", original);
  link("lotus-next", original);
  link("removed link", original);
  git(cwd, "commit", "--quiet", "-m", "Before");
  link("jiandu", updated);
  link("lotus-next", updated);
  link("new module\twith spaces", updated);
  git(cwd, "update-index", "--force-remove", "--", "removed link");
  writeFileSync(path.join(cwd, ".gitmodules"), "");
  writeFileSync(path.join(cwd, "other.js"), "source\n");
  git(cwd, "add", ".gitmodules", "other.js");
  git(cwd, "commit", "--quiet", "-m", "After");
  assert.deepEqual(submoduleChanges(cwd, "HEAD^"), [
    { file: ".gitmodules", gitlink: false, target: git(cwd, "rev-parse", "HEAD:.gitmodules") },
    { file: "jiandu", gitlink: true, target: updated },
    { file: "lotus-next", gitlink: true, target: updated },
    { file: "new module\twith spaces", gitlink: true, target: updated },
    { file: "removed link", gitlink: false, target: "0".repeat(40) },
  ]);
  assert.deepEqual(submoduleChanges(cwd, "HEAD"), []);
  assert.throws(() => submoduleChanges(cwd, "missing-ref"));
});

test("a base-branch pointer update does not require notes for an ordinary PR", (t) => {
  const cwd = fixture(t);
  const first = "a".repeat(40);
  const next = "b".repeat(40);
  const link = (target) => git(cwd, "update-index", "--add", "--cacheinfo", `160000,${target},bamboo`);
  link(first);
  git(cwd, "commit", "--quiet", "-m", "Fork point");
  git(cwd, "checkout", "--quiet", "-b", "feature");
  writeFileSync(path.join(cwd, "README.md"), "Ordinary change");
  git(cwd, "add", "README.md");
  git(cwd, "commit", "--quiet", "-m", "Ordinary PR");
  git(cwd, "checkout", "--quiet", "main");
  link(next);
  git(cwd, "commit", "--quiet", "-m", "Base advances gitlink");
  const base = git(cwd, "rev-parse", "HEAD");
  git(cwd, "merge", "--quiet", "--no-ff", "-m", "GitHub PR checkout", "feature");
  assert.deepEqual(submoduleChanges(cwd, base), []);
  assert.equal(notesError(submoduleChanges(cwd, base), null), null);
  assert.ok(notesError(submoduleChanges(cwd, base, "feature"), null));
});

test("the pointer workflow verifies a real checkout at the recorded commit", (t) => {
  const upstream = fixture(t);
  writeFileSync(path.join(upstream, "version"), "one");
  git(upstream, "add", ".");
  git(upstream, "commit", "--quiet", "-m", "Original library");

  const wrapper = fixture(t);
  const modulePath = "fixture module";
  git(wrapper, "-c", "protocol.file.allow=always", "submodule", "add",
    "--quiet", "--", upstream, modulePath);
  git(wrapper, "commit", "--quiet", "-m", "Initial gitlink");
  const base = git(wrapper, "rev-parse", "HEAD");
  const before = git(path.join(wrapper, modulePath), "rev-parse", "HEAD");

  writeFileSync(path.join(upstream, "version"), "two");
  git(upstream, "commit", "--quiet", "-am", "Next library");
  const target = git(upstream, "rev-parse", "HEAD");
  git(wrapper, "update-index", "--cacheinfo", `160000,${target},${modulePath}`);
  git(wrapper, "commit", "--quiet", "-m", "Advance gitlink");
  assert.equal(git(path.join(wrapper, modulePath), "rev-parse", "HEAD"), before);

  const output = execFileSync(process.execPath, [path.join(__dirname, "submodule-guard.cjs")], {
    cwd: wrapper,
    encoding: "utf8",
    env: { ...process.env, BASE_SHA: base, GITHUB_EVENT_NAME: "pull_request", GIT_ALLOW_PROTOCOL: "file" },
  });
  assert.equal(git(path.join(wrapper, modulePath), "rev-parse", "HEAD"), target);
  assert.ok(output.includes(target));
});

test("submodule notes require real heading and content on the changed paths", () => {
  const changes = [{ file: "jiandu" }];
  assert.equal(notesError([], null), null);
  for (const body of [
    null,
    "## Submodule Updates\n<!-- comment with a long explanation -->",
    "## Submodule Updates\n- n/a\n\n## Summary\nOther explanation is lengthy\n",
    "<!-- ## Submodule Updates\nAn explanation in an HTML comment -->",
    "```md\n## Submodule Updates\nAn explanation inside a code example.\n```",
    "## Submodule Updates for another checkout\nA credible explanation unrelated to this PR.",
  ]) assert.ok(notesError(changes, body));
  assert.equal(notesError(changes,
    "## Summary\r\nUpdate accepted inputs.\r\n## Submodule Updates ##\r\n- Pin Jiandu at the protected source revision."),
  null);
});

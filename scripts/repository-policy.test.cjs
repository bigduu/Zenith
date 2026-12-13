"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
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

function ownership(cwd, revision) {
  const json = execFileSync("ruby", [path.join(__dirname, "workflow-ownership.rb"), revision], {
    cwd, encoding: "utf8",
  });
  return JSON.parse(json);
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

test("wrapper workflows are read-only and own source validation", () => {
  const { workflows } = ownership(root, "--worktree");
  assert.deepEqual(workflows.map(({ owner, status }) => ({ owner, status })), [
    { owner: "wrapper-source-policy", status: "configured" },
    { owner: "wrapper-gitlink-validation", status: "configured" },
  ]);
  for (const { path: file } of workflows) {
    const body = readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(body, /RELEASE_ORCHESTRATOR_TOKEN|gh\s+(?:workflow\s+run|release\s+)|git\s+(?:push|commit)\b/,
      `${file} must not orchestrate releases or write versions`);
  }
});

test("main ruleset selects the three main PR checks from GitHub Actions", () => {
  const config = JSON.parse(readFileSync(path.join(root, ".github/main-ruleset.json"), "utf8"));
  assert.equal(config.target, "branch");
  assert.equal(config.enforcement, "active");
  assert.deepEqual(config.conditions, { ref_name: { include: ["refs/heads/main"], exclude: [] } });
  assert.deepEqual(config.bypass_actors, []);
  assert.deepEqual(config.rules.map(rule => rule.type).sort(), ["pull_request", "required_status_checks"]);
  const { pull_request: pr, required_status_checks: checks } =
    Object.fromEntries(config.rules.map(rule => [rule.type, rule.parameters]));
  assert.equal(pr.required_approving_review_count, 0);
  assert.equal(pr.required_review_thread_resolution, true);
  const { workflows } = ownership(root, "--worktree");
  const names = workflows.flatMap(workflow => Object.values(workflow.jobs)).sort();
  assert.deepEqual(names, [
    "Require Submodule Notes (PR)", "Validate Repository Policy", "Validate Submodule Pointers",
  ]);
  assert.equal(checks.strict_required_status_checks_policy, true);
  assert.deepEqual(checks.required_status_checks, names.map(context => ({ context, integration_id: 15368 })));
});

test("workflow evidence reports its source and flags a missing or different workflow", (t) => {
  const cwd = fixture(t);
  mkdirSync(path.join(cwd, ".github/workflows"), { recursive: true });
  writeFileSync(path.join(cwd, ".github/workflows/repository-policy.yml"), [
    "name: Changed role",
    "on: [workflow_dispatch]",
    "permissions: write-all",
    "jobs: {validate: {name: Publish}}",
    "",
  ].join("\n"));
  git(cwd, "add", ".");
  git(cwd, "commit", "--quiet", "-m", "Workflow fixture");
  const result = ownership(cwd, "HEAD");
  assert.deepEqual(result.source, {
    kind: "git", commit: git(cwd, "rev-parse", "HEAD"), tree: git(cwd, "rev-parse", "HEAD^{tree}"),
  });
  assert.deepEqual(result.workflows.map(({ owner, status }) => ({ owner, status })), [
    { owner: null, status: "unclassified" },
    { owner: null, status: "missing" },
  ]);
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

  git(wrapper, "update-index", "--cacheinfo", `160000,${"f".repeat(40)},${modulePath}`);
  git(wrapper, "commit", "--quiet", "-m", "Reference a nonexistent upstream revision");
  assert.throws(() => execFileSync(process.execPath, [path.join(__dirname, "submodule-guard.cjs")], {
    cwd: wrapper,
    stdio: "pipe",
    env: { ...process.env, BASE_SHA: base, GITHUB_EVENT_NAME: "pull_request", GIT_ALLOW_PROTOCOL: "file" },
  }), error => error.status === 1 && error.stderr.toString().includes("submodule update"));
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

const operationalDocuments = new Set([
  ".github/pull_request_template.md",
  "AGENTS.md",
  "README.md",
  "README.zh-CN.md",
  "docs/delivery-workflow.md",
]);
const contextLimits = new Map([
  ["AGENTS.md", 256],
  ["docs/delivery-workflow.md", 512],
]);

function contextViolations(cwd) {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd, encoding: "utf8" }).split("\0");
  const violations = tracked
    .filter((file) => /\.(?:md|mdx|mdc|markdown|rst|adoc|asciidoc|org|wiki|txt|rules)$/i.test(file) ||
      /(?:^|\/)(?:\.cursor(?:\/|$)|\.cursorrules$|\.agents\/skills\/|\.agent\/workflows\/|\.claude\/(?:rules|skills)\/|\.codex\/(?:rules|skills)\/)/i.test(file))
    .filter((file) => !operationalDocuments.has(file));
  for (const [file, limit] of contextLimits) {
    const metadata = lstatSync(path.join(cwd, file), { throwIfNoEntry: false });
    if (!tracked.includes(file) || !metadata?.isFile() || metadata.size > limit) {
      violations.push(`${file} must be a tracked file of at most ${limit} bytes`);
    }
  }
  return violations.sort();
}

test("repository context fits the measured policy and source admissions", () => {
  assert.deepEqual(contextViolations(root), [],
    "Capture implemented behavior in executable source and future work in Issues");
});

test("agent context budgets count UTF-8 and reject alternate rule and skill files", (t) => {
  const cwd = fixture(t);
  mkdirSync(path.join(cwd, ".agents/skills/extra"), { recursive: true });
  mkdirSync(path.join(cwd, "docs"), { recursive: true });
  writeFileSync(path.join(cwd, "AGENTS.md"), "界".repeat(86));
  writeFileSync(path.join(cwd, "docs/delivery-workflow.md"), "Delivery links");
  writeFileSync(path.join(cwd, ".agents/skills/extra/SKILL.md"), "Extra instructions");
  writeFileSync(path.join(cwd, ".cursorrules"), "Extra instructions");
  writeFileSync(path.join(cwd, "CLAUDE.md"), "Extra instructions");
  git(cwd, "add", ".");
  assert.deepEqual(contextViolations(cwd), [
    ".agents/skills/extra/SKILL.md",
    ".cursorrules",
    "AGENTS.md must be a tracked file of at most 256 bytes",
    "CLAUDE.md",
  ]);
});

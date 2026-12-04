"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, readdirSync, readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");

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

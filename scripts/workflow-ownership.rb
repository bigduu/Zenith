#!/usr/bin/env ruby
# frozen_string_literal: true

require "json"
require "open3"
require "yaml"

WORKFLOWS = ".github/workflows".freeze
EXPECTED = {
  "repository-policy.yml" => {
    owner: "wrapper-source-policy",
    events: { "pull_request" => { "branches" => ["main"] } },
    jobs: { "validate" => ["node --test scripts/repository-policy.test.cjs"] }
  },
  "submodule-guard.yml" => {
    owner: "wrapper-gitlink-validation",
    events: {
      "push" => { "branches" => ["main"] },
      "pull_request" => {
        "branches" => ["main"],
        "types" => %w[opened synchronize reopened edited]
      }
    },
    jobs: {
      "validate-submodule-pointers" => ["node scripts/submodule-guard.cjs"],
      "require-submodule-notes" => ["actions/github-script", "./scripts/submodule-guard.cjs"]
    }
  }
}.freeze

def git(*args)
  output, error, status = Open3.capture3("git", *args)
  abort(error) unless status.success?
  output
end

def read_only?(permissions)
  permissions == "read-all" ||
    (permissions.is_a?(Hash) && permissions.fetch("contents", nil) == "read" &&
      permissions.values.all? { |level| %w[read none].include?(level) })
end

def describe(path, data)
  source = YAML.safe_load(data)
  raise ArgumentError, "expected a workflow mapping" unless source.is_a?(Hash)

  # Psych interprets the plain YAML key "on" using YAML 1.1 boolean rules.
  raw_events = source.fetch("on") { source.fetch(true, nil) }
  events = case raw_events
           when Hash then raw_events
           when Array then raw_events.to_h { |event| [event, nil] }
           when String then { raw_events => nil }
           else {}
           end
  jobs = source.fetch("jobs", {})
  permissions = source.fetch("permissions", {})
  expected = EXPECTED[File.basename(path)]
  local_jobs = jobs.values.all? do |job|
    job.is_a?(Hash) && !job.key?("uses") &&
      (!job.key?("permissions") || read_only?(job["permissions"]))
  end
  entrypoints = jobs.transform_values do |job|
    job.is_a?(Hash) ? job.fetch("steps", []).flat_map { |step|
      [step["uses"], step["run"], step.fetch("with", {})["script"]].compact
    } : []
  end
  matches = expected && read_only?(permissions) && local_jobs &&
    expected[:events] == events && expected[:jobs].keys.sort == jobs.keys.sort &&
    expected[:jobs].all? { |job, markers| markers.all? { |marker|
      entrypoints[job].any? { |entrypoint| entrypoint.include?(marker) }
    } }
  {
    path: path,
    name: source["name"],
    owner: matches ? expected[:owner] : nil,
    status: matches ? "configured" : "unclassified",
    events: events,
    jobs: jobs.transform_values { |job| job.is_a?(Hash) ? job["name"] : nil },
    permissions: permissions
  }
rescue Psych::Exception, ArgumentError, NoMethodError => error
  { path: path, owner: nil, status: "invalid", error: error.message }
end

query = ARGV.fetch(0, "HEAD")
abort("usage: workflow-ownership.rb [REF|--worktree]") if ARGV.length > 1
worktree = query == "--worktree"
commit = git("rev-parse", "--verify", "--end-of-options", "#{worktree ? 'HEAD' : query}^{commit}").strip
origin = { kind: worktree ? "worktree" : "git", commit: commit }
origin[:tree] = git("rev-parse", "#{commit}^{tree}").strip unless worktree

files = if worktree
          Dir.glob("#{WORKFLOWS}/*.{yml,yaml}").select { |file| File.file?(file) }
        else
          git("ls-tree", "-rz", "--name-only", commit, "--", WORKFLOWS)
            .split("\0").select { |file| file.match?(%r{\A#{WORKFLOWS}/[^/]+\.ya?ml\z}) }
        end
paths = files | EXPECTED.keys.map { |name| "#{WORKFLOWS}/#{name}" }
workflows = paths.sort.map do |file|
  if files.include?(file)
    describe(file, worktree ? File.read(file) : git("show", "#{commit}:#{file}"))
  else
    { path: file, owner: nil, status: "missing" }
  end
end
puts JSON.pretty_generate(source: origin, workflows: workflows)

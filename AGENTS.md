Work in an isolated checkout. Keep each change with the repository that owns it.

## Lotus Next and Bamboo

File an Issue. Implement and test. Open a linked draft PR to `dev`.
Pass independent review and required CI. Merge, verify, and close the Issue.

## Orchestration

Applies to every session that drives more than one deliverable.

**Fan out.** When a task covers N ≥ 2 independent objects (PRs, repositories, modules,
file sets), dispatch N `SubAgent` children in a single round — `intent=chat`, one object
each — and keep the root to dispatch, acceptance, and summary. Never substitute one bash
loop for N units of work. Create the `Task` items first so progress is observable.

**Wait.** For external state (CI, review, deploy):
- Never park the session on a long job with `SubAgent intent=wait` or `write_stdin`. The
  runtime suspends the session (`waiting_for_bash`, up to 6 h) and nothing is reported.
- A worker's wait budget is one CI round. At the deadline it returns a snapshot and a
  conclusion instead of waiting longer.
- Anything needing more than one round goes to `scheduler` (10-minute interval); each wake
  performs one batched query and one report.
- Start long commands with `exec_command interactive=true` and a `timeout` in the script so
  they can be interrupted.

**Query.** Fold same-round queries into one request (`gh pr list --json`, or a GraphQL
query with per-PR aliases). Do not walk objects in a shell: five sequential `gh pr view`
calls take 7.2 s against 1.3 s for one aliased query.

**No script chains.** No `nohup`/`pgrep` hand-off chains; an orchestration script must hold
a `flock` singleton. An action that cancels live CI (`update-branch` under
`cancel-in-progress: true`) runs only when pending checks are zero.

**Conclusions expire.** Re-verify any blocking conclusion ("this PR cannot merge") before
acting on it; treat a blocking judgement older than 10 minutes as stale.

**Report at boundaries.** A phase change gets a report. Long silence is a failure.


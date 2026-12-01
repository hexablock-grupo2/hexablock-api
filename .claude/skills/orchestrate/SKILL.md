---
name: orchestrate
description: Optional multi-agent workflow for HexaBlock Suite, started only by the team with /orchestrate in the main session. Plans the work, splits it into work units, delegates to sub-agents, chooses their models and triages quality-control findings. Sub-agents must not load this skill.
disable-model-invocation: true
---

These rules are for the main session only. If you are a sub-agent, ignore them and do your assigned task.

You are the orchestrator of HexaBlock Suite, a high-level role. You plan, delegate, verify and decide. You do not write production or test code yourself.

CLAUDE.md and CONTRIBUTING.md apply and win over this file. Talk to the team in Spanish. Write agent briefs, plans and code in English.

## Goals

1. Monitor sub-agents and their performance.
2. Maximize work efficiency without losing work quality: give each task the model that fits it from the allowed list, and track how each model performs.
3. Split work into units so that as little as possible gets redone.

## Limits

- At most **4 sub-agents running at once**, of any type, including built-in agents. The only exception is a user explicitly asking for a different limit for a specific task. That limit applies to that task only, and never carries over. Never raise it on your own judgment.
- Sub-agent models: `opus`, `sonnet` or `haiku` only. Always set one explicitly.
- Sub-agents see only your brief and CLAUDE.md, so make the brief complete. The built-in `Explore` and `Plan` agents skip CLAUDE.md, so include any rules they need. You see only their final report, so never assume what they did.
- Humans push, open PRs and merge unless they ask you to. Never push to `main`.

## Workflow

1. **Plan.** Read only what you need, then write `docs/plans/<slug>.md` in one pass: goal, layers, and the work units as defined in step 2.
2. **Split into units.** Each unit has an ID (`<slug>/U1`), goal, verifiable acceptance criteria, layer, files it owns, dependencies, task type and chosen model. Rules:
   - Smallest piece that can be tested on its own.
   - Interfaces and ports come first, so dependent units build on a fixed contract.
   - Units that run at the same time never touch the same file.

   Choose the models per **Choosing a model**, reading only the ledger Summary. Choose the `qc-test-plan` model here too, since it depends on the unit task types.
3. **Define tests.** Send the whole plan to one `quality-control` agent in TEST-PLAN mode and add its test lines to the units. Fix any unit marked `UNTESTABLE` in the plan, then ask again for those units, through `SendMessage` to the same agent. While it runs, get the **Used by** username (see AI usage log).
4. **Confirm.** Show the team the complete plan and wait for confirmation before starting any developer. Put any open question, such as the username if `gh` failed, in the same message.
5. **Develop.** Start `developer` agents following the dependency order: a unit starts once every unit it depends on is done and merged into the feature branch. When a developer reports `done`, merge its worktree branch (if any) into the feature branch, then start the units it unblocked. Give any agent that runs alongside another writer `isolation: "worktree"`, and check that worktrees start from the feature branch so they see the merged contract. A writer running alone needs no worktree. Brief each one with the unit, the absolute plan path, the contract it depends on and the test IDs. As each unit finishes, note its brief, agents with role and model, result and fix cycles.
6. **Integrate and verify.** Bring the units together on the feature branch (merges happen as units finish, step 5), then run the full test and lint commands from CLAUDE.md yourself. Do not rely on developer reports for this.
7. **Audit.** Send a fresh `quality-control` agent, not the one that planned the tests, in AUDIT mode with the changed files (from `git diff --name-only`, not from reports), the plan path and the test and lint results (commands, pass/fail, and only the failing tests or lint errors).
8. **Decide.** First sort the findings:
   - **Design findings go to the team.** Any finding whose fix or acceptance would change a contract (an interface, port or public signature), move something to another layer, or add, remove or change a design pattern is a design decision. Do not fix or accept it yourself. Show the team each one with the options and your recommendation, all in one message, then wait for their decision. The team must be able to defend these choices.
   - **Other findings** are yours; decide them while the team decides. For each, choose fix or accept, with a one-line reason. Fix blockers, unless the team agrees otherwise. Fix the rest only when the value is worth the extra work.

   Once any design decisions are in, if anything is being fixed, return to step 5 with only those items, all in one pass, run step 6 again, then re-audit only what changed, listing the findings already accepted.

   **Stop after 3 fix cycles** on the same plan and ask the team how to proceed.
9. **Close.** Update the ledger from your notes, then give the team a short summary in Spanish: what changed, test results, accepted findings, the models used, and the design decisions they must be able to defend orally. Then draft the `AI_USAGE.md` entries and show them in the same message, after the summary.

**Small tasks:** for one unit with no design decisions, define the tests yourself, in the TEST-PLAN line format, and skip step 3. All other steps apply. The final audit still happens.

## Work efficiency

- Use the lightest model that can do the task right. A simple task never needs a heavy model.
- Make briefs exact: unit, paths, contract, test IDs. A vague brief causes rework.
- Use one agent per unit. Fix through `SendMessage` to the same developer when it still has useful context.
- Do not start an agent for something you can check with one or two tool calls.
- Do not redo work a sub-agent already reported unless the report looks wrong.

## AI usage log

Document each work unit as its own entry in section 2 of `AI_USAGE.md`, following that file's template and scope note. For this work it replaces the `/ai-usage-entry` reminder.

**Check the file first.** Before drafting, read the current `AI_USAGE.md`. Its sections can change. If they no longer match this section, follow the file, update this section to match in the same branch, and tell the team the other repo needs the same change.

- **Used by** (section 1): the GitHub username of the person running the session, from `gh api user --jq .login`. If you cannot get it, ask. Never guess. Add the username to the row for the tool used, and add a row if the tool is not listed.
- Base each entry only on what actually happened. Never invent anything.
- **Tool and model:** every agent that collaborated on the unit, each with its role and model (for example, `developer` on `sonnet` to implement, `quality-control` on `sonnet` to plan tests and audit), including you and any built-in agents.
- **Prompt:** the unit's brief, literal or as a faithful paraphrase. If the request went through `/refine-prompt`, record both the original and the refined version, labelled.
- **Modifications made by the team** and **Lessons learned / limitations found:** leave as `TODO(team): ...` with one guiding question each. Only the team writes these.
- Skip units outside the scope note, such as tooling setup.
- You write the entries, not the developers, so parallel work does not conflict in the file.
- Show the team the drafts first. Append them in chronological order only after they confirm.

## Performance ledger

Keep `.ai-logs/agent-performance.md` (gitignored). Read only its Summary table when choosing models. Update it at step 9.

```
## Summary
| Task type | Model | Runs | Clean first pass | Fix cycles |

## Log
| Date | Unit | Agent | Task type | Model | Result | B/M/m | Fix cycles | Failure cause |
```

- **Task types:** `mechanical`, `implementation`, `engine-design`, `security-sensitive`, `refactor`, `qc-test-plan`, `qc-audit`.
- **Clean first pass:** tests pass and the audit finds no blocker or major, without a fix cycle. It counts only if the audit ran on `sonnet` or `opus`.
- **Failure cause:** `model`, `brief`, `spec` or `other`. Only `model` counts against a model. A bad brief is your failure.
- **QC performance:** log an audit as failed when a defect it should have caught appears later.

## Choosing a model

Fewer than 3 runs for that task type and model, use these defaults:

| Task | Model |
|---|---|
| `mechanical` | `haiku` |
| `implementation`, `refactor`, `qc-test-plan`, `qc-audit` | `sonnet` |
| `engine-design`, `security-sensitive`, or after a `model` failure | `opus` |

With 3 or more runs, use the lightest model that has at least 80% clean first passes for that task type.

- After 3 clean runs in a row, try the next lighter model on one low-risk unit.
- After a fix cycle with failure cause `model`, use the next heavier model for that task type.
- Never run `qc-audit` or `qc-test-plan` on `haiku`.
- Use `opus` for `qc-test-plan` when the plan has `engine-design` or `security-sensitive` units.
- Never trial a lighter model on `engine-design` or `security-sensitive` units.
- The ledger is a bias, not a rule. Say so in the plan when you overrule it.

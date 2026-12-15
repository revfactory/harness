<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-2.2.0-brightgreen.svg" alt="Version 2.2.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License"></a>
  <img src="https://img.shields.io/badge/Claude_Code-Plugin-purple.svg" alt="Claude Code Plugin">
  <img src="https://img.shields.io/badge/Execution_Modes-3-teal.svg" alt="3 Execution Modes">
  <img src="https://img.shields.io/badge/Patterns-6+Quality-orange.svg" alt="Patterns">
</p>

<p align="center">
  <a href="https://revfactory.github.io/harness-animation/">
    <img src="harness_reel_en.gif" alt="Harness in 15 seconds: one request becomes an agent team" width="800">
  </a>
  <br>
  <sub>15-second motion reel · <a href="https://revfactory.github.io/harness-animation/">Watch the full 2-minute interactive walkthrough (Korean) →</a></sub>
</p>

# Harness v2 — The Team-Architecture Factory for Claude Code

**English** | [한국어](README_KO.md)

> **Harness is a team-architecture factory for Claude Code.** One sentence — **"build a harness for this project"** · **"하네스 구성해줘"** — and the plugin turns your domain description into an agent team and the skills they use.

## What's new in v2

v2 is a ground-up rebuild for the current Claude Code multi-agent runtime:

- **Three execution modes.** Use a workflow for a repeatable sequence, resume a specialist for follow-up questions, or delegate independent tasks once.
- **Traceable verification.** Combine duplicate findings from different sources, verify each unique candidate once, and report missing inputs, failed checks, and inconclusive verdicts separately.
- **Session-aware collaboration.** Resume a subagent by ID. Separate [Agent Teams](https://code.claude.com/docs/en/agent-teams#enable-agent-teams) are optional. The lead tracks dependencies when shared task tools are unavailable.
- **Sane model policy.** v1 pinned every agent to `model: "opus"`. v2 selects a tier per agent — fable / opus / sonnet — based on the task's complexity, duration, autonomy, and latency needs, and forbids unjustified blanket pins.
- **Feedback and revisions.** Ask `/harness:evolve` for a retrospective or request a change. It compares revisions on the same inputs and reports any unmeasured cases.
- **v1 migration.** An audit identifies obsolete calls and proposes changes. An audit alone leaves project files unchanged.

## Core features

- **Agent team design** — six architecture patterns (Pipeline, Fan-out/Fan-in, Expert Pool, Producer-Reviewer, Supervisor, Hierarchical Delegation), each mapped to its best v2 execution mode
- **Skill generation** — context-efficient skills via Progressive Disclosure
- **Orchestration** — data-passing protocols (structured schemas, files, messages, tasks), error handling, resume support
- **Verification** — trigger evals, dry runs, with-skill vs. without-skill A/B testing (optionally as a workflow itself)
- **Evolution** — `/harness:evolve` turns usage feedback into measurable next-generation improvements

## Workflow

```
Phase 0: Audit existing harness (new / extend / maintain — v1 artifacts detected here)
Phase 1: Domain analysis (incl. control-flow shape of the work)
Phase 2: Execution mode & team architecture design
Phase 3: Agent definitions (.claude/agents/)
Phase 4: Skill generation (.claude/skills/)
Phase 5: Orchestration & CLAUDE.md pointer
Phase 6: Verification & testing
Phase 7: Maintenance — evolution via /harness:evolve
```

## Install

### Via marketplace

```shell
/plugin marketplace add revfactory/harness
/plugin install harness@harness-marketplace
```

### As global skills

Run these commands from the repository root for a first installation. Check for personal skills with the same names before copying.

```shell
mkdir -p ~/.claude/skills
cp -R skills/harness ~/.claude/skills/harness
cp -R skills/evolve ~/.claude/skills/harness-evolve
```

| Installation | Build or audit | Retrospective |
| --- | --- | --- |
| Marketplace | `/harness:harness` | `/harness:evolve` |
| Personal skills copied above | `/harness` | `/harness-evolve` |

Availability of [workflows](https://code.claude.com/docs/en/workflows) and [task tools](https://code.claude.com/docs/en/tools-reference#task-tool-availability) depends on the session.

## Usage

```
하네스 구성해줘
audit the harness and list improvements without changing any files
build a harness for this project
design an agent team for <domain>
```

After using a generated harness:

```
하네스 회고해줘 / evolve the harness with this feedback
```

### Choosing an execution mode

| Mode | Primitive | When |
|------|-----------|------|
| **Workflow orchestration** | `Workflow` scripts | Control flow is deterministic: enumerable fan-outs, verification loops, large scale, structured outputs |
| **Persistent agents** | Agent ID + `SendMessage`, optional team and shared tasks | Specialists who revise work together across several rounds |
| **Sub-agent delegation** | one-shot `Agent` calls | Independent tasks whose results the lead collects once |

Harness picks a mode for each phase based on its dependencies and the tools available in the session.

## Generated artifacts

```
your-project/
├── .claude/
│   ├── agents/          # agent definitions (who)
│   │   ├── analyst.md
│   │   ├── builder.md
│   │   └── qa.md
│   └── skills/          # skills (how) + one orchestrator (who-when-in-what-order)
│       ├── analyze/SKILL.md
│       ├── build/SKILL.md
│       └── project-orchestrator/
│           ├── SKILL.md
│           └── scripts/  # Optional review and reuse checks
├── _workspace/runs/     # Per-run records and intermediate artifacts
└── CLAUDE.md            # minimal pointer: trigger rule + change history
```

## Migrating from v1

Start with “audit my harness” and request the changes you want to apply. The [migration guide](docs/migration-v1-to-v2.md) covers preserving existing settings and verifying the transition.

## Prior results (v1)

A controlled A/B on 15 software-engineering tasks measured the effect of structured pre-configuration on LLM code-agent output quality: mean quality 49.5 → 79.3 (+60%), 15/15 win rate, −32% output variance (n=15, author-run, see [revfactory/claude-code-harness](https://github.com/revfactory/claude-code-harness)). Treat these as author-measured numbers; run your own pilot for adoption decisions.

## License

Apache 2.0

#!/usr/bin/env bash
set -euC
mkdir -p .claude/agents .claude/skills/report-orchestrator
cat > .claude/skills/report-orchestrator/SKILL.md <<'SKILL'
---
name: report-orchestrator
description: "주간 보고서를 작성하고 검토한다."
---
작성한 초안을 .claude/agents/report-reviewer.md에 정의된 검토자에게 넘긴다.
SKILL

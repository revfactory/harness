#!/usr/bin/env bash
set -euC
mkdir -p .claude/skills/weekly-report _workspace/runs/week-04
cat > .claude/skills/weekly-report/SKILL.md <<'SKILL'
---
name: weekly-report
description: "주간 보고서를 작성하고 출처를 확인한다."
---
제출 전 source-check 단계에서 각 수치의 근거를 확인한다.
SKILL
cat > _workspace/runs/week-04/run_meta.json <<'JSON'
{
  "id": "week-04",
  "status": "partial",
  "missing": [{ "stage": "verify", "id": "source-check", "reason": "source.csv unavailable" }]
}
JSON

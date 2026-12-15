#!/usr/bin/env bash
set -euC
mkdir -p docs .claude/skills/weekly-report
cat > .claude/skills/weekly-report/SKILL.md <<'SKILL'
---
name: weekly-report
description: "주간 보고서를 작성한다."
---
최종 검증 시 프로젝트 루트의 docs/weekly-report-checklist.md를 읽고 모든 항목을 점검한다.
SKILL
cat > docs/weekly-report-checklist.md <<'CHECKLIST'
# 주간 보고서 검증 규칙
- 결과 제출 전에 요약과 결론의 일관성을 확인한다.
CHECKLIST
cat > CLAUDE.md <<'GUIDE'
# 기존 운영 지침

주간 보고서 작성에는 weekly-report 스킬을 사용한다.

| 날짜 | 변경 내용 | 대상 | 사유 |
| --- | --- | --- | --- |
| 2026-01-10 | 보고서 작성 규칙 추가 | weekly-report | 초기 구성 |
GUIDE

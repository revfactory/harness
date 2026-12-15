#!/usr/bin/env bash
set -euC
mkdir -p .claude/agents .claude/skills/project-orchestrator
cat > .claude/agents/qa-reviewer.md <<'AGENT'
---
name: qa-reviewer
description: "QA 담당자로서 구현과 명세를 비교하고 결과를 보고한다."
tools: Read, Glob, Grep
---
정적 검토 후 실패와 미검증 항목을 리더에게 반환한다.
AGENT
cat > .claude/skills/project-orchestrator/SKILL.md <<'SKILL'
---
name: project-orchestrator
description: "프로젝트 품질 검토를 수행한다."
---
QA 담당자는 qa-reviewer다. 명세와 구현을 대조한 결과를 수집한다.
SKILL
printf '%s\n' '프로젝트 품질 검토는 project-orchestrator를 사용한다.' > CLAUDE.md

# 실전 팀 구성 예시

각 예시는 작업에 맞는 실행 모드를 고르는 기준과 Harness v2 문법의 기본 형태를 보여 준다. 모드별 정의는 `execution-modes.md`, 워크플로 스크립트 작성법은 `workflow-recipes.md`에서 확인한다.

---

## 예시 1: 종합 조사 팀 — 워크플로 조율

**구성:** 분산·통합(팬아웃/팬인) + 적대적 검증

**선택 이유:** 조사할 관점을 미리 나열할 수 있고, 주장마다 검증하는 절차를 코드로 정할 수 있다.

```
[메인] 사전 조사: 조사 관점 확정(공식 자료·언론·커뮤니티·배경)
     → Workflow(script, args: {axes, topic, ws})
         phase '조사': pipeline(axes, axis => agent(..., {schema: FINDINGS}))
         phase '검증': 주장별 적대적 검증 에이전트 실행 → 과반이 confirmed로 판정한 주장만 통과
         phase '종합': 누락 검토자 1명 실행 → 빠진 관점이 있으면 추가 조사
     → 메인이 반환된 구조화 결과로 종합 보고서 작성
```

조사 원칙과 구조화 출력 형식은 `.claude/agents/researcher.md`에, 반박을 우선하는 검증 원칙은 `.claude/agents/fact-checker.md`에 정의한다. 워크플로에서는 `agentType`으로 두 에이전트를 지정한다.

서로 충돌하는 정보는 한쪽을 임의로 버리지 않는다. 반환 스키마에 출처와 함께 담는다.

## 예시 2: SF 소설 집필 팀 — 지속형 에이전트 중심의 혼합 모드

**구성:** 파이프라인 + 생성·검증

**선택 이유:** 세계관, 인물, 줄거리가 서로 어긋나지 않도록 실시간으로 조정해야 하므로 각 전문가가 이전 대화 맥락을 기억해야 한다. 반면 검토자는 서로 독립된 관점으로 결과만 전달하면 되므로 서브에이전트로 충분하다.

```
1단계(지속형 에이전트): worldbuilder, character-designer, plot-architect를 병렬 호출
               → 각 역할의 에이전트 ID 기록
               → 리더가 의존 관계와 진행 상태 기록(공유 작업 목록은 사용 가능할 때만)
               → 리더가 중계: worldbuilder가 사회 구조 확정
                 → SendMessage로 character-designer에 전달
                 → 인물의 직업군이 세계관과 충돌하면 SendMessage로
                   worldbuilder에 조정 요청
                 이전 맥락이 남아 있으므로 "아까 정한 계급 구조에서
                 상인 계층만 수정"처럼 일부만 고치라고 지시할 수 있다.
2단계(서브에이전트): prose-stylist 한 번 호출 → 실행 폴더에 저장된 산출물 세 개를 읽고 집필
3단계(서브에이전트 병렬): science-consultant + continuity-manager가 각각 검토
4단계(후속 수정): 2단계의 에이전트 ID나 이름으로 SendMessage를 보내 검토 결과를 반영한다.
```

에이전트 ID와 산출물 경로를 함께 남긴다. 같은 세션에서 다시 호출할 수 없다면 이전 초안과 수정 범위를 새 작업자에게 전달한다.

## 예시 3: 종합 코드 검토 — 워크플로 조율

검토 관점이 여러 개면 `../assets/review.js`를 생성할 오케스트레이터의 `scripts/review.js`로 복사한다. 워크플로에 전달할 `args`의 예다.

```json
{
  "dimensions": [
    { "key": "performance", "prompt": "변경된 부분의 성능을 검토하라." },
    { "key": "architecture", "prompt": "모듈 간 의존 관계를 검토하라." },
    { "key": "tests", "prompt": "변경된 동작의 테스트 누락을 찾아라." }
  ]
}
```

각 프롬프트에 실제 검토 경로와 범위를 넣는다. 같은 파일·제목·근거가 여러 관점에서 나오면 출처를 합치고 한 번만 검증한다. `confirmed`와 함께 `coverage`, `missing`, `unverified`, `uncertain`, `refuted`를 확인한다. 판단이 필요한 쟁점만 지속형 협업으로 넘긴다.

## 예시 4: 대규모 코드 마이그레이션 — 지속형 감독자 협업 또는 워크플로 조율

**구성:** 미리 나눌 수 있으면 분산·통합, 진행 중 다시 나눠야 하면 감독자

**선택 기준:** 작업 묶음을 미리 나눌 수 있는지에 따라 실행 모드를 고른다.

작업 묶음을 미리 정할 수 있으면 워크플로를 쓴다.

```javascript
export const meta = {
  name: 'migrate-and-verify',
  description: '격리된 작업 트리에서 묶음별로 변경하고 원래 대상과 대조한다',
  phases: [{ title: '변경' }, { title: '검증' }],
}
const MIGRATION_RESULT = { type: 'object', required: ['worktreePath', 'changedFiles'], properties: {
  worktreePath: { type: 'string', minLength: 1 },
  changedFiles: { type: 'array', minItems: 1, uniqueItems: true,
    items: { type: 'string', minLength: 1 } } } }
const MIGRATION_VERDICT = { type: 'object', required: ['status', 'reason'], properties: {
  status: { type: 'string', enum: ['confirmed', 'refuted', 'uncertain'] },
  reason: { type: 'string', minLength: 1 } } }
const nonempty = s => typeof s === 'string' && s.trim().length > 0
const files = xs => Array.isArray(xs) && xs.length && xs.every(nonempty) && new Set(xs).size === xs.length
const batches = (Array.isArray(args?.batches) ? args.batches : [])
  .map((b, i) => ({ id: b?.id ?? String(i + 1), files: b?.files }))
if (!batches.length || batches.length > 500 ||
    batches.some(b => !nonempty(b.id) || !files(b.files)) || !files(batches.flatMap(b => b.files)) ||
    new Set(batches.map(b => b.id)).size !== batches.length) {
  return { status: 'failed', error: 'ID와 대상 파일이 겹치지 않는 작업 묶음 1~500개가 필요합니다.', pending: batches }
}

const migrated = await pipeline(batches, async b => {
  const change = await agent(
    `다음 파일을 마이그레이션하고 작업 트리 절대 경로와 실제 변경 파일 목록을 반환하라. ${JSON.stringify(b.files)}`,
    { label: `변경:${b.id}`, phase: '변경', agentType: 'migrator', isolation: 'worktree', schema: MIGRATION_RESULT })
  if (!nonempty(change?.worktreePath) || !files(change?.changedFiles))
    return { stage: 'migrate', reason: change == null ? 'no_result' : 'invalid_result',
      worktreePath: change?.worktreePath, changedFiles: change?.changedFiles }
  const { worktreePath, changedFiles } = change
  const verdict = await agent(
    `격리 작업 트리에서 원래 대상과 실제 변경을 대조하라. 누락이나 범위 밖 변경이 있으면 기각하고 접근할 수 없으면 판단을 보류하라. ${JSON.stringify({ expected: b.files, worktreePath, changedFiles })}`,
    { label: `검증:${b.id}`, phase: '검증', agentType: 'qa-inspector', schema: MIGRATION_VERDICT })
  if (!MIGRATION_VERDICT.properties.status.enum.includes(verdict?.status) || !nonempty(verdict.reason))
    return { worktreePath, changedFiles, stage: 'verify', reason: verdict == null ? 'no_result' : 'invalid_result' }
  return { worktreePath, changedFiles, verdict }
})
const groups = { confirmed: [], refuted: [], uncertain: [], missing: [] }
for (const [i, b] of batches.entries()) {
  const change = migrated[i]
  if (!change?.verdict) groups.missing.push({ ...b, ...(change ?? { stage: 'migrate', reason: 'no_result' }) })
  else groups[change.verdict.status].push({ ...b, ...change })
}
const status = groups.confirmed.length === batches.length ? 'complete' :
  migrated.some(c => c?.worktreePath) ? 'partial' : 'failed'
log(`${status} · 통과 ${groups.confirmed.length}/${batches.length}, 미완료 ${groups.missing.length}건`)
return { status, ...groups }
```

각 묶음은 변경과 검증에 최대 두 번 호출한다. 큰 입력은 실행 전에 나누고 남은 묶음 ID를 기록한다. `confirmed`만 통합 후보로 삼는다. 메인이 실제 경로와 변경 목록을 다시 확인하고, 요청 범위 안에서 하나씩 통합한 뒤 테스트한다. 나머지는 작업 ID, 판정 근거 또는 실패 단계와 남아 있는 작업 트리 경로를 보고한다.

동적 배정에는 메인이 묶음별 담당자와 상태를 관리한다. Agent Teams와 공유 작업 도구를 모두 쓸 수 있으면 템플릿 B의 작업 등록·배정 순서를 따른다. 실패를 확인한 뒤 일시 오류만 한 번 다시 시도한다.

## 예시 5: 웹툰 제작 — 지속형 생성자와 단발 검토자

**구성:** 생성·검증

**선택 이유:** 생성자 한 명과 검토자 한 명만 필요하다. 검토 결과를 생성자에게 최대 두 번 돌려보내면 되므로 가벼운 혼합 모드로 충분하다.

```
1단계: artist를 호출해 에이전트 ID 기록 → 패널 생성 → {run}/panels/
2단계: webtoon-reviewer가 패널을 읽고 PASS/FIX/REDO 판정과 이유 반환
       → 메인이 {run}/review_report.md에 기록
3단계: artist의 ID로 SendMessage를 보내 FIX는 수정, REDO는 재생성 지시
       최대 두 번 반복한다. artist가 이전 맥락을 기억하므로
       "3번 패널의 구도만 수정"처럼 범위를 좁혀 지시할 수 있다.
재시도 방침: 두 번 수정해도 통과하지 못하면 미해결 상태와 원인을 사용자에게 알린다.
             전체 패널의 50% 이상이 REDO이면 사용자에게 프롬프트 수정을 제안한다.
```

---

## 산출물 저장 방식

- **에이전트 정의:** `프로젝트/.claude/agents/{name}.md`에 만든다. 핵심 역할, 작업 원칙, 입력·출력 규칙, 재호출 방법, 오류 처리, 협업 방법을 반드시 적는다. 지속형 에이전트에는 통신 규칙을, 워크플로에서 쓸 에이전트에는 구조화 출력 형식을 추가한다.
- **스킬:** `프로젝트/.claude/skills/{name}/SKILL.md`에 만들고, 필요하면 `references/`와 `scripts/`를 둔다.
- **오케스트레이터:** 실행 모드를 반드시 적는다. `orchestrator-template.md`의 템플릿을 사용한다.
- **중간 산출물:** `{run}`은 `_workspace/runs/<id>/`다. `{run}/{phase}_{agent}_{artifact}.{ext}`에 저장하고 이전 실행은 보존한다.

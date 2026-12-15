# 워크플로 스크립트와 검증 방법

하네스를 만들 때 필요한 예시만 읽는다. 분산 수집·검증과 반복 탐색은 [검증 스크립트](../assets/review.js)를 공유한다. 스킬 비교는 [A/B 테스트](skill-testing-guide.md), 변경 작업 격리는 [마이그레이션 예제](team-examples.md)를 따른다.

## 1. 기본 틀

도구가 제공되고 사용자가 이 실행을 요청한 경우에 사용한다. 워크플로가 없는 환경의 대안은 [실행 모드](execution-modes.md)에 있다. 스크립트 본문은 순수 JavaScript로 작성한다. 첫 문장은 값만 담은 `export const meta`다. 진행 단계의 제목을 `meta.phases`와 일치시킨다.

```javascript
export const meta = {
  name: 'collect-items',
  description: '입력별 조사 결과와 누락된 ID를 반환한다',
  phases: [{ title: '수집' }],
}
const items = Array.isArray(args?.items) ? args.items : []
const nonempty = s => typeof s === 'string' && s.trim().length > 0
if (!items.length || items.length > 1000 || items.some(x => !nonempty(x?.id) || !nonempty(x?.prompt)) ||
    new Set(items.map(x => x.id)).size !== items.length)
  return { status: 'failed', error: '고유한 ID와 프롬프트가 있는 입력 1~1,000개가 필요합니다.' }
phase('수집')
const results = await pipeline(items, item => agent(item.prompt, { label: item.id }))
const completed = [], missing = []
items.forEach(({ id }, i) => {
  if (!nonempty(results[i])) missing.push(id)
  else completed.push({ id, result: results[i] })
})
const status = !completed.length ? 'failed' : missing.length ? 'partial' : 'complete'
log(`${status} · 완료 ${completed.length}/${items.length}, 누락 ${missing.length}건`)
return { status, completed, missing }
```

- 메인이 입력의 고유 ID와 범위를 확인한 뒤 JSON 객체로 `args`를 전달한다. 문자열로 이중 인코딩하지 않는다.
- 각 항목이 다음 단계로 곧바로 넘어갈 수 있으면 `pipeline(items, ...stages)`을 쓴다. 여러 다른 작업을 시작해 전체 결과가 필요할 때는 `parallel([() => ..., ...])`을 쓴다.
- 스크립트에서 직접 파일을 읽고 쓰지 않는다. 실제 파일 작업은 에이전트가 수행한다. 시간과 시드가 필요하면 메인이 `args`에 넣는다.

## 2. 분산 수집과 검증

하네스의 `assets/review.js`를 **생성할 오케스트레이터**의 `scripts/review.js`에 복사한다. 생성한 스킬에 입력 준비와 결과 해석 방법을 함께 쓴다. 플러그인의 원본 경로를 계속 참조하면 다른 프로젝트에서 실행할 수 없다. 사용 언어에 맞게 프롬프트와 단계명도 바꾸고, 번역할 때 판정 코드와 필드명은 유지한다.

오케스트레이터는 `Workflow`에 해당 스크립트의 읽을 수 있는 실제 경로를 `scriptPath`로 넘긴다. 인라인으로 작성한다면 `script`에 전체 내용을 전달한다. 한 번 조사할 때의 `args` 예시는 다음과 같다.

```json
{
  "dimensions": [
    { "key": "spec", "prompt": "요구사항과 구현을 대조해 누락을 찾아라." },
    { "key": "tests", "prompt": "테스트가 검사하지 않는 요구사항을 찾아라." }
  ],
  "maxCalls": 12
}
```

각 프롬프트에 검토할 실제 파일 경로, 범위, 자료의 기준 시점을 넣는다. 필요한 경우 관점별 `agentType`과 공통 `verifierType`에 실제로 정의된 유형을 넣는다. `key`는 고유 문자열이며 생략하면 1부터 시작하는 순번을 쓴다. 여러 실행을 대조할 때는 고정된 키를 지정한다.

자료가 없거나 일부를 읽을 수 없으면 수집자는 `findings`와 함께 `incompleteReason`을 반환한다. 이때 확인한 후보는 보존하고 해당 관점은 완료 수에서 뺀다.

스크립트는 전체 관점에서 중복을 제거해야 하므로 한 회차의 수집을 마친 뒤 검증한다. 파일·제목·근거가 모두 같을 때만 같은 후보로 보고 `sources`에 관점 ID를 합친다. 근거가 다르면 별도로 검증한다. 기본은 고유 후보당 한 번이다. 사용자가 여러 명의 독립 검증을 요청하면 후보마다 N개의 판정을 보존하고 전체 N명 기준 과반이 확인한 경우만 통과시킨다. 응답이 없으면 미검증 표시에 포함한다.

| 반환값 | 보고 방법 |
| --- | --- |
| `status`, `stopReason` | `complete`는 실행 완료다. `partial`은 일부만 처리했고 `failed`는 완료된 관점도 유효한 후보도 없다는 뜻이다. 중단 사유를 그대로 표시한다. |
| `coverage` | 회차를 합한 수집 요청·완료 수, 고유 후보·판정 수, 실제 호출 수와 누락 수를 보고한다. |
| `confirmed`, `refuted`, `uncertain` | 확인, 기각, 판단 보류를 구별한다. `verdict.reason`과 `sources`를 남긴다. |
| `missing`, `unverified` | 누락의 단계·회차·ID·사유를 확인한다. 검증이 끝나지 않은 후보의 원문과 출처를 보존한다. |

`null`만으로 실패 원인을 추측할 수 없다. 실행 기록에서 일시 오류로 확인된 건만 한 번 다시 시도한다. 인증·권한·사용량 한도 문제는 해결 전까지 멈춘다. 스크립트 자체가 중단되면 완료 알림과 실행 기록으로 처리 범위를 재구성한다. 부분 실행이나 판단 보류가 있으면 “문제 없음”으로 결론 내리지 않는다.

## 3. 심사위원단

서로 다른 방향의 초안을 독립적으로 만든 뒤 모든 시안을 같은 척도로 심사한다. 빠진 시안의 원래 인덱스를 보존한다. 심사 한 건이 어떤 시안을 누락하거나 중복 채점하면 해당 심사 전체를 집계에서 빼고 이를 알린다.

```javascript
export const meta = {
  name: 'design-judge-panel',
  description: '독립 시안을 심사한 뒤 누락 내역과 최종안을 반환한다',
  phases: [{ title: '시안' }, { title: '심사' }, { title: '종합' }],
}
const angles = args?.angles ?? ['핵심 기능', '위험 관리', '사용자 경험']
const judgeCount = args?.judgeCount ?? 3
const nonempty = s => typeof s === 'string' && s.trim().length > 0
if (!nonempty(args?.brief) || !Array.isArray(angles) || !angles.length || !angles.every(nonempty) ||
    !Number.isInteger(judgeCount) || judgeCount < 1 || angles.length + judgeCount + 1 > 1000) {
  return { status: 'failed', error: '요청, 시안과 심사위원 수를 확인하세요.' }
}
const missing = []
phase('시안')
const raw = await pipeline(angles, a => agent(`${a} 관점에서 시안을 작성하라. ${args.brief}`))
const drafts = []
raw.forEach((draft, index) => {
  if (nonempty(draft)) drafts.push({ index, draft })
  else missing.push({ stage: 'draft', index })
})
if (!drafts.length) return { status: 'failed', missing, error: '시안이 없습니다.' }

phase('심사')
const SCORE = { type: 'object', required: ['scores'], properties: {
  scores: { type: 'array', items: { type: 'object', required: ['index', 'score', 'strengths'], properties: {
    index: { type: 'integer' }, score: { type: 'number', minimum: 0, maximum: 10 },
    strengths: { type: 'string' } } } } } }
const votes = await parallel(Array.from({ length: judgeCount }, (_, j) => () => agent(
  `원래 index별로 빠짐없이 한 번씩 0~10점으로 채점하라. 사용자 요청과의 일치도와 실현 가능성을 평가하라.\n${args.brief}\n${JSON.stringify(drafts)}`,
  { label: `심사:${j}`, schema: SCORE })))
const judged = votes.filter((vote, index) => {
  const valid = Array.isArray(vote?.scores) && vote.scores.length === drafts.length &&
    drafts.every(d => vote.scores.some(s => s?.index === d.index && Number.isFinite(s.score) && s.score >= 0 && s.score <= 10))
  if (!valid) missing.push({ stage: 'judge', index })
  return valid
})
log(`시안 ${drafts.length}/${angles.length}, 심사 ${judged.length}/${judgeCount}`)
if (!judged.length) return { status: 'partial', drafts, missing, error: '유효한 심사가 없습니다.' }

phase('종합')
const ranked = drafts.map(d => ({ ...d, average: judged.reduce(
  (sum, vote) => sum + vote.scores.find(s => s.index === d.index).score, 0) / judged.length }))
const winner = ranked.reduce((best, d) => d.average > best.average ? d : best)
const finalDraft = await agent(
  `요청에 맞춰 최고점 시안과 심사평을 반영해 최종안을 작성하라.\n${args.brief}\n${winner.draft}\n${JSON.stringify(judged)}`)
if (!nonempty(finalDraft)) missing.push({ stage: 'final' })
return { status: missing.length ? 'partial' : 'complete', missing, ranked, winner: winner.index, finalDraft }
```

## 4. 새 항목이 없을 때까지 반복

2절 스크립트에서 `dimensions` 대신 `finders`로 반복을 선택한다. 이 예시는 두 번 연속 새 후보가 없을 때 끝나며 최대 다섯 회까지 실행한다.

```json
{
  "finders": [
    { "key": "edge", "prompt": "경계값 처리에서 빠진 조건을 찾아라." },
    { "key": "empty", "prompt": "빈 입력 처리에서 빠진 조건을 찾아라." }
  ],
  "dryRuns": 2,
  "maxRounds": 5,
  "maxCalls": 20
}
```

`seen`은 기각·보류된 후보까지 기억한다. 검증 실패는 `unverified`에 보존하고 멈춘다. 수집이 일부라도 빠진 회차는 빈 회차로 세지 않는다. `stopReason`이 `dry`면 정상 종료, `max_rounds`면 한도 내 수렴하지 못한 것이다.

## 5. 예산과 처리 범위

- `maxCalls`는 수집과 검증을 합친 호출 수 상한이다. 예제의 기본값은 12회다. 검토 범위와 예산을 고려해 1~1,000회 사이에서 지정한다.
- 토큰 예산이 있으면 `reserveTokens`만큼 남기도록 각 묶음 시작 전에 확인한다. 이미 시작된 호출의 실제 사용량까지 제한하지는 못한다. 예산이 없는 세션도 회차와 호출 수로 제한한다.
- 예약하지 못한 항목은 `missing`에 `max_calls` 또는 `budget`으로 남긴다. 사용자가 요청한 전체 범위와 대조해 보고한다.

## 6. 실행 전후 점검

- `meta`는 리터럴이고 단계명이 일치하는가? 병렬 분기 안에서는 전역 `phase()` 대신 호출별 `phase`를 썼는가?
- `null` 결과의 입력 위치가 보존되는가? 필터링 전 실패·대기·건너뜀을 기록했는가?
- 같은 회차에 중복된 후보, 전원 실패, 판정 보류, 실행 상한에 대한 테스트가 있는가?
- 재개 전 세션, 입력·스킬·산출물 해시, 실행 기록을 대조했는가? 이전 호출과 순서가 달라지면 이후 작업도 다시 실행될 수 있다.
- 여러 에이전트가 같은 파일을 바꾸면 소유 범위를 나누거나 `isolation: 'worktree'`로 격리한다. 변경한 경로와 검증 결과를 함께 반환한다.

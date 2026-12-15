# 스킬 테스트와 반복 개선 가이드

하네스로 만든 스킬의 품질을 검증하고 여러 차례 개선하는 방법을 설명한다. `SKILL.md` 6단계를 보충하는 참고 자료다.

---

## 목차

1. [테스트 방식 개요](#1-테스트-프레임워크-개요)
2. [테스트 프롬프트 작성법](#2-테스트-프롬프트-작성법)
3. [스킬 적용 실행(With-skill)과 기준 실행(Baseline) 비교](#3-실행-테스트-with-skill-vs-baseline)
4. [워크플로로 A/B 테스트 실행(v2)](#4-워크플로우-기반-ab-v2)
5. [검증 조건(assertion)으로 정량 평가](#5-정량적-평가-assertion-기반-채점)
6. [전문 에이전트 활용](#6-전문-에이전트-활용)
7. [반복 개선 절차](#7-반복-개선-루프)
8. [`description` 호출 조건 검증](#8-description-트리거-검증)
9. [테스트 작업 디렉터리 구조](#9-워크스페이스-구조)

---

<a id="1-테스트-프레임워크-개요"></a>

## 1. 테스트 방식 개요

스킬의 품질은 **사람이 산출물을 판단하는 정성 평가**와 **검증 조건으로 채점하는 정량 평가**를 함께 사용해 확인한다.

| 평가 방식 | 방법 | 알맞은 스킬 |
|----------|------|-----------|
| **정성 평가** | 사용자가 산출물을 직접 검토한다. | 문체, 디자인, 창작물처럼 품질 판단에 사람의 평가가 필요한 스킬 |
| **정량 평가** | 검증 조건에 따라 자동으로 채점한다. | 파일 생성, 데이터 추출, 코드 생성처럼 결과를 객관적으로 확인할 수 있는 스킬 |

**작성 → 테스트 실행 → 평가 → 개선 → 다시 테스트** 순서로 진행한다.

## 2. 테스트 프롬프트 작성법

### 작성 원칙

테스트 프롬프트는 **실제 사용자가 입력할 법한 구체적이고 자연스러운 문장**으로 작성한다. 추상적이거나 일부러 꾸민 프롬프트로는 실제 사용 상황에서 스킬이 잘 작동하는지 알기 어렵다.

**좋지 않은 예:** `"PDF를 처리하라"`, `"데이터를 추출하라"`

**좋은 예:**

```
"다운로드 폴더에 있는 'Q4_매출_최종_v2.xlsx'에서 C열(매출)과 D열(비용)을
사용해서 이익률(%) 열을 추가해 줘. 그리고 이익률을 기준으로 내림차순 정렬해 줘."
```

### 프롬프트를 다양하게 구성하는 방법

- 격식을 갖춘 말투와 편한 말투를 섞는다.
- 의도를 직접 밝힌 요청과 문맥에서 의도를 파악해야 하는 요청을 섞는다. 예를 들어 파일 형식을 직접 말하는 경우와 문맥으로 추론해야 하는 경우를 모두 넣는다.
- 간단한 작업과 복잡한 작업을 섞고, 일부 프롬프트에는 약어·오타·일상적인 표현을 넣는다.

### 사용 사례 포함 범위

프롬프트 두세 개로 시작한다. 핵심 사용 사례 한 가지와 예외 상황 한 가지를 반드시 넣고, 필요하면 여러 작업을 한 번에 요청하는 사례 한 가지를 더한다.

<a id="3-실행-테스트-with-skill-vs-baseline"></a>

## 3. 스킬 적용 실행(With-skill)과 기준 실행(Baseline) 비교

### 3-1. 두 실행을 비교하는 방법

동일한 입력·모델·도구·판정 기준을 사용한다. 각각 깨끗한 작업 폴더에서 실행한다. 두 실행이 파일을 공유하거나 서로의 결과를 읽을 가능성이 있으면 격리된 환경을 준비한다. 한쪽의 지시가 다른 쪽에 주입되지 않는지 확인하고, 확인할 수 없으면 비교의 한계를 표시한다.

- **현재 스킬**은 `with_skill/outputs/`에 저장한다.
- **비교 기준**은 `baseline/outputs/`에 저장한다. 사례마다 같은 기준을 적용한다.

### 3-2. 기준 실행을 정하는 방법

| 상황 | 기준 실행 |
|------|----------|
| 새 스킬을 만드는 경우 | 스킬 없이 같은 프롬프트를 실행한다. |
| 기존 스킬을 개선하는 경우 | 수정 전 스킬을 별도 사본으로 보존해 사용한다. |

### 3-3. 실행 시간과 토큰 사용량 기록

실행에 실제로 제공되는 토큰 사용량과 소요 시간, 사용 모델을 수집한다. 누락된 값은 0으로 채우지 말고 미측정으로 기록한다.

<a id="4-워크플로우-기반-ab-v2"></a>

## 4. 워크플로로 A/B 테스트 실행(v2)

반복 검증에 워크플로를 사용할 수 있다. 사용자가 실행을 요청하고 예산과 평가 대상이 정해진 경우에만 실행한다. 결과가 외부에 반영되는 동작은 고정 자료로 대체한다.

- `args.mode`를 신규 스킬이면 `new`, 기존 스킬 개선이면 `update`로 명시한다. 기존 스킬의 기준 사본은 수정 전에 참조 파일과 함께 검색 경로 밖에 보존한다.
- `args.ws`는 다른 평가와 겹치지 않는 실행 폴더다. 사례마다 `id`, `prompt`, `assertions`, `skillPath`를 제공한다. `update`는 다른 경로의 `baselineSkillPath`도 필요하다. `eval_metadata.json`을 읽었다면 고유한 `eval_name`을 `id`로 쓴다. `withSkillSlot`은 생략하면 A와 B를 번갈아 쓴다.
- 신규 비교의 기준 실행은 스킬 자동 호출을 방지할 수 있는 환경에서 진행한다. 예제는 역할별 지시와 출력 경로를 분리한다. 파일 접근과 스킬 로딩 자체의 격리가 필요하면 독립 세션에서 두 버전을 실행하고 동일 기준으로 평가한다.

```javascript
export const meta = {
  name: 'skill-ab-test',
  description: '동일 입력의 두 실행을 익명으로 비교하고 미측정 사유를 보존한다',
  phases: [{ title: '실행' }, { title: '채점' }],
}
const RUN = { type: 'object', required: ['saved', 'files'], properties: {
  saved: { type: 'boolean' }, files: { type: 'array', items: { type: 'string' } } } }
const SLOT = { type: 'object', required: ['expectations'], properties: {
  expectations: { type: 'array', items: { type: 'object', required: ['text', 'passed', 'evidence'],
    properties: { text: { type: 'string' }, passed: { type: 'boolean' }, evidence: { type: 'string' } } } } } }
const GRADE = { type: 'object', required: ['available', 'reason'], properties: {
  available: { type: 'boolean' }, reason: { type: 'string' }, A: SLOT, B: SLOT,
  comparison: { type: 'object', required: ['preferred', 'reason'], properties: {
    preferred: { type: 'string', enum: ['A', 'B', 'tie'] }, reason: { type: 'string' } } } } }
const cases = Array.isArray(args?.evals) ? args.evals : []
const nonempty = s => typeof s === 'string' && s.trim().length > 0
const ids = cases.map(e => e?.id)
if (!cases.length || cases.length > 333 || !nonempty(args.ws) ||
    !['update', 'new'].includes(args.mode) || ids.some(id => !nonempty(id) || !/^[a-z0-9][a-z0-9_-]*$/i.test(id)) ||
    new Set(ids.map(id => id.toLowerCase())).size !== cases.length) {
  return { status: 'failed', error: 'mode, ws, 고유한 사례 1~333개를 확인하세요.',
    summary: { total: cases.length, graded: 0, unmeasured: cases.length }, results: [],
    skipped: ids.map((id, index) => ({ evalId: id ?? null, index, reason: 'invalid_input' })) }
}
const rows = await pipeline(cases, async (e, _, i) => {
  if (!nonempty(e.skillPath) || !nonempty(e.prompt) || !Array.isArray(e.assertions) ||
      !e.assertions.length || !e.assertions.every(nonempty) ||
      (e.withSkillSlot != null && !['A', 'B'].includes(e.withSkillSlot)))
    return { reason: 'invalid_case' }
  if (args.mode === 'update' && (!nonempty(e.baselineSkillPath) || e.baselineSkillPath === e.skillPath))
    return { reason: 'missing_baseline' }

  const slot = e.withSkillSlot ?? (i % 2 ? 'B' : 'A')
  const other = slot === 'A' ? 'B' : 'A'
  const dir = `${args.ws}/eval-${e.id}`
  const baseline = args.mode === 'update' ? `먼저 ${e.baselineSkillPath}를 읽고 그 버전만 따르라.` :
    '평가 대상 스킬을 읽거나 호출하지 않고 처리하라.'
  const execute = (label, instruction, folder, side) => agent(
    `${instruction}\n${e.prompt}\n다른 실행 결과는 읽지 마라. 결과를 ${dir}/${folder}/outputs/와 ${dir}/blind/${side}/outputs/에 같은 이름과 내용으로 저장하라. files에 위 경로 형식으로 두 폴더의 모든 결과 파일을 나열하라.`,
    { label: `${label}:${e.id}`, phase: '실행', schema: RUN })
  const [current, reference] = await parallel([
    () => execute('적용', `먼저 ${e.skillPath}를 읽고 그 버전만 따르라.`, 'with_skill', slot),
    () => execute('기준', baseline, 'baseline', other),
  ])
  function ready(r, folder, side) {
    if (r?.saved !== true || !Array.isArray(r.files) || !r.files.every(nonempty)) return false
    const prefix = `${dir}/${folder}/outputs/`, blind = `${dir}/blind/${side}/outputs/`
    const files = new Set(r.files)
    const names = [...files].filter(p => p.startsWith(prefix)).map(p => p.slice(prefix.length))
    return names.length > 0 && names.length * 2 === files.size &&
      names.every(n => n.split('/').every(s => s && s !== '.' && s !== '..') && files.has(blind + n))
  }
  const applied = ready(current, 'with_skill', slot), baselineReady = ready(reference, 'baseline', other)
  if (!applied || !baselineReady) {
    return { reason: !applied && !baselineReady ? 'both_failed' :
      !applied ? 'with_skill_failed' : 'baseline_failed' }
  }
  const grade = await agent(
    `${dir}/blind/A/outputs/와 ${dir}/blind/B/outputs/만 읽어라. 한쪽이 비었으면 available=false와 사유를 반환하라. 두 결과가 있으면 available=true, A, B, comparison을 반환하라. 양쪽 모두 각 조건을 순서대로 text에 그대로 옮기고 passed와 구체적인 evidence를 기록하라. 조건: ${JSON.stringify(e.assertions)}`,
    { label: `채점:${e.id}`, phase: '채점', schema: GRADE })
  if (grade?.available !== true) return { reason: grade?.reason || 'grading_failed' }
  const valid = g => Array.isArray(g?.expectations) && g.expectations.length === e.assertions.length &&
    g.expectations.every((x, k) => x?.text === e.assertions[k] && typeof x.passed === 'boolean' && nonempty(x.evidence))
  if (!valid(grade.A) || !valid(grade.B) || !['A', 'B', 'tie'].includes(grade.comparison?.preferred) ||
      !nonempty(grade.comparison.reason)) return { reason: 'invalid_grade' }
  function summarize({ expectations }) {
    const passed = expectations.filter(x => x.passed).length, total = expectations.length
    return { expectations, summary: { passed, failed: total - passed, total, pass_rate: passed / total } }
  }
  const choice = grade.comparison.preferred
  return { withSkill: summarize(grade[slot]), baseline: summarize(grade[other]),
    comparison: { preferred: choice === 'tie' ? 'tie' : choice === slot ? 'with_skill' : 'baseline',
      reason: grade.comparison.reason } }
})
const results = [], skipped = []
cases.forEach((e, i) => {
  const row = rows[i]
  if (row?.comparison) results.push({ evalId: e.id, ...row })
  else skipped.push({ evalId: e.id, reason: row?.reason || 'execution_failed' })
})
const summary = { total: cases.length, graded: results.length, unmeasured: skipped.length }
log(`전체 ${summary.total}건, 비교 ${summary.graded}건, 미측정 ${summary.unmeasured}건`)
return { status: !results.length ? 'failed' : skipped.length ? 'partial' : 'complete', summary, results, skipped }
```

메인은 `results`의 두 버전별 점수와 근거를 `grading.json`에 저장한다. 전체 사례 수와 비교 완료·미측정 수의 합이 같아야 한다. `skipped`는 ID와 사유를 별도로 보고한다. 수정 전후에 경로가 같아도 파일 내용이 다르면 새 평가를 실행한다. 이전 캐시에서 같은 결과를 가져오면 개선을 측정할 수 없다.

<a id="5-정량적-평가-assertion-기반-채점"></a>

## 5. 검증 조건(assertion)으로 정량 평가

### 5-1. 검증 조건 작성법

**좋은 검증 조건**은 참과 거짓을 객관적으로 가릴 수 있고, 조건의 문구만 읽어도 무엇을 검사하는지 알 수 있으며, 스킬을 적용했을 때 개선되어야 하는 결과를 측정한다. 스킬을 쓰지 않아도 언제나 통과하는 조건(예: “출력이 존재한다”)이나 사람의 주관적 판단이 필요한 조건(예: “잘 작성되었다”)은 좋지 않다.

### 5-2. 코드로 검사할 수 있는 조건

코드로 확인할 수 있는 검증 조건은 스크립트로 작성한다. 눈으로 확인하는 것보다 빠르고 결과를 더 신뢰할 수 있으며, 반복 회차가 바뀌어도 같은 스크립트를 다시 쓸 수 있다.

### 5-3. 구분력이 없는 검증 조건에 주의한다

스킬 적용 실행과 기준 실행이 모두 100% 통과하는 검증 조건은 스킬을 사용했을 때 생기는 차이를 측정하지 못한다. 이런 조건을 발견하면 삭제하거나, 두 실행의 차이를 드러낼 만큼 까다로운 조건으로 바꾼다.

### 5-4. 채점 결과 스키마

`skill-writing-guide.md`에서 정한 `grading.json` 형식(`text`/`passed`/`evidence`와 `summary`)을 따른다.

## 6. 전문 에이전트 활용

| 역할 | 하는 일 | 사용할 시점 |
|------|--------|------------|
| **채점자(Grader)** | 각 검증 조건의 통과 여부와 근거를 기록하고, 산출물에 담긴 사실 주장을 교차 검증하며, 검증 조건 자체의 품질도 점검한다. | 반복 회차마다 |
| **익명 비교자(Comparator)** | 두 산출물의 스킬 적용 여부를 가리고 A/B 순서를 섞은 뒤 품질을 비교한다. | 새 버전이 실제로 더 나은지 엄밀하게 확인할 때 |
| **분석자(Analyzer)** | 구분력이 없는 검증 조건, 결과 편차가 큰 평가 사례, 시간과 토큰 사용량의 상충 관계 등 통계적 패턴을 분석한다. | 반복 결과가 세 차례 이상 쌓인 뒤 |

<a id="7-반복-개선-루프"></a>

## 7. 반복 개선 절차

### 7-1. 개선 원칙

1. **피드백을 일반화한다.** 테스트 사례 한 건에만 맞춰 수정하면 과적합이 생긴다. 다른 사례에도 적용할 수 있는 원칙으로 고친다.
2. **도움이 되지 않는 지시는 삭제한다.** 에이전트의 작업 기록을 읽고, 스킬 때문에 불필요한 작업을 하고 있다면 그 지시를 없앤다.
3. **이유를 설명한다.** 짧은 피드백이라도 왜 중요한지 파악한 뒤, 그 이유가 드러나도록 스킬을 고친다.
4. **반복 작업에 필요한 도구를 미리 넣는다.** 모든 테스트에서 같은 보조 스크립트를 새로 만든다면 해당 스크립트를 `scripts/`에 넣는다.

### 7-2. 반복 순서

```
1. 스킬을 수정한다.
2. 새 `iteration-{N+1}/` 디렉터리에서 모든 테스트 사례를 다시 실행한다.
3. 이전 반복 회차와 비교한 결과를 사용자에게 제시한다.
4. 피드백을 받아 다시 수정하고 같은 순서를 반복한다.
```

**종료 조건:** 사용자가 만족하거나, 반영할 피드백이 없거나, 더 이상 의미 있게 개선할 수 없을 때 종료한다.

### 7-3. 초안을 새 관점에서 다시 검토한다

스킬을 수정할 때는 먼저 초안을 만든다. 그런 다음 초안을 처음 읽는 검토자라고 생각하고 처음부터 다시 읽으며 고친다. 처음부터 완벽하게 쓰려고 하지 않는다.

<a id="8-description-트리거-검증"></a>

## 8. `description` 호출 조건 검증

### 8-1. 호출 여부를 평가할 요청 작성

평가 요청 20개를 만든다. 스킬이 실행되어야 하는 `should-trigger` 요청 10개와 실행되지 않아야 하는 `should-NOT-trigger` 요청 10개로 구성한다.

**평가 요청 작성 기준:**

- 실제 사용자가 입력할 법한 구체적이고 자연스러운 문장으로 쓴다.
- 파일 경로, 사용자의 상황, 열 이름, 회사명처럼 구체적인 정보를 넣는다.
- 답이 뻔한 사례보다 스킬 적용 여부를 판단하기 어려운 **경계 사례**에 집중한다.

**`should-trigger`:** 같은 의도를 여러 방식으로 표현한 요청, 파일 유형을 명시하지 않았지만 해당 스킬이 분명히 필요한 요청, 흔하지 않은 사용 사례, 다른 스킬과 겹치지만 이 스킬을 선택해야 하는 요청을 포함한다.

**`should-NOT-trigger`:** **표현은 비슷하지만 적용 대상이 아닌 경계 사례(near miss)가 중요하다.** 사용하는 단어는 비슷해도 다른 도구나 스킬이 더 알맞은 요청을 넣는다. 명백히 관련 없는 요청은 테스트할 가치가 없다.

### 8-2. 기존 스킬과 충돌하는지 확인

1. 기존 스킬의 `description`을 모두 수집한다.
2. 새 스킬의 `should-trigger` 요청이 기존 스킬을 잘못 실행하지 않는지 확인한다.
3. 충돌이 생기면 `description`에 적용 범위와 제외 조건을 더 분명하게 적는다.

### 8-3. 자동 최적화(선택 사항·고급 기능)

1. 평가 요청 20개를 학습용(Train) 60%와 시험용(Test) 40%로 나눈다.
2. 현재 `description`의 호출 정확도를 측정한다.
3. 실패한 사례를 분석해 `description`을 개선한다.
4. 학습용 사례 안에서 후보를 비교한다. 시험용 사례는 마지막에 한 번만 평가해 반복 선택에 따른 과적합을 줄인다.
5. 이 과정을 최대 다섯 차례 반복한다.

> 화면 없이 실행하는 헤드리스 방식(`claude -p`)을 자동화한 스크립트로 검사한다. 토큰을 많이 사용하므로 스킬이 충분히 안정된 뒤 마지막 단계에서 실행한다.

<a id="9-워크스페이스-구조"></a>

## 9. 테스트 작업 디렉터리 구조

```
_workspace/runs/<id>/
├── iteration-1/
│   ├── eval-descriptive-name/
│   │   ├── eval_metadata.json
│   │   ├── with_skill/    (outputs/ + timing.json + grading.json)
│   │   ├── baseline/      (outputs/ + timing.json + grading.json)
│   │   └── blind/         (A/outputs/ + B/outputs/)
│   └── benchmark.json
├── iteration-2/
└── evals/evals.json
```

**보관 규칙:**

- `eval` 디렉터리에는 번호 대신 내용을 알 수 있는 이름을 붙인다(예: `eval-multi-page-table-extraction`).
- 반복 회차마다 독립된 디렉터리를 만들고, 이전 `iteration` 디렉터리를 덮어쓰지 않는다.
- 사후 검증과 변경 이력 추적에 필요하므로 `_workspace/`는 삭제하지 않는다.

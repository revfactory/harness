# Claude Code Harness 스킬 개선안과 반영 현황

2026-12-16 검토 · [Harness v2.1.0 기준본](https://github.com/revfactory/harness/tree/92d9f1b29e7af81acebf51a9fcd1832e739a1414) · Claude Code 2.1.348

## v2.2.0에 반영한 내용

| 우선순위 | 변경 | 확인 방법 |
| --- | --- | --- |
| P0 | [공통 검토 스크립트](../skills/harness/assets/review.js)가 누락과 미검증을 보존하고 같은 후보의 출처를 합친다. | [워크플로 테스트](../tests/workflows.test.mjs)에서 실패 응답, 빈 결과, 중복, 예산 소진을 구별한다. |
| P0 | [협업 템플릿](../skills/harness/references/orchestrator-template.md)이 작업 의존 관계를 먼저 등록하고 동결·완료 후 검토자를 배정한다. | [구조 검사](../tests/structure.test.mjs)로 호출 순서와 필드를 확인한다. |
| P1 | [harness](../skills/harness/SKILL.md)와 [evolve](../skills/evolve/SKILL.md)가 점검, 회고, 구조 변경과 규칙 변경을 구분한다. | [평가 사례](../evals/)에서 두 스킬의 호출과 파일 변경 범위를 채점한다. |
| P1 | [재실행 지침](../skills/harness/references/execution-modes.md)과 [재사용 검사 도구](../skills/harness/assets/check-reuse.mjs)가 변경된 파일과 의존 작업을 확인한다. | [임시 파일 테스트](../tests/reuse.test.mjs)로 입력 변경, 산출물 누락과 부분 재실행을 검사한다. |
| P1 | [A/B 비교](../skills/harness/references/skill-testing-guide.md)는 수정 전 사본을 기준으로 삼고 미측정 사유를 보존한다. | 기준 사본이나 익명 사본이 없거나 채점에 실패하면 해당 ID를 미측정으로 집계한다. |
| P2 | [설치와 시작 안내](quickstart.md)를 고치고 [CI](../.github/workflows/validate.yml)에 회귀 테스트와 매니페스트 검사를 추가했다. | [기여 가이드](../CONTRIBUTING.md)에 로컬 검사와 선택적 모델 평가 명령을 구분했다. |

### v2.2.0 검증 결과

- 로컬 회귀 테스트 36개가 통과했다. Claude Code의 플러그인·마켓플레이스·스킬 엄격 검사를 통과했다. 배포 목록용 아이콘이 없다는 안내는 남아 있다.
- 세 모드의 템플릿으로 임시 스킬을 만들어 에이전트 정의와 함께 검사했다. 플러그인·개인 설치 방식의 호출명 4개로 각각 해당 스킬 본문을 불러왔다.
- 로컬 Claude Code 실행기에 고정 응답을 연결해 워크플로 사례 6개와 작업 목록의 차단·해제 순서를 확인했다. 플러그인 평가 사례 7개는 의도한 응답에서 통과하고 잘못된 응답에서 실패했다.
- 위 결과는 스크립트와 채점기 동작에 대한 검증이다. 실제 모델의 자동 호출 정확도, 처리 시간과 비용 변화는 측정하지 않았다.

## 변경 전 진단

아래 내용은 v2.1.0 기준본을 검토할 때의 문제와 통과 기준이다. 줄 번호 링크는 해당 커밋을 가리킨다.

### v2.1까지 반영된 개선

- **v2.0**에서 작업 흐름에 따라 워크플로, 지속형 협업, 단발 위임을 선택하도록 바뀌었다. 실행 피드백을 다루는 `/harness:evolve`도 분리했다.
- **v2.1**에서 역할별 모델 선택, 사용자 언어 유지, 기존 에이전트·스킬 재사용, 단계별 산출물 해시 확인, 인증·권한 오류 재시도 방지를 추가했다. [변경 이력](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/CHANGELOG.md#L5-L51)과 [이슈 #53 처리 내역](https://github.com/revfactory/harness/issues/53#issuecomment-5844817579)에서 확인할 수 있다.

## P0 · 수집 실패와 협업 오류

### 1. 검사 실패와 정상 0건을 구분한다

[워크플로 예제 2절](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/workflow-recipes.md#L67-L78)은 마지막에 확정된 항목만 반환한다. [4절의 반복 탐색](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/workflow-recipes.md#L145-L168)은 실패 응답을 지운 뒤 빈 회차를 세고, 한 회차의 후보를 모두 고른 뒤에야 중복 확인용 집합을 갱신한다.

| 모의 입력 | 기준본 결과 | 수정 후 통과 기준 |
| --- | --- | --- |
| 한 관점이 정상 응답하고 발견 0건 | `confirmed: []`, 전체 0건 | 검사 1/1 완료, 발견 0건 |
| 한 관점의 수집이 `null`로 종료 | 위와 동일한 반환값과 로그 | 검사 0/1, 누락된 관점과 실패 상태 표시 |
| 후보 1건에 대해 검증이 `null` 또는 `uncertain` | 두 경우 모두 전체 1건 중 통과 0건 | 검증 미완료와 판단 보류를 구별하고 후보 보존 |
| 두 탐색자가 같은 회차에 동일 항목을 제출 | 검증 2회, 확정 2건 | 검증 1회, 확정 1건, 두 출처 보존 |
| 탐색자 2명이 2회 연속 모두 `null` 반환 | 정상 0건과 동일하게 종료 | 실패를 빈 회차로 세지 않고 중단 사유 보고 |

- **집계** 단계에서 `.filter(Boolean)`을 적용하기 전에 입력 ID별 수집 상태와 후보별 판정을 저장한다. 최종 반환값에 누락된 ID와 건수를 포함한다. [QA](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/qa-agent-guide.md#L119-L130)와 [마이그레이션](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/team-examples.md#L103-L115) 예제에도 같은 규칙을 적용한다.
- **중복 제거** 단계에서 후보를 받는 즉시 `seen`에 키를 등록한다. 같은 키로 들어온 출처는 합치고 검증은 한 번만 예약한다.
- **종료 판단**에는 수집을 마친 회차만 사용한다. [기존 재시도 원칙](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/SKILL.md#L258-L265)에 따라 일시 오류만 한 번 다시 시도하고, 실행 한도에 도달하면 미완료 항목과 중단 사유를 남긴다.

### 2. 실행 환경에 맞게 작업을 배정한다

[협업 템플릿 B](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/orchestrator-template.md#L135-L151)는 `TaskCreate`에 `title`, `assignee`, `depends_on`을 넣는다. [공식 도구 명세](https://code.claude.com/docs/en/agent-sdk/typescript#taskcreate)에 맞춰 `subject`와 `description`으로 작업을 만든다. 반환된 `task.id`를 [TaskUpdate](https://code.claude.com/docs/en/agent-sdk/typescript#taskupdate)의 `taskId`로 넘기고, 담당자는 `owner`, 선행 작업 ID는 `addBlockedBy`로 설정한다.

| 실행 전 확인 | 사용할 수 없을 때의 동작 |
| --- | --- |
| [Workflow 사용 가능 여부](https://code.claude.com/docs/en/workflows#turn-workflows-off) | 메인이 작업 순서를 관리하고 가능한 범위에서 단발 위임한다. 변경된 실행 방식과 검증 범위를 알린다. |
| [Agent Teams 활성화](https://code.claude.com/docs/en/agent-teams#enable-agent-teams)와 [Task 도구 제공 여부](https://code.claude.com/docs/en/tools-reference#task-tool-availability) | 메인이 작업 목록을 관리한다. 가능하면 [SendMessage로 기존 서브에이전트를 ID나 이름으로 재호출](https://code.claude.com/docs/en/sub-agents#resume-subagents)한다. |

일반 서브에이전트의 재호출에는 Agent Teams가 필요 없다. 별도 팀 세션과 공유 작업 목록을 쓸 때는 팀 활성화 여부와 Task 도구를 각각 확인한다. [0단계](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/SKILL.md#L21-L39)와 [전환 가이드](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/docs/migration-v1-to-v2.md#L5-L23)에서는 `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS`만으로 구버전을 판정하지 않도록 바꾼다.

**통과 기준**은 팀 기능을 끈 환경에서도 후속 작업이 이어지고, 공유 작업을 쓰는 환경에서는 선행 작업 완료 후에만 검토를 시작하는 것이다.

## P1 · 점검, 재실행, 회고 절차 보완

### 3. 파일을 바꾸기 전에 요청 범위를 구분한다

[harness 0단계](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/SKILL.md#L23-L39)는 디렉터리가 비어 있으면 신규 구축으로 분기한다. [evolve의 피드백 표](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/evolve/SKILL.md#L40-L59)는 에이전트 병합을 예로 들면서 추가·삭제는 `harness`에 맡긴다. 두 스킬 모두 요청이 조회인지 변경인지 먼저 판단하고, 팀 구성 변경은 `harness`로 통일한다.

다음 여섯 문장을 두 스킬과 생성된 오케스트레이터의 회귀 테스트로 제안한다.

| 입력 | 기대 동작 |
| --- | --- |
| “하네스 개선 사항만 정리해줘” | 현재 상태와 우선순위를 보고한다. `.claude/`와 `CLAUDE.md`는 유지한다. |
| “이 프로젝트의 하네스 현황을 보여줘” | 빈 프로젝트에서는 미구성이라고 보고하고 종료한다. |
| “기존 팀에 QA 담당을 추가해줘” | `harness`에서 역할 중복을 검사하고 필요한 파일만 변경한다. 같은 요청을 반복해도 중복이 없다. |
| “지난 보고서 2절만 고쳐줘” | 해당 도메인의 오케스트레이터가 산출물을 수정한다. 하네스 규칙은 유지한다. |
| “보고서에 근거가 자꾸 빠져. 하네스 검증 규칙에 반영해줘” | `evolve`에서 기존 규칙을 고치고 동일 사례로 다시 확인한다. |
| “README의 오탈자를 수정해줘” | ‘수정’이라는 단어만으로 하네스나 도메인 오케스트레이터를 호출하지 않는다. |

### 4. 재실행할 때 이전 결과를 어디까지 쓸 수 있는지 확인한다

[템플릿 A](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/orchestrator-template.md#L41-L50)는 부분 재실행 때 직전 `runId`가 있으면 바뀌지 않은 호출의 캐시를 쓸 수 있다고 안내한다. 실제로는 [처음 프롬프트가 달라진 호출부터 그 뒤까지 다시 실행](https://code.claude.com/docs/en/workflows#which-agents-run-again)될 수 있다. [새 세션](https://code.claude.com/docs/en/workflows#resume-after-you-leave-the-session)에서는 이전 실행 ID만으로 재개할 수 없다.

- `_workspace/runs/<id>/`에 입력·스킬·산출물 해시와 실행 ID를 함께 기록한다. 실제 재개가 가능한지 확인하고, 파일이 달라지면 해당 단계와 그 결과를 쓰는 후속 단계를 다시 검증한다.
- 새 입력을 받았을 때 이전 실행 폴더를 그대로 보존한다. 이 저장소에서 `git check-ignore`로 확인한 결과 [제외 규칙](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/.gitignore#L3)은 `_workspace/`에만 적용됐고, 템플릿이 안내하는 `_workspace_<시각>/`은 제외하지 않았다. 대상 프로젝트의 Git 제외 여부도 확인한다.
- **통과 기준**은 같은 입력의 재개, 입력 변경, 새 세션을 구분하고 재사용한 결과와 다시 수행한 범위를 정확히 보고하는 것이다.

### 5. 생성 파일만으로 실행과 검토가 가능하게 한다

- [템플릿 B](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/orchestrator-template.md#L110-L129)는 구형 도구명을 설명문에 남겨 [산출물 검사](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/SKILL.md#L316-L322)에 걸릴 수 있고, 재실행 절차를 템플릿 A에 의존한다. [템플릿 C](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/orchestrator-template.md#L208-L248)에는 필수 테스트 시나리오가 없다. 구형 도구 설명은 전환 가이드에 두고 A·B·C 각각에 최초·부분·신규 실행과 정상·오류 테스트를 넣는다.
- [읽기 전용 검토자 예시](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/team-patterns.md#L182-L233)에는 범용 `Bash`가 포함돼 있다. 정적 검토는 읽기 도구만 허용하고 스크립트 실행이 필요한 검증은 분리한다. 필수 절차는 [서브에이전트의 skills 필드](https://code.claude.com/docs/en/sub-agents#preload-skills-into-subagents)나 명시적인 파일 읽기 지시로 연결한다.
- **통과 기준**은 각 템플릿으로 생성한 파일이 개별 검사를 통과하고, 읽기 전용 검토 후 대상 파일이 바뀌지 않는 것이다. 검증 도구가 부족하면 미검증 범위를 보고한다.

### 6. 회고에서 수정 전후를 비교한다

[evolve의 최종 보고](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/evolve/SKILL.md#L62-L83)는 다음 실행에서 기대되는 효과를 적는다. [테스트 지침](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/skill-testing-guide.md#L70-L75)은 기존 스킬을 고칠 때 수정 전 사본과 비교하도록 하지만, [A/B 예제](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/skills/harness/references/skill-testing-guide.md#L110-L156)는 기준 실행에 이전 버전 경로를 전달하지 않는다. 모의 사례 2개 중 1개의 기준 실행을 실패시켰을 때 반환 목록에도 채점한 1개만 남았다.

**통과 기준**은 같은 입력을 수정 전·후 버전으로 비교하고 전체·채점·미측정 건수와 미측정 이유를 함께 남기는 것이다. 비교하지 못한 효과는 예상으로 표시한다.

## P2 · 설치 안내와 배포 검사 정리

- [빠른 시작 52~55행](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/docs/quickstart.md#L52-L55)의 샘플을 작은따옴표로 감싼다. 위치 인자가 없는 zsh에서 `$80M`과 `$5M`은 각각 `M`, `M`으로, Bash에서는 `0M`, `M`으로 전달됐다. 작은따옴표로 두 금액이 보존되는 것을 확인했다.
- [직접 설치 안내](https://github.com/revfactory/harness/blob/92d9f1b29e7af81acebf51a9fcd1832e739a1414/README_KO.md#L58-L87)에 [설치 방식별 호출명](https://code.claude.com/docs/en/skills#how-a-skill-gets-its-command-name)을 표기한다. 플러그인은 `/harness:harness`와 `/harness:evolve`, 안내대로 복사한 개인 스킬은 폴더명 기준 `/harness`와 `/harness-evolve`다.
- [마켓플레이스](../.claude-plugin/marketplace.json)에 최상위 `description`을 추가한다. 임시 사본에서 이 변경만으로 `claude plugin validate --strict .claude-plugin/marketplace.json`의 종료 코드가 1에서 0으로 바뀌었다.
- 변경할 때마다 매니페스트, 참조 경로, 템플릿 필수 항목과 모의 사례를 자동 검사한다. 실제 호출 여부는 [Claude Code 플러그인 평가](https://code.claude.com/docs/en/plugin-evals)용 `evals/`에 별도로 두고, 비용 한도와 결과 공개 여부를 정해 실행한다.

## 기준본 검증 범위

플러그인 매니페스트는 `claude plugin validate --strict .claude-plugin/plugin.json`을 통과했다. [harness](../skills/harness/SKILL.md)와 [evolve](../skills/evolve/SKILL.md)의 이름·설명, 참조 문서 9개와 한·영 README의 버전 표시를 확인했다.

JavaScript 예제 10개는 `export` 선언을 조정해 Node.js의 비동기 함수 안에서 구문을 검사했다. 모의 실행에는 문서에서 추출한 코드와 고정 응답을 사용했고 `agent`, `parallel`, `pipeline`을 대체했다. 실제 Claude 모델 호출, 설치 후 전체 실행, 변경 전후 성능·비용 비교는 수행하지 않았다.

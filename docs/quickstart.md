# Quickstart — 첫 하네스 만들기

프로젝트에 맞는 에이전트와 스킬, 오케스트레이터를 만든 뒤 예시 작업을 실행한다. 에이전트 수는 작업에 맞춰 정한다.

터미널에서 `claude --version`으로 버전을 확인한다. 마켓플레이스를 쓰려면 GitHub에 접근할 수 있어야 한다. 일반 서브에이전트로 시작할 수 있다. 별도 [Agent Teams](https://code.claude.com/docs/en/agent-teams#enable-agent-teams)는 선택 사항이다. [워크플로](https://code.claude.com/docs/en/workflows)와 [Task 도구](https://code.claude.com/docs/en/tools-reference#task-tool-availability)가 없으면 메인이 실행 순서와 진행 상태를 관리한다.

## Step 1 — Claude Code 대화창에서 마켓플레이스 추가

```
/plugin marketplace add revfactory/harness
```

## Step 2 — Claude Code 대화창에서 플러그인 설치

```
/plugin install harness@harness-marketplace
```

설치 뒤에 새 세션을 연다. `/skills`에서 `/harness:harness`, `/harness:evolve`를 확인한다. [직접 설치](../README_KO.md)했으면 `/harness`, `/harness-evolve`로 호출할 수 있다. 설치 목록은 터미널에서 `claude plugin list`로 확인한다.

## Step 3 — 프로젝트 루트에서 하네스 생성

```
claude "핀테크 리스크 평가 팀 하네스 구성해줘"
```

다른 분야도 같은 방식으로 요청한다.

- `claude "build a harness for an e-commerce fraud-detection workflow"`
- `claude "오픈소스 저장소 기술 실사(due diligence)용 에이전트 팀 설계해줘"`

“하네스 현황만 보여줘”는 파일을 변경하지 않는다. 구축을 요청하면 현황 확인 후 필요한 역할, 스킬과 오케스트레이터를 생성하고 변경 범위를 알린다.

## Step 4 — 생성 파일 확인

```bash
ls -la .claude/agents/ .claude/skills/
```

생성 파일이 없다면 2단계에서 플러그인이 활성화됐는지 확인하고 대화창에서 `/harness:harness 핀테크 리스크 평가 팀을 구성해줘`로 직접 호출한다.

## Step 5 — 샘플 태스크 실행

터미널에서 다음 예시로 생성된 팀을 시험한다.

```
claude 'Ticket FIN-427: 신규 법인 고객(중견 제조사, 매출 $80M, 한국)이 $5M 운전자금
한도를 신청했다. (1) 신용 이력 적신호, (2) 기존 포트폴리오 대비 섹터 집중도,
(3) 규제 노출(공정위, 금융위)을 다룬 리스크 평가를 수행하고, go/no-go 권고가 담긴
1페이지 메모를 산출하라. 제공되지 않은 자료는 미확인으로 표시하라.'
```

금액의 달러 기호가 셸 변수로 해석되지 않도록 작은따옴표를 유지한다. 이 예시는 동작 확인용 가상 입력이다. 자료가 부족한 항목이 누락 또는 판단 보류로 남는지, `_workspace/runs/<id>/run_meta.json`에서 처리 범위를 확인할 수 있는지 살펴본다.

멀티에이전트 실행 전 검토 대상과 반복·호출 한도를 정한다. 기본값은 작은 규모로 유지하고 전수 실행이 필요할 때만 범위를 넓힌다.

## 다음 단계

- “지난 실행을 회고해줘”로 원인과 제안만 확인한다.
- “근거 누락을 하네스 검증 규칙에 반영해줘”로 기존 규칙을 수정하고 같은 입력에서 비교한다.
- v1을 사용한 적이 있으면 [전환 가이드](migration-v1-to-v2.md)를 참고한다.

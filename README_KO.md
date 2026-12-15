<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-2.2.0-brightgreen.svg" alt="버전 2.2.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License"></a>
  <img src="https://img.shields.io/badge/Claude_Code-Plugin-purple.svg" alt="Claude Code Plugin">
  <img src="https://img.shields.io/badge/실행모드-3종-teal.svg" alt="3 Execution Modes">
  <img src="https://img.shields.io/badge/패턴-6+품질패턴-orange.svg" alt="Patterns">
</p>

<p align="center">
  <a href="https://revfactory.github.io/harness-animation/">
    <img src="harness_reel_ko.gif" alt="하네스 15초 소개: 요청 한 줄이 에이전트 팀이 되는 과정" width="800">
  </a>
  <br>
  <sub>15초 모션 릴 · <a href="https://revfactory.github.io/harness-animation/">2분짜리 인터랙티브 애니메이션 보기 →</a></sub>
</p>

# Harness v2 — Claude Code를 위한 팀 아키텍처 팩토리

[English](README.md) | **한국어**

> **Harness는 Claude Code용 팀 아키텍처 팩토리입니다.** **"하네스 구성해줘"** 한 문장으로, 플러그인이 도메인 설명을 에이전트 팀과 그들이 쓸 스킬로 변환합니다.

## v2에서 달라진 것

v2는 현행 Claude Code 멀티에이전트 런타임에 맞춰 바닥부터 재구축했습니다:

- **실행 모드 3종.** 처리 순서와 반복 조건이 정해진 작업은 워크플로로 실행합니다. 후속 대화가 필요하면 같은 에이전트에 다시 요청하고, 독립적인 작업은 한 번씩 위임합니다.
- **검증 결과 추적.** 여러 관점에서 같은 후보를 찾으면 출처를 합쳐 한 번만 검증합니다. 수집·검증 실패와 판단 보류를 구분하고, 처리하지 못한 항목을 보고합니다.
- **실행 환경에 맞춘 협업.** 일반 서브에이전트는 ID로 다시 호출할 수 있습니다. 별도 [Agent Teams](https://code.claude.com/docs/en/agent-teams#enable-agent-teams)는 선택 사항이며, 공유 작업 도구를 쓸 수 없으면 메인 에이전트가 순서를 관리합니다.
- **합리적 모델 정책.** v1은 모든 에이전트를 `model: "opus"`로 고정했습니다. v2는 업무의 복잡도·작업 기간·자율성·응답 속도에 따라 에이전트별로 fable/opus/sonnet 티어를 선택하며, 무근거 일괄 지정을 금지합니다.
- **회고와 변경 분리.** `/harness:evolve`는 실행 경험을 정리합니다. 기존 규칙 변경을 요청하면 수정 전후를 같은 입력으로 비교하고, 측정하지 못한 항목도 알립니다.
- **v1 전환.** 실제로 사용 중인 구형 호출을 찾아 변경안을 제시합니다. 점검만 요청하면 파일을 변경하지 않습니다.

## 핵심 기능

- **에이전트 팀 설계** — 6가지 아키텍처 패턴(파이프라인, 팬아웃/팬인, 전문가 풀, 생성-검증, 감독자, 계층적 위임), 각 패턴에 최적 실행 모드 매핑
- **스킬 생성** — Progressive Disclosure로 컨텍스트를 효율 관리하는 스킬 자동 생성
- **오케스트레이션** — 데이터 전달 프로토콜(구조화 스키마, 파일, 메시지, 태스크), 에러 핸들링, resume 지원
- **검증 체계** — 트리거 검증, 드라이런, With-skill vs Without-skill A/B 테스트 (A/B 자체를 워크플로우로 구성 가능)
- **진화** — `/harness:evolve`가 사용 피드백을 측정 가능한 다음 세대 개선으로 변환

## 워크플로우

```
Phase 0: 현황 감사 (신규/확장/유지보수 분기 — v1 산출물 감지 포함)
Phase 1: 도메인 분석 (작업의 제어 흐름 형태 포함)
Phase 2: 실행 모드 & 팀 아키텍처 설계
Phase 3: 에이전트 정의 생성 (.claude/agents/)
Phase 4: 스킬 생성 (.claude/skills/)
Phase 5: 오케스트레이션 통합 & CLAUDE.md 포인터
Phase 6: 검증 및 테스트
Phase 7: 운영/유지보수 — 진화는 /harness:evolve
```

## 설치

### 마켓플레이스 설치

```shell
/plugin marketplace add revfactory/harness
/plugin install harness@harness-marketplace
```

### 글로벌 스킬로 직접 설치

저장소 루트에서 처음 설치할 때 사용합니다. 같은 이름의 개인 스킬이 있으면 먼저 내용을 확인하세요.

```shell
mkdir -p ~/.claude/skills
cp -R skills/harness ~/.claude/skills/harness
cp -R skills/evolve ~/.claude/skills/harness-evolve
```

| 설치 방식 | 구축·점검 | 실행 회고 |
| --- | --- | --- |
| 마켓플레이스 | `/harness:harness` | `/harness:evolve` |
| 위 경로에 직접 설치 | `/harness` | `/harness-evolve` |

처음 사용한다면 [빠른 시작](docs/quickstart.md)을 참고하세요. [워크플로](https://code.claude.com/docs/en/workflows)와 [공유 작업 도구](https://code.claude.com/docs/en/tools-reference#task-tool-availability)의 제공 여부는 세션에 따라 달라집니다.

## 사용법

```
하네스 개선 사항만 정리해줘
하네스 구성해줘
하네스 설계해줘
이 프로젝트에 맞는 에이전트 팀 구축해줘
```

생성된 하네스를 사용한 후:

```
하네스 회고해줘 / 이 피드백 하네스에 반영해줘
```

### 실행 모드 선택

| 모드 | 프리미티브 | 언제 |
|------|-----------|------|
| **워크플로우 오케스트레이션** | `Workflow` 스크립트 | 제어 흐름이 결정적: 열거 가능한 팬아웃, 검증 루프, 대규모, 구조화 출력 |
| **지속형 에이전트** | 에이전트 ID + `SendMessage`, 선택적으로 팀과 공유 작업 | 컨텍스트를 유지하는 장기 전문가, 반복 피드백·협상 |
| **서브에이전트 위임** | 단발 `Agent` 호출 | 결과만 필요한 병렬 위임 |

하네스는 단계마다 작업 간 의존 관계와 현재 세션에서 쓸 수 있는 도구를 확인해 실행 모드를 선택합니다.

## 산출물

```
프로젝트/
├── .claude/
│   ├── agents/          # 에이전트 정의 (누가)
│   │   ├── analyst.md
│   │   ├── builder.md
│   │   └── qa.md
│   └── skills/          # 스킬 (어떻게) + 오케스트레이터 1개 (누가 언제 어떤 순서로)
│       ├── analyze/SKILL.md
│       ├── build/SKILL.md
│       └── project-orchestrator/
│           ├── SKILL.md
│           └── scripts/  # 검토와 재사용 확인이 필요할 때 추가
├── _workspace/runs/     # 실행별 기록과 중간 산출물
└── CLAUDE.md            # 최소 포인터: 트리거 규칙 + 변경 이력
```

## v1에서 마이그레이션

“하네스 점검해줘”로 현재 구성을 먼저 확인하고 원하는 변경을 요청하세요. [전환 가이드](docs/migration-v1-to-v2.md)에 기존 설정 보존과 단계별 검증 방법을 정리했습니다.

## 선행 연구 결과 (v1)

15개 소프트웨어 엔지니어링 과제에 대한 통제 A/B로 구조화된 사전 설정이 LLM 코드 에이전트 출력 품질에 미치는 영향을 측정: 평균 품질 49.5 → 79.3 (+60%), 승률 15/15, 출력 분산 −32% (n=15, 저자 자체 측정, [revfactory/claude-code-harness](https://github.com/revfactory/claude-code-harness) 참조). 저자 측정 수치이므로 도입 결정 시에는 자체 파일럿 측정을 권장합니다.

## 라이선스

Apache 2.0

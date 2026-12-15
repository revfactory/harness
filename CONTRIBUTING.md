# Contributing to Harness

기여를 환영합니다. 이 문서는 짧습니다 — 규칙보다 원칙을 따릅니다.

## 원칙

1. **스킬은 에이전트를 위한 지시서다.** 사용자용 설명서·마케팅 문구·Claude가 이미 아는 일반 지식은 스킬에 넣지 않는다.
2. **컨텍스트는 공공재다.** SKILL.md 본문 500줄 이내, 세부는 `references/`로. 모든 문장이 토큰 비용을 정당화해야 한다.
3. **Why를 설명한다.** "ALWAYS/NEVER" 대신 이유를 쓴다. 이유를 알면 엣지 케이스에서도 올바르게 판단한다.
4. **현재 세션에서 지원하는 기능을 확인한다.** 선택 기능이 비활성화된 환경의 대안을 적는다. 구형 호출은 전환 가이드에서만 다루고, 개별 역할이 사용할 수 있는 모델을 확인한다.

## 로컬 검증

저장소 루트에서 Node.js 22로 [구조와 워크플로 테스트](tests/)를 실행한다. 패키지 설치나 모델 호출은 필요 없다.

```sh
node --test tests/*.test.mjs
```

Claude Code CLI가 있으면 플러그인, 마켓플레이스와 스킬도 각각 검사한다. [CI](.github/workflows/validate.yml)에서 같은 검사를 실행한다.

```sh
claude plugin validate --strict .claude-plugin/plugin.json
claude plugin validate --strict .claude-plugin/marketplace.json
claude plugin validate --strict skills
```

## 선택 사항 · 실제 호출 평가

[평가 사례](evals/)는 점검, 빈 프로젝트, 기존 QA 재사용, 회고, 피드백 반영, 산출물 수정과 일반 편집을 구분한다. 실제 모델로 실행하면 비용이 발생한다. 먼저 `fixture.sh`를 검토한다. `--scaffold`는 해당 스크립트를 실행하므로 신뢰하는 사본에서만 사용한다.

```sh
claude plugin eval . --scaffold --ablation none --runs 1 --no-publish --max-cost-usd 1 --allow-tools Write Edit
```

위 명령은 [플러그인 평가](https://code.claude.com/docs/en/plugin-evals)에서 스킬 호출 여부까지 채점하고 결과를 로컬 `evals/results/`에 둔다. 예시의 비용 한도는 1달러이며 이미 시작된 실행으로 초과할 수 있다. 중단한 사례는 미측정으로 기록한다. 한 사례만 시험하려면 `--allow-tools` 앞에 `--case audit-only`처럼 지정한다. CI에서는 모델 평가를 실행하지 않는다.

## PR 체크리스트

- [ ] 변경이 SKILL.md와 관련 references 간에 일관되는가 (한쪽만 고치지 않았는가)
- [ ] 트리거에 영향을 주는 description 변경이면 should-trigger / near-miss 쿼리로 검증했는가
- [ ] CHANGELOG.md에 항목을 추가했는가
- [ ] 버전 정합성: `plugin.json` = `marketplace.json` = README 뱃지

## 이슈

- 버그: 재현 프롬프트 + 기대/실제 동작 + `claude --version`
- 런타임 호환성 깨짐: `compat` 라벨 — 최우선 처리

## 응답 목표

- PR 1차 응답: 72시간 이내
- Issue 트리아지: 48시간 이내

커뮤니티 약속이며 유료 SLA가 아닙니다.

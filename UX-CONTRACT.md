# ETF Surf UX contract

## Business evidence

| Concern | Source | UI consequence |
|---|---|---|
| 탐색·비교 범위 | PROJECT.md, README.md | 등록된 33개 ETF, 비교 최대 3개; 전체 시장·성과 순위 아님 |
| 후보 선정·계산 | docs/rules.js, docs/data-core.js | 기존 규칙과 계산을 변경하지 않고 설명·수치로 표시 |
| 개인 정보·보존 | PROJECT.md, README.md | 로그인·서버 저장 없음. 설문 답변은 메모리에만 유지. 비교 선택(공개 종목코드)은 URL에만 유지 |
| 데이터 실패 | README.md, docs/update-status.js | 마지막 정상 자료 및 갱신 실패 표시, 자료가 없으면 복구·학습 링크 |
| 변경·삭제·결제·권한 | 해당 기능 없음 | 승인·CRUD·인증 계약 비적용 |

## Canonical UI Map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Table Selection | docs/app.js toggleSelection/updateSelection/renderTray | 비교 최대 3개, README | 첫 화면 + 비교 버튼 / 같은 지수 카드 일괄 / 목록 체크박스 / 상세 버튼 / 하단 트레이 / 비교 제외 | tests/surf.cjs + browser |
| Select/Listbox | docs/app.js filterSelect, native select | DESIGN.md | OS-owned popup, Korean option labels | browser keyboard/open popup |
| Form | docs/app.js validateForm | rules.js constraints + existing numeric input limits | 설문 필수 응답 / 금액 입력 | field error/browser tests |
| Scrollbar | docs/style.css global baseline | DESIGN.md | table/chart horizontal geometry | browser computed style |
| Toast | docs/app.js notify, index.html #toast | this contract | selection change / limit feedback | browser |

## Flow and state

- 설문 기반 개인별 후보 선정은 공개 서비스에서 중단한다. `/questionnaire`와 `/result` 직접 접속도 중단 안내만 표시하며 종목 후보·설문을 렌더하지 않는다. 주제·시장·지수에 대한 사용자 주도 필터만 제공한다. 예전 추천 함수의 회귀 테스트는 유지하지만 공개 라우터에는 연결하지 않는다. 이는 위험 축소 조치이며 법률 검토를 대체하지 않는다.

- 자료 현황은 가격 기준일·갱신 정보 펼침, 상품 상세의 갱신 현황 링크, 하단에서 접근한다. 상단 메뉴는 ETF 목록·배우기·비교 세 개다. query/state/page/ticker 조건은 URL에 저장하며 상품당 항목을 묶어 20개 상품씩 표시한다. 이것은 관리 목록 전용 페이지 처리이며 기존 20개 상품 탐색 정책은 유지한다.

- `#/data`의 자료 갱신 현황과 관리용 JSON 보고서는 data-health.js의 정책을 공유한다. `ticker` URL로 상품을 좁히며 기준일과 확인일을 구분한다. 점검만으로 날짜·원본을 변경하지 않는다. 미확보, 출처/날짜 확인 필요, 재확인 필요, 기록 확인을 문구로 구분한다. 관리 절차는 DATA-MAINTENANCE.md가 소유한다.

- 같은 지수 상품의 차이는 기존 peers 규칙으로 제한한다. peerDifferences는 현재 상품과 후보의 총보수·순자산·기타비용·환헤지·분배 방식·구성을 나란히 제공한다. 미검증 정책은 ‘미확보’이며 이름이나 일부 지급 기록에서 추정하지 않는다. 날짜가 다른 일부 구성으로 중복률이나 운용 차이를 계산하지 않는다.

- 상세 읽기 순서는 투자 대상 → 영향 요인 → 주요 위험 → 구성자료·기준일이다. 핵심 위험은 접지 않으며, 추가 점검 항목과 근거 상세만 native details로 펼친다. 구성 비중표와 구조 설명은 구분하며 기존 원문·기준일·확인일을 유지한다. 설명은 기존 productGuide/explanation에서 재사용하고 가격 갱신을 구성자료 갱신으로 간주하지 않는다.

- 홈은 상품 목록이다. 투자 대상 탭(전체·국내 주식·미국 주식·배당·반도체·채권·금리형·금)과 `#/?tab=…&q=…` 상태를 쓰고, 같은 지수·세부 유형끼리 카드로 묶는다. 위험 수준·목적으로 분류하지 않으며 변동 태그는 최근 1년 실제 가격 변동만 나타낸다. 주제별 안내(`#/guide?topic=…`)는 배우기에서 진입한다.
- 가이드의 시장·세부 유형은 등록 상품에서만 유도한다. CD·KOFR는 실제 종목에 대응하는 화면용 세부 유형이다. 주제 변경 시 시장 입력을 전체로 되돌리고 새 주제에 존재하는 시장만 제공한다. 폼 적용으로 URL을 확정하며, 홈에서 넘어온 주제를 다시 선택할 필요가 없다. 비교 선택은 기존 공용 updateSelection을 사용하므로 펼친 설명과 미적용 폼 입력도 유지한다.

- 탐색 필터(category/group/region/query)와 목록 보기(view)는 hash URL query로 저장한다. `/explore/<유형>` 기존 링크도 지원한다. 현재 URL을 새로고침하거나 뒤로가기해도 같은 결과가 나온다. 상품 상세에는 이전 탐색·가이드 조건으로 돌아가는 링크를 제공한다.
- 검색은 로컬 자료에 명시적인 찾기/Enter 제출을 사용한다. 한글 조합 Enter는 제출하지 않는다. 검색어가 있으면 지우기 버튼을 표시하고, 누르면 입력과 결과를 즉시 초기화한 뒤 입력으로 초점을 복구한다. 다른 필터는 유지한다.
- 33개 고정 카탈로그는 전체 표시한다. 무한 목록·서버 페이징은 없다. 향후 범위가 커지면 데이터 계약에 맞게 바꾼다. 결과 없음과 원본 자료 오류는 구분하며 각각 초기화/재시도를 제공한다.
- 비교 선택은 최대 3개. 네 번째 체크 시 실제 체크 상태를 되돌리고 제한 문구를 알린다. 선택·해제는 열어둔 설명과 입력을 유지한다. 비교 화면에서 제외하면 남은 제외 버튼 또는 빈 화면의 탐색 링크로 초점을 옮긴다.
- 비교 선택은 `#/compare?t=…`(공개 종목코드)로만 유지해 새로고침·공유 시 복원한다. localStorage·서버에는 쓰지 않는다. 설문 답변은 URL·localStorage에 쓰지 않는다. 하나 이상 담으면 하단 트레이에 표시하고 비교 화면에서는 숨긴다.
- 모든 폼은 novalidate. 설문 미응답은 그룹별 오류를 연결하고 첫 라디오로 초점을 이동한다. 금액은 기존 1,000~100,000,000원 및 1,000원 단위 제약을 따르며 인라인 오류와 aria-invalid/aria-describedby를 제공한다. 계산 실패 시 입력은 유지한다.
- 앱 이동은 제목·활성 메뉴·본문 초점을 갱신한다. 비교 선택은 화면 이동이 아니므로 전체 렌더를 하지 않는다. 스킵 링크는 hash 라우터의 경로를 바꾸지 않고 본문에 초점을 준다.
- 로딩·데이터 오류는 공용 자료 영역, 계산 자료 부족은 계산 결과 영역에 유지한다. 정적 자료만 사용하므로 검색의 비동기 경쟁·서버 저장·세션 만료·오프라인 저장 대기열은 비적용이다.

## Accessibility and verification

한국어 인터페이스, Asia/Seoul 시간 표기, native button/link/select/details/checkbox를 사용한다. 보이는 초점, 좁은 화면에서 페이지 전체 가로 넘침 방지, 폼 오류 연결, 글로벌 스크롤바, reduced-motion/forced-colors 경로를 유지한다. 비교·상세 차트의 가로 스크롤은 키보드 접근 가능하다.

정적 감사는 premium-ui.json의 소스와 명령을 사용한다. 실제 브라우저에서 검색·지우기·URL 복원·3개 한도·상세 설명 유지·오류 입력·네이티브 select·모바일을 별도로 확인한다. 계산 회귀는 기존 JavaScript 81개 설문 조합 및 Python 가격 갱신 테스트로 검증한다.

## 설명 자료 연결 · 2026-09-28

설명 상품은 검색·필터·상세·기본 정보 비교에 포함한다. 가격 없는 상품이 비교에 포함되면 공통 기간 성과와 차트를 계산하지 않고 이유를 표시한다. 미확보는 0으로 대체하지 않는다.

## 전체 등록 상품 구성자료 · 2026-09-28

일본 니케이225·유럽 유로스탁스50을 제외한 33개를 다룹니다. 28개는 공식 문서의 구성종목·비중, 5개는 투자 구조 설명입니다. 전체 종목의 최신 보유 비중을 확보했다는 뜻은 아닙니다. CD 자료의 시점 불일치 등 수치 근거가 불명확하면 구조 설명과 확인 사유를 표시하고 비중을 추정하지 않습니다.

## Soft blue · 2026-09-29

색상만 변경하며 필터·비교·URL 복원·자료 상태는 그대로 유지한다. 선택은 색과 문구로 표시하고 위험·오류의 의미색은 보존한다.

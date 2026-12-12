<div align="center">

# 🌊 ETF Surf

**나의 첫 ETF, 이해하고 선택하기**

국내 상장 ETF 33개의 가격과 구성을 매일 수집·검증하고,<br>
"무엇에 투자하고 무엇 때문에 움직이는지"를 입문자 눈높이로 보여주는 학습 사이트

[![Deploy](https://github.com/wjyi0615/etf-surf/actions/workflows/pages.yml/badge.svg)](https://github.com/wjyi0615/etf-surf/actions/workflows/pages.yml)
[![CI](https://github.com/wjyi0615/etf-surf/actions/workflows/ci.yml/badge.svg)](https://github.com/wjyi0615/etf-surf/actions/workflows/ci.yml)
[![Price refresh](https://github.com/wjyi0615/etf-surf/actions/workflows/update-prices.yml/badge.svg)](https://github.com/wjyi0615/etf-surf/actions/workflows/update-prices.yml)
[![Data audit](https://github.com/wjyi0615/etf-surf/actions/workflows/data-audit.yml/badge.svg)](https://github.com/wjyi0615/etf-surf/actions/workflows/data-audit.yml)

**[👉 사이트 바로가기](https://wjyi0615.github.io/etf-surf/)** · [모델 카드](docs/MODEL-CARD.md) · [운영 문서](OPERATIONS.md)

</div>

![ETF Surf 홈](docs/screenshots/home.png)

## 한눈에 보기

| 숫자 | 의미 |
|---|---|
| **33개** | 국내 상장 ETF. 국내·미국 주식, 배당, 채권, 금리형, 금, 반도체 |
| **매일** | 평일 가격 자동 수집 → 검증 → 상관·요인 재계산 → 배포 |
| **18,640개 · 불일치 0** | 저장소 개편 때 기존 종가 전체를 새로 받은 값과 재대조한 결과 |
| **551KB → 213KB** | 상품이 20개에서 33개로 늘어도 줄어든 공개 가격 번들 (gzip 123KB → 81KB) |
| **R² 0.75 vs 0.11** | 요인 모델 vs 기준 모델의 표본 밖 설명력 중앙값 (walk-forward) |
| **14쌍 ≥ 0.996** | 같은 지수 상품끼리의 주간 상관. 0.98 밑이면 가격 오류로 경보 |

> 추천이나 순위가 아니라 **이해를 돕는 도구**입니다. 개인별 적합성, 매매 시점, 투자 비중은 판단하지 않습니다.

## 주요 기능

<table>
<tr>
<td width="50%" valign="top">

**🧭 상관 지도**<br>
등록 ETF끼리 최근 1년 동안 얼마나 같이 움직였는지 히트맵으로 보여줘요. 비슷하게 움직인 상품끼리 자동으로 묶이고, 칸을 누르면 두 상품을 바로 비교해요.

![가격 상관 지도](docs/screenshots/correlation.png)

</td>
<td width="50%" valign="top">

**🤖 요인 분석 (ML)**<br>
상품의 주간 가격 변동을 국내 주식·미국 주식·원·달러·국내 채권·금 다섯 요인으로 나눠요. "미국 배당 ETF는 주가만큼 환율 영향도 컸다" 같은 설명을 숫자로 보여줘요.

![요인 분석](docs/screenshots/factors.png)

</td>
</tr>
<tr>
<td width="50%" valign="top">

**⚖️ 최대 3개 비교**<br>
공통 거래일 기준 가격 흐름, 확인된 비용·환헤지·분배 방식을 나란히 봐요. 금 현물과 금 선물처럼 "같은 금인데 왜 다르지?"를 확인할 수 있어요.

![금 현물 vs 선물 비교](docs/screenshots/compare.png)

</td>
<td width="50%" valign="top">

**📑 근거가 있는 정보만**<br>
- 모든 숫자에 **출처와 기준일**을 붙여요
- 확인하지 못한 값은 0으로 채우지 않고 **"미확보"**로 표시해요
- 구성자료 날짜가 불명확하면 비중을 추정하지 않아요
- 기준일이 지난 자료는 매주 자동 점검해 **이슈로 올려요**

</td>
</tr>
</table>

## 데이터 파이프라인

```mermaid
flowchart TD
    N["NAVER 일별 시세"] -->|"평일 3회 예약, 최근 40거래일"| C["종목별 CSV<br/>data/prices"]
    C -->|"과거 종가 수정 감지, 달력 일치 검사"| B["공개 번들<br/>docs/prices.js"]
    B --> S["주간 상관<br/>similarity.js"]
    B --> F["요인 모델 학습<br/>factors.js"]
    F --> G{"배포 게이트<br/>기준 모델보다 나은가"}
    S --> P["GitHub Pages"]
    G -->|"예"| P
    B --> P
    S -.->|"같은 지수 상관 0.98 미만"| I["자료 점검 이슈"]
    G -.->|"아니오: 이전 모델 유지"| I
    O["공식 출처<br/>fundamentals.js"] -.->|"기준일 경과"| I
```

- **전부 아니면 전무:** 한 종목이라도 수집에 실패하면 어떤 파일도 바꾸지 않고, 마지막 정상 가격을 유지해요.
- **공급자 수정 감지:** 이미 저장된 날의 종가가 바뀌어 오면 멈추고, 검토 후 `--full --accept-revisions`로만 반영해요.
- **재현 가능:** 상관·요인 결과는 가격 번들만으로 결정돼요. CI가 다시 계산해서 커밋된 파일과 다르면 실패해요.
- **나쁜 데이터가 자기 수정을 막지 않게:** 실제 데이터 기반 점검은 가격 갱신 작업 안에서는 건너뛰고, 이상은 이슈로 보내요.
- **빈 커밋 없음:** GitHub 예약 실행이 6~17시간씩 밀려서 예비 시각을 두었고, 새 거래일이 없으면 아무것도 커밋하지 않아요.

## 요인 모델 (ML)

| 항목 | 내용 |
|---|---|
| 목적 | 과거 주간 가격 변동을 다섯 시장 요인으로 **설명** (예측·추천 아님) |
| 요인 | 등록 ETF로 구성. 미국 주식·금은 원·달러를 빼서 환율 중복 제거 |
| 모델 | 요인 표준화 후 Ridge 회귀, 페널티는 walk-forward로 선택 |
| 평가 | 78주 학습 → 4주 예측을 반복하는 확장 창 표본 밖 R² |
| 배포 게이트 | 국내 주식 하나만 쓴 OLS보다 나을 때만 교체, 아니면 이전 모델 유지 |
| 모니터링 | 최근 52주 재학습으로 민감도 변화 감지, 날짜별 학습 기록 CSV |

자세한 입력·한계는 [모델 카드](docs/MODEL-CARD.md)에 있어요.

## 빠른 시작

별도 빌드나 API 키 없이 실행돼요.

```sh
# 미리보기
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs

# 테스트
node tests/surf.cjs
python3 -m unittest discover -s tests -p 'test_*.py'

# 재현성 확인 (가격 번들 → 상관·요인 결과)
python3 scripts/build_similarity.py --check
python3 scripts/build_factors.py --check
```

## 기술 스택

| 영역 | 사용 |
|---|---|
| 화면 | 바닐라 JavaScript, HTML, CSS (프레임워크·빌드 없음) |
| 데이터·ML | Python 표준 라이브러리만 사용 (numpy 없이 회귀·군집 직접 구현) |
| 자동화 | GitHub Actions: 가격 수집, CI, 주간 자료 점검, Pages 배포 |
| 테스트 | Node 회귀 테스트 + Python unittest, 합성 데이터로 시장 변화에 흔들리지 않게 |

## 저장소 구조

```text
docs/        사이트 (index.html, app.js, style.css) + 자동 생성 데이터 (prices, similarity, factors)
data/        가격 원본 CSV, 상품 표시 정보, 모델 학습 기록
scripts/     가격 수집, 상관 계산, 요인 모델, 자료 점검
tests/       JavaScript·Python 테스트
.github/     CI, 가격 갱신, 자료 점검, Pages 배포 워크플로
```

## 문서

| 문서 | 내용 |
|---|---|
| [OPERATIONS.md](OPERATIONS.md) | 제공 범위, 계산 기준, 갱신·배포, 작업 방식(브랜치·PR) |
| [docs/MODEL-CARD.md](docs/MODEL-CARD.md) | 요인 모델의 목적·평가·게이트·한계 |
| [DATA-MAINTENANCE.md](DATA-MAINTENANCE.md) | 공식 자료 확인·갱신 절차 |
| [REPRESENTATIVE-ETF-PLAN.md](REPRESENTATIVE-ETF-PLAN.md) | 상품 선정 범위와 근거 |
| [DESIGN.md](DESIGN.md) · [UX-CONTRACT.md](UX-CONTRACT.md) | 디자인과 화면 동작 기준 |
| [LEGAL-REVIEW.md](LEGAL-REVIEW.md) · [KRX-SOURCE-REVIEW.md](KRX-SOURCE-REVIEW.md) | 운영 범위와 자료 출처 검토 |

## 운영 범위

로그인·주문·계좌 연결·유료 자문이 없고, 비교 선택은 페이지 안에서만 유지돼요. 가격은 NAVER 저장 자료이며 분배금 재투자·세금·매매비용을 반영하지 않아요. 법적 적합성이나 데이터 재배포 허가를 보장하지 않으며, 검토 기록은 위 문서에 있어요.

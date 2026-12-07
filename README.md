# 단단콩 월 500 비서실

단단콩님의 12월 수익·마감을 채널별 카드로 한 화면에서 보는 모바일 웹앱.
홈 화면에 추가하면 앱처럼 전체 화면으로 열립니다.

- 주소: https://dandankong95.github.io/dandankong-office/
- 구성: 정적 HTML/CSS/JS (빌드 없음) · GitHub Pages `main` / `(root)`
- 디자인: 라벤더·피치 파스텔 위젯 (시안 3) — 라벤더→피치 그라데이션, 26px 둥근 카드,
  코랄 `#FF758F`·라벤더 `#9D7BFF` 포인트, 떠 있는 도크형 탭바, 코랄 알약 활성 탭

## 구조

| 파일 | 역할 |
| --- | --- |
| `index.html` | 앱 껍데기 (헤더·도크 탭바·바텀시트 자리·배경 블롭) |
| `styles.css` | 화면 스타일 (파스텔 위젯 카드 UI) |
| `app.js` | `data.json` 을 읽어 화면을 그림 |
| `data.json` | **화면에 보이는 모든 숫자·문구** |
| `manifest.json` | 홈 화면 추가용 설정 (이름·아이콘·테마색) |
| `sw.js` | 오프라인 캐시 (`data.json`·문서는 네트워크 우선) |
| `icons/` | 앱 아이콘 192·512·maskable·180 |
| `assets/dandankong-avatar.jpg` | 단단콩 캐릭터 (헤더 원형 아바타, 얼굴 중심 크롭) |
| `assets/dandankong-hero.jpg` | 홈 상단 히어로 배너 (왼쪽 흰 페이드 + 캐릭터 오른쪽) |

## 화면

- **홈** — 히어로 배너(구름이 말풍선 + LIVE 배지) → 12월 목표 카드(진행바 + 4칸 요약 스트립) →
  채널 2열 카드(인스타그램 / 네이버 클립 / 네이버·구글 블로그 / 유튜브 6채널 / 체험단·기자단 / 크몽·제휴·스톡 / 공모전·출품 / 샤오홍수,
  카드 수가 홀수면 마지막 카드가 한 줄을 다 씀) → 미니 웹툴(눌러서 바로 쓰는 도구 링크) → 오늘 남은 마감 → 다음 입금
- **수익·정산** — 월 목표 진행률, 이번 달 입금 예정, 다음 달 입금, 미입금·문의 중, 적립 중인 포인트
- **할 일·마감** — 오늘 마감 전체 목록(체크), 다가오는 일정, 체험단·기자단
- **가계부** — 월별 수입/지출/잔액, 간편 입력, 카테고리 비중, JSON 백업.
  `data.json` 의 `goal.payouts[]` 를 고정 `id` 로 읽어와 **카테고리 「정산」 수입**으로 자동 반영한다
  (메모는 `엠도씨 원고료 (12/01 입금완료)` 처럼 플랫폼 + 입금 상태). 달이 다르면 그 달 탭에 들어간다.
  한 번 지운 정산은 `localStorage` 에 기록해 다시 담지 않고, 상단 **「정산 내역 동기화」** 로 새 정산을 즉시 가져온다.
- 채널 카드의 `상세 보기 →` 를 누르면 바텀시트로 상세가 열립니다.

## 매일 업데이트하는 법

1. `data.json` 만 고친다 (금액·할 일·일정·채널 메모).
2. 커밋하고 push 한다.
   ```bash
   cd work/dandankong-office
   git add -A && git commit -m "data: 12/02 브리핑 반영" && git push
   ```
3. 1~2분 뒤 페이지를 새로 고치면 반영된다.

`app.js` 는 데이터 구조만 알면 되므로, 브리핑 자동화는 `data.json` 한 파일만 덮어쓰면 됩니다.

### data.json 필드

- `asOf` / `asOfLabel` / `asOfNote` — 기준일과 헤더·하단 안내 문구
- `owner.bubbleLines[]` — 히어로 말풍선 문구. `{left}` `{total}` `{done}` 이 실제 건수로 바뀐다
- `owner.bubbleDone[]` — 남은 마감이 0일 때 말풍선
- `owner.liveLabel` — LIVE 배지 문구 (`LIVE`), 옆에 기기 현재 시각이 붙는다
- `goal.amount` — 이번 달 목표 금액, `goal.confirmed` — 입금 예정 확정 합계
- `goal.month` — 목표가 가리키는 달(`2026-12`). 수익·정산 탭은 이 달의 `payouts` 만 "입금 예정" 에 보여 주고 나머지는 "다음 달 입금" 으로 나눈다
- `goal.payouts[]` — `id`, `date`, `dateLabel`, `name`, `amount`, `status` (첫 항목이 "다음 입금" 알약)
  - `id` 는 **고정값** (예: `settle-2026-12-05-revu`). 가계부 정산 수입이 이 `id` 로 중복 없이 맞춰진다. 날짜·금액·이름이 바뀌어도 `id` 는 그대로 둔다.
- `goal.pending[]` — 미입금·문의 중 건
- `goal.points[]` — 적립 중 포인트 (`name`, `value`)
- `today.items[]` — 오늘 마감 (`id`, `title`, `tag`, `note`, `tone`, `done`)
  - `done: true` 면 처음부터 완료로 보인다. 나머지는 눌러서 체크한다 (기기에 저장).
- `upcoming[]` — 다가오는 일정 (`date`, `dateLabel`, `title`, `tone`)
- `channels[]` — 채널 카드 (`id`, `icon`, `tint`, `name`, `count`, `lines[]`, `detailTitle`, `detailLead`, `rows[]`, `footnote`)
  - 홈 그리드에는 이 배열 순서대로 2열로 놓인다. `lines[]` 는 카드에 보이는 3줄 요약.
- `miniTools[]` — 미니 웹툴 링크 카드 (`id`, `icon`, `name`, `desc`, `url`, `badge`, `tint`, `note`)
  - 홈 채널 그리드 아래에 배열 순서대로 한 줄씩 놓인다. 카드를 누르면 `url` 이 새 탭으로 열린다.
  - 도구를 더할 때는 이 배열에만 한 항목 추가하면 된다 (예: `luck-2027` → 2027 정미년 재물운 테스트).

`tone` 값: `coral` `mint` `lavender` `peach`
`tint` 값: `rose` `lavender` `mint` `peach` `purple` `amber`

### 규칙

- **숫자는 실제 확인값만** 넣는다. 추정·희망 금액은 넣지 않는다.
- 확정 금액이 바뀌면 `goal.confirmed` 와 `payouts` 를 같이 고친다 (합계가 맞아야 함 — 2026-12-07 기준 12월 8건 `119,697원`).
- 새 정산이 생기면 `payouts` 에 `id` 와 함께 **한 줄 추가만** 하면 된다. 가계부는 앱을 열 때·"정산 내역 동기화" 를 누를 때 자동으로 그 달 탭에 담는다.
- `today.items` 의 `id` 는 그날 안에서만 고유하면 된다. 체크 상태는 날짜가 바뀌면 초기화된다.
- `sw.js` 의 `CACHE` 이름(`dd-office-v9`)은 `styles.css`/`app.js`/`index.html` 을 고쳤을 때 한 단계 올린다. (`index.html` 의 `?v=` 쿼리도 같이)

## 로컬 미리보기

```bash
cd work/dandankong-office && python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

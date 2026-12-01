# 단단콩 월 500 비서실

단단콩님의 12월 수익·마감을 한 화면에서 보는 모바일 웹앱.
홈 화면에 추가하면 앱처럼 전체 화면으로 열립니다.

- 주소: https://dandankong95.github.io/dandankong-office/
- 구성: 정적 HTML/CSS/JS (빌드 없음) · GitHub Pages `main` / `(root)`

## 구조

| 파일 | 역할 |
| --- | --- |
| `index.html` | 앱 껍데기 (헤더·탭 바·바텀시트 자리) |
| `styles.css` | 화면 스타일 (파스텔 카드 UI) |
| `app.js` | `data.json` 을 읽어 화면을 그림 |
| `data.json` | **화면에 보이는 모든 숫자·문구** |
| `manifest.json` | 홈 화면 추가용 설정 (이름·아이콘·테마색) |
| `sw.js` | 오프라인 캐시 (`data.json` 은 항상 네트워크 우선) |
| `icons/` | 앱 아이콘 192·512·maskable·180 |
| `assets/gurumi-office.jpg` | 구름이 캐릭터 일러스트 |

## 매일 업데이트하는 법

1. `data.json` 만 고친다 (금액·할 일·일정·채널 메모).
2. 커밋하고 push 한다.
   ```bash
   cd work/dandankong-office
   git add data.json && git commit -m "data: 12/02 브리핑 반영" && git push
   ```
3. 1~2분 뒤 페이지를 새로 고치면 반영된다.

`app.js` 는 데이터 구조만 알면 되므로, 브리핑 자동화는 `data.json` 한 파일만 덮어쓰면 됩니다.

### data.json 필드

- `asOf` / `asOfLabel` / `asOfNote` — 기준일과 하단 안내 문구
- `goal.amount` — 이번 달 목표 금액, `goal.confirmed` — 입금 예정 확정 합계
- `goal.payouts[]` — `date`, `dateLabel`, `name`, `amount`, `status`
- `goal.pending[]` — 미입금·문의 중 건
- `goal.points[]` — 적립 중 포인트 (`name`, `value`)
- `today.items[]` — 오늘 마감 (`id`, `title`, `tag`, `note`, `tone`)
- `upcoming[]` — 다가오는 일정 (`date`, `dateLabel`, `title`, `tone`)
- `channels[]` — 채널 카드 (`id`, `icon`, `tint`, `name`, `summary`, `count`, `detailTitle`, `detailLead`, `rows[]`, `footnote`)

`tone` 값: `coral` `mint` `sky` `lavender` `amber` `rose`

### 규칙

- **숫자는 실제 확인값만** 넣는다. 추정·희망 금액은 넣지 않는다.
- 확정 금액이 바뀌면 `goal.confirmed` 와 `payouts` 를 같이 고친다 (합계가 맞아야 함).
- `today.items` 의 `id` 는 그날 안에서만 고유하면 된다. 체크 상태는 날짜가 바뀌면 초기화된다.
- `sw.js` 의 `CACHE` 이름(`dd-office-v1`)은 `styles.css`/`app.js` 를 고쳤을 때 한 단계 올린다.

## 로컬 미리보기

```bash
cd work/dandankong-office && python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

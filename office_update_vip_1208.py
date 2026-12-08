# -*- coding: utf-8 -*-
"""비서실 data.json — 12월 머니 클럽(멤버십) 반영"""
import json, io, sys

P = "data.json"
d = json.load(open(P, encoding="utf-8"))

PRODUCT_URL = "https://www.latpeed.com/products/O049k"
VIP_URL = "https://dandankong95.github.io/dandan-vip/"

# 1) 미니 웹툴 20호 — 맨 앞에 추가
new_tool = {
    "id": "vip-2026",
    "icon": "👑",
    "name": "단단콩 머니 클럽 · 유료 멤버십",
    "desc": "유료 멤버십 랜딩 — 12월 패스 9,900원(래피드 실제 결제 버튼, HTTP 200 확인)과 무료 샘플 3건(12월 공모전 TOP3 · 지금 신청되는 지원금 3건 · 부업 첫 달 체크리스트 8개), 혜택 4카드(주 2회 큐레이션·매달 새 호·복붙 템플릿·멤버 페이지) · 크림·샴페인 골드 톤, 접이식 샘플·FAQ, 모바일 하단 고정 구매 버튼 · 하단에 쇼룸·픽·타로·복채 연결 · 본편 PDF A4 9쪽(지원금 8종·공모전 19건·부업 6곳·체험단 4가지·7일 플랜)",
    "url": VIP_URL,
    "badge": "NEW",
    "tint": "amber",
    "note": "12/08 배포 · 미니 웹툴 20호",
}
assert not any(t["id"] == "vip-2026" for t in d["miniTools"])
d["miniTools"].insert(0, new_tool)
while len(d["miniTools"]) > 20:
    d["miniTools"].pop()

# 2) 래피드 상품 수 최신화 (11종)
ch = d["channels"][6]
for r in ch["rows"]:
    if r["name"] == "래피드":
        r["value"] = "판매 중 11종"
        r["note"] = (
            "12월 패스 「단단콩 12월 머니 클럽 패스 · 지원금·공모전·부업 알짜 리포트 PDF (9쪽, 2026년 12월호)」 "
            "9,900원 추가 (12/08 등록 · " + PRODUCT_URL + " · 라이트테마 · HTTP 200 확인) · "
            "첫 문장 후킹 카피 100선 7,900원 · 2027 플래너 5,000원 · 제목카피 120선 9,900원 · "
            "AI프롬프트 50선 9,900원 · 체험단후기 템플릿 7,900원"
        )
    if r["name"] == "래피드 복채 · 2027 행운 배경화면":
        pass
for i, line in enumerate(ch.get("lines", [])):
    if "래피드" in line:
        ch["lines"][i] = line.replace("래피드 10종", "래피드 11종")

dep = d["company"]["departments"][1]
dep["status"] = dep["status"].replace("래피드 6종 판매 중", "래피드 11종 판매 중")
dep["foot"] = dep["foot"].replace("래피드 6종", "래피드 11종")
for r in dep["rows"]:
    if r["name"] == "래피드":
        r["value"] = "11종"
        r["note"] = ("플래너·카피·프롬프트·체험단 템플릿 PDF 9종 + 복채·응원커피 2종 · "
                     "12/08 「12월 머니 클럽 패스」 9,900원 추가 → 유료 멤버십 첫 상품")

# 3) 오늘 항목 추가
d["today"]["items"].insert(0, {
    "id": "d16",
    "title": "단단콩 머니 클럽(유료 멤버십) 개설 — 12월 패스 9,900원 판매 중",
    "tag": "신규 등록",
    "tone": "mint",
    "done": True,
    "note": ("12/08 17:4x · 래피드 " + PRODUCT_URL + " 「단단콩 12월 머니 클럽 패스 · 지원금·공모전·부업 알짜 리포트 PDF (9쪽)」 "
             "9,900원 등록·공개(결제 0건, HTTP 200 확인) · 본편 직접 제작: 지원금 8종 자격·금액 표, 공모전 마감 캘린더 19건, "
             "부업 채널 6곳 수수료 비교, 체험단 4가지, 7일 실행 플랜 · 멤버십 랜딩 " + VIP_URL + " "
             "(혜택 4 · 무료 샘플 3 · 구매 버튼 · 쇼룸/픽/타로/복채 연결, 크림·샴페인 골드) · "
             "정기 구독(자동결제)은 래피드 Pro(월 3만원) 필요 — Pro 체험 12/11 종료라 이번엔 호별 패스로 운영"),
})

d["asOf"] = "2026-12-08T18:05:00+09:00"
d["asOfLabel"] = "12월 8일 화요일"

json.dump(d, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("updated")
print("miniTools:", len(d["miniTools"]), d["miniTools"][0]["id"], d["miniTools"][0]["name"])

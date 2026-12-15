# 프로젝트 메모 (Claude Code용)

## 무엇을 만드는가
초등 1학년 딸(하린)이 갤럭시 탭 + S펜으로 쓰는 그림 그리기 앱 **「하린이의 캔버스」**.
순수 HTML/CSS/JS PWA. GitHub Pages로 배포하고, push하면 태블릿에서 다음 실행 때 자동 반영된다.

## 결정 사항 (2026-12-15)
- 프레임워크·빌드 없음. `index.html`, `css/style.css`, `js/templates.js`(도안), `js/app.js`(앱 전체).
- 기기: 갤럭시 탭, S펜. 가로 기본, 세로도 지원(CSS `orientation` 미디어쿼리로 배치 전환).
- 저장: IndexedDB `harin-canvas` (store `meta`=목록·썸네일, `data`=그림 PNG·사진). 설정은 localStorage `harin_prefs_v1`.
  마지막 그림 id는 `harin_last`. 그리고 1.5초 뒤 자동 저장.
- 종이 크기: 가로 1920x1200, 세로 1200x1920 (태블릿 16:10).
- 레이어: bg(종이) → guide(따라 그리기 흐린 선) → paint(그림) → stroke(그리는 중인 획) → line(색칠공부 선, 맨 위).
- 되돌리기: 바뀐 사각형 영역만 before/after로 저장(최대 60단계, 약 180MB).
- MathPet과 연계하지 않음.

## 기능
- 펜 14종: 연필, 사인펜, 색연필, 크레용, 물감 붓, 붓펜, 형광펜, 스프레이, 네온펜, 무지개펜, 반짝이펜, 점선펜, 하트별펜, 비눗방울.
  `PENS` 배열에 `{id,name,alpha,blend?,draw(ctx,a,c,b,w,st,color)}` 추가하면 새 펜이 생김(버튼 미리보기 자동).
- 도구: 지우개, 채우기(도안 선을 벽으로 사용), 스티커(이모지), 도형(선·원·네모·세모·별·하트, 선/채우기), 스포이드.
- 굵기·진하기: 드래그 슬라이더(가로/세로 자동). 굵기는 1~100, 제곱 곡선.
- 색: 48색 팔레트 + 최근 색 + HSV 색 만들기.
- S펜: 필압(설정에서 끄기 가능), 펜 버튼 누르고 그리면 지우개, "펜으로만 그리기"(기본 켬, 손바닥 무시).
  두 손가락 = 확대·이동, 🔍맞춤 = 원래 크기.
- 대칭: 끔 → 좌우 → 네 방향.
- 도안(`js/templates.js`): 26종, 5분류(쉬워요/동물 친구/공주·요정/간식/자연·집). 모두 직접 그린 오리지널.
  - 색칠하기: 선이 맨 위, 채우기 도구 자동 선택.
  - 따라 그리기: 단계별 안내(회색=지난 단계, 분홍=이번 단계). `steps: [[안내문, SVG], ...]`, 겹침 순서는 `order`.
  - ⭐ 내 도안(2026-12-15): 태블릿에서 PDF·그림·사진을 여러 개 한 번에 가져와 IndexedDB `mytpl`에 저장(흰 여백 자동 잘라냄, 최대 1600px).
    PDF는 `vendor/pdfjs`(pdf.js 4.10.38, Apache-2.0)를 필요할 때만 불러옴. 선 그림이면 진한 부분을 그대로 선으로, 사진이면 소벨 윤곽선.
- 저작권 있는 캐릭터 도안(치이카와 등)은 public 저장소에 넣지 않음 → 태블릿에서 "⭐ 내 도안 → 도안 추가하기"로 직접 가져옴(기기 안에만 저장).
- 따라 그리기 도구(2026-12-15, v0.3): 도안 진하기 슬라이더(`tpl.op`, 8~95%), "🖍️ 색칠하기로" 버튼 → 아이가 그린 선을
  `tpl.kind='mine'`(선 이미지는 `doc.photo`)으로 맨 위 선 층에 올려 채우기 벽으로 사용. ✕로 빼면 선이 그림으로 되돌아감.
- `js/app.js`는 `type="module"`로 로드(pdf.js 동적 import 때문).
- 내 그림(갤러리), 사진 저장(다운로드 → 갤러리 Download 폴더, 공유하기).

## 작업 폴더 / 여러 PC에서 작업
- 원본은 GitHub 저장소 `max4352fjrmfocm-droid/HarinCanvas` (public). MathPet과 별도 저장소.
- 집 PC 권장 폴더: `C:\Users\max43\HarinCanvas` / 회사 PC도 같은 방식.
- 처음 한 번: `gh repo clone max4352fjrmfocm-droid/HarinCanvas` → 그 폴더를 Claude Code로 열기.
- 작업 시작 전 `git pull`, 작업 끝나면 commit + push. 결정 사항은 이 파일에 계속 기록.
- 클라우드(claude.ai/code) 세션에서는 저장소를 선택해서 시작하면 됨.

## 디자인 (v0.4, 2026-12-15)
- 클레이모피즘 테마: `css/style.css` 맨 아래 "클레이 테마" 블록(변수 `--clay`, `--clay-sm`, `--clay-in`).
- 글꼴: Jua(OFL) 자주 쓰는 한글 2,350자 + 영문만 담은 `fonts/jua.woff2`(약 350KB). 없는 글자는 기본 글꼴로 대체.

## 배포 / 업데이트
- `sw.js`: 네트워크 우선 + 캐시 폴백. 캐시명 `harin-canvas-v1` — 파일 목록이 바뀌면 버전 올릴 것.
- GitHub Pages(main 브랜치 루트). 저장소는 public이어야 무료 Pages 사용 가능.
- 태블릿 설치: 크롬으로 주소 열기 → ⋮ 메뉴 → "홈 화면에 추가"/"앱 설치".
- 아이콘: `python3 tools/make_icons.py` (Pillow).

## 미리보기
- `python3 -m http.server 8765` 후 http://localhost:8765/ (집 PC에 Python이 없으면 MathPet의 `tools/serve.ps1` 복사해서 사용).

## 다음에 할 만한 것
- 도안 추가(계절·명절, 탈것, 바다 친구)
- 레이어(배경/그림 분리), 그림 다시보기(타임랩스)
- 효과음 다양화

## 디자인 스킬 (2026-12-15)
- UI/UX Pro Max 스킬(ui-ux-pro-max-cli 2.15.0, nextlevelbuilder) 프로젝트 설치: `.claude/skills/` (ui-ux-pro-max, design, design-system, ui-styling, brand, banner-design, slides).
- 검색 예: `python3 .claude/skills/ui-ux-pro-max/scripts/search.py "kids drawing app" --design-system -f markdown`
- 업데이트: `npx ui-ux-pro-max-cli update` (외부 패키지이므로 업데이트 전 변경 내용 확인).

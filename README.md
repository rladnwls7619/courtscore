# 🏀 코트스코어 (CourtScore)

코트에서 **여러 대의 폰을 하나의 전광판으로** 묶어 쓰는 멀티 스포츠 실시간 점수판 PWA.
방 코드 + 비밀번호로 연결하고, 한 폰이 점수를 누르면 다른 폰의 전광판·타이머가 즉시 같이 움직입니다.
농구는 폰 카메라로 골대를 비춰 **골이 들어가면 자동으로 점수**가 올라갑니다.

- **라이브**: https://courtscore-live.vercel.app
- **저장소**: https://github.com/rladnwls7619/courtscore
- **Vercel 프로젝트**: `courtscore-live` (main 푸시 시 자동 배포)
- **기술**: Next.js 16 (App Router) · Tailwind CSS 4 · Supabase Realtime(Broadcast·Presence) · Vercel
- **비용**: 전부 무료 티어 (기존 SpotGuess Supabase 프로젝트의 Realtime만 사용, 새 테이블 없음)

## 지원 종목

| 종목 | 타이머 | 점수 | 특징 |
| --- | --- | --- | --- |
| 🏀 농구 | 4쿼터 × 10분, 휴식 2분 | +1 / +2 / +3 | 파울·타임아웃, **카메라 골대 자동 감지** |
| ⚽ 풋살·축구 | 전·후반 × 25분, 휴식 10분 | +1 | 골, 타임아웃 |
| 🏸 배드민턴·탁구 | 세트제(타이머 선택) | +1 랠리 | 11/15/21/25점, 듀스(2점 차), 21점제 상한 30 |
| 🏐 배구·족구 | 세트제 | +1 랠리 | 25점, 마지막 세트 15점, 3·5세트 승부 |
| ⏱️ 자유 매치 | 커스텀(분) | +1 / +2 | 파울·타임아웃 선택 |

방 만들기에서 쿼터 수·쿼터 시간·휴식 시간·세트 목표 점수·세트 방식·타이머 사용 여부를 직접 바꿀 수 있습니다.

## 쓰는 법

1. **방 만들기** — 종목 선택, 방 이름(예: 부천체육관 1코트), 방 코드(자동/직접), **비밀번호 4자리**, 팀 이름·색상, 경기 규칙.
2. **폰마다 역할 선택** — 입장할 때 역할을 고릅니다.
   - 🎛️ **전광판 / 컨트롤러** : 점수·타이머·쿼터·휴식·되돌리기를 조작
   - 📷 **카메라 자동 감지** : 골대를 비추고 자동 득점 (농구 방)
   - 🪑 **벤치 / 관전** : 큰 전광판만 보기 (조작 불가)
3. **같이 보기** — 같은 코드·비밀번호로 들어온 모든 폰에 점수·타이머·쿼터·세트가 1초 안에 반영됩니다.
4. 나중에 역할은 헤더 `⋯` → **역할 바꾸기**로 언제든 교체할 수 있습니다.
5. 점수판에서 **🏠 홈** 버튼 한 번이면 방 현황(방 목록)으로 나갑니다. 방 정보는 폰에 남아 있어 홈의 “이 폰에서 최근에 연 방”에서 바로 이어서 들어올 수 있습니다.

### 홈 화면에 추가 (아이폰)
사파리에서 열고 **공유 → 홈 화면에 추가**. 전체 화면(standalone)으로 열리고, 경기 중에는 **Screen Wake Lock**으로 화면이 꺼지지 않습니다(지원 브라우저).

## 실시간 동기화 방식

- **Supabase Realtime Public Channel** `match-room-<코드>` 하나로 상태를 주고받습니다. DB 테이블을 만들지 않아 기존 프로젝트 데이터에 손대지 않습니다.
- 방 상태(점수·세트·쿼터·타이머·파울·타임아웃·되돌리기 스냅샷)는 `rev`가 붙은 JSON 한 덩어리입니다. 새 상태는 `rev`가 더 크거나(같으면 `updatedAt`이 최신일 때)만 적용하는 **last-write-wins** 방식이라, 동시에 눌러도 화면이 어긋나지 않습니다.
- **타이머는 시각 동기화**: 남은 시간이 아니라 `endsAt`(종료 epoch)을 공유하고 각 폰이 로컬에서 계산하므로, 폰마다 시계가 조금 달라도 화면의 초침이 일치합니다.
- **입장 비밀번호**: 각 폰이 `SHA-256(코드:비밀번호)` 해시만 주고받고, 방 안의 기기가 해시를 비교해 맞을 때만 상태를 넘깁니다. 틀리면 `deny`가 돌아와 "비밀번호가 맞지 않습니다"로 거부됩니다.
- **활성 방 목록**: Realtime Presence(`match-lobby`)로 각 방의 접속 기기가 코드·이름·종목을 실어 두면 홈 화면이 그것을 모아 보여 줍니다. 기기 수까지 표시됩니다.
- **끊김 복구**: WebSocket이 끊기면 4초 뒤 자동 재연결하고, 방 상태는 폰의 `localStorage`에도 남겨 새로고침·재입장 시 즉시 복원됩니다.

> 리스너가 없는 상태에서 서버에 남는 방은 없습니다(DB 없음). 방을 만든 폰이 켜져 있는 동안만 목록에 보이고, 경기 중 폰들은 각자 상태를 들고 있으므로 한 대가 나가도 나머지가 계속 진행됩니다.

## 카메라 자동 감지

- **카메라 켜기 버튼을 누른 순간** `getUserMedia`를 호출합니다(iOS 사파리는 페이지가 뜨자마자(제스처 없이) 부르면 권한 창 없이 막는 경우가 있음).
- `facingMode`는 `{ ideal: 'environment' }`로 열고, 실패하면 제약을 단계적으로 넓혀 `{ video: true }`까지 재시도합니다.
- `<video>`에 `playsInline · muted · autoPlay`(＋`webkit-playsinline`)를 주고, `srcObject` 할당 뒤 `await video.play()`를 여러 번 재시도합니다.
- 열리지 않으면 원인별 안내를 화면에 그대로 보여 줍니다 — 카카오톡·인스타 등 인앱 브라우저, 권한 거부(설정 → Safari → 카메라), 다른 앱이 사용 중, https 아님. 인앱이면 “Safari로 열기”와 **링크 복사** 버튼을 제공합니다.
- 160×120으로 줄인 프레임의 ROI 안에서 픽셀 변화 비율을 계산 → 연속 2프레임 이상 임계값을 넘고 **쿨다운(2·3·5초)**이 지나면 지정한 팀에 +1/+2/+3을 자동 기록하고 효과음이 납니다.
- **민감도·감지 영역 크기** 슬라이더로 오인식을 조절하고, 잘못 잡히면 **↩ 잘못 잡았어요** 버튼으로 즉시 되돌립니다.
- `object-fit: cover`로 잘리는 화면과 감지 좌표를 보정해, 화면에서 맞춘 사각형이 실제 감지 영역과 일치합니다.
- 카메라가 없는 환경에서는 **🧪 테스트** 버튼으로 합성 장면(공이 림을 통과)으로 감지 동작을 확인할 수 있습니다.
- 카메라 역할 폰은 `…?view=camera`로 열면 바로 카메라 화면으로 시작합니다.

## PWA

- `manifest.webmanifest` (standalone, 테마 `#070d18`, 192/512/1024 maskable 아이콘, apple-touch-icon 180)
- `apple-mobile-web-app-capable`, `theme-color`, `viewport-fit=cover` + safe-area 대응
- 서비스 워커(`public/sw.js`): 앱 껍데기만 캐시, 실시간 데이터는 항상 네트워크

## 구조

```
app/
  layout.tsx            메타데이터·PWA 설정·서비스 워커 등록
  page.tsx              홈 (방 만들기/참여, 활성 방 목록)
  create/page.tsx       방 만들기 (종목·코드·비밀번호·팀·규칙)
  room/[code]/page.tsx  방 화면 진입점
components/
  RoomClient.tsx        방 연결·상태·역할·타이머·실시간 처리
  ScoreCard.tsx         팀별 점수 카드 (점수 버튼 포함)
  CameraView.tsx        카메라 자동 감지 화면
  JoinGate.tsx          비밀번호 + 역할 선택 입장 화면
  InstallTip.tsx / SWRegister.tsx
lib/
  sports.ts             종목 정의(쿼터·세트·점수 버튼·기본 규칙)
  game.ts               상태 생성·득점·세트 판정·타이머·되돌리기
  net.ts                Supabase Realtime 룸/로비 연결, 비밀번호 해시, 방 코드
  detect.ts             프레임 차이 감지기 + 데모 장면
  sound.ts / wakelock.ts / storage.ts / colors.ts / types.ts
public/
  manifest.webmanifest · sw.js · 아이콘 · preview.html(390/430 미리보기)
supabase/match_schema.sql  (DB 저장 버전으로 확장할 때 쓰는 스키마 초안 — 현재 미사용)
```

## 개발·배포

```bash
cd projects/match-sync
npm install
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:3000
npm run build && npm start
```

`main`에 푸시하면 Vercel 프로젝트 `courtscore-live`가 자동으로 배포합니다.
환경변수는 Vercel 프로젝트 설정에 등록되어 있습니다(공개 가능한 publishable/anon 키만 사용).

## 알려진 한계·다음 후보

- 방 상태는 서버에 저장하지 않습니다. 방을 만든 폰이 꺼지고 아무도 남지 않으면 상태가 사라집니다. → `supabase/match_schema.sql`의 `match_*` 테이블·RPC로 DB 저장 버전을 붙이면 해결됩니다.
- 채널이 public이라 코드를 아는 사람이 이론상 메시지를 엿볼 수 있습니다. 실제 보호는 4자리 코드가 아니라 "코드+비밀번호를 아는 사람만 초대"라는 사회적 장치에 가깝습니다. 중요도가 올라가면 Supabase Realtime **private channel + RLS**로 강화하세요.
- 카메라 감지는 프레임 차이 기반이라 조명이 급변하면 오인식할 수 있습니다(민감도·쿨다운으로 조정).
- 다음 후보: DB 저장, 경기 기록/하이라이트, 관중용 큰 화면 모드(가로), 샷클락, 응원 소리, 팀 로고.

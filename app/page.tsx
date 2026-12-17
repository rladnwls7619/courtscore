'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LobbyLink, type LobbyEntry, supabaseReady } from '@/lib/net';
import { sportOf } from '@/lib/sports';
import { recentRooms } from '@/lib/storage';
import type { RoomState } from '@/lib/types';
import InstallTip from '@/components/InstallTip';

export default function HomePage() {
  const [rooms, setRooms] = useState<LobbyEntry[]>([]);
  const [recents, setRecents] = useState<RoomState[]>([]);
  const [joined, setJoined] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');
  const lobbyRef = useRef<LobbyLink | null>(null);

  useEffect(() => {
    const lobby = new LobbyLink((entries) => {
      setRooms(entries);
      setJoined(true);
    });
    lobby.connect();
    lobbyRef.current = lobby;
    const t = setTimeout(() => setJoined(true), 2500);
    return () => {
      clearTimeout(t);
      void lobby.leave();
    };
  }, []);

  useEffect(() => {
    setRecents(recentRooms(3));
  }, []);

  const goJoin = (c: string) => {
    const clean = c.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) return;
    // 방 화면은 실제 이동(새 문서)으로 연다 — 폰 브라우저에서 가장 확실하다
    window.location.assign(`/room/${clean}`);
  };

  return (
    <main className="safe-x safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-4 px-4 pt-3 pb-10">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f97316] text-lg">🏀</div>
          <div>
            <div className="text-[15px] font-bold tracking-tight">코트스코어</div>
            <div className="text-[11px] text-[var(--muted)]">멀티 스포츠 실시간 전광판</div>
          </div>
        </div>
        <span className="pill px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)]">BETA</span>
      </header>

      <section className="card relative overflow-hidden px-5 pt-5 pb-6">
        <div
          className="pointer-events-none absolute -right-10 -top-14 h-48 w-48 rounded-full opacity-40"
          style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.55), transparent 65%)' }}
        />
        <p className="text-[12px] font-semibold tracking-wide text-[#f97316]">여러 폰 · 하나의 전광판</p>
        <h1 className="mt-1.5 text-[26px] leading-tight font-extrabold tracking-tight">
          코트에서 폰만 꺼내면
          <br />
          바로 점수판이 됩니다
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--muted)]">
          방 코드로 연결하면 점수·타이머·쿼터가 모든 폰에 실시간으로 맞춰집니다.
          농구는 카메라로 골대를 보고 자동으로 2점을 올려 줍니다.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link
            href="/create"
            className="tap flex h-[58px] items-center justify-center gap-2 rounded-2xl bg-[#f97316] text-[15px] font-bold text-[#1a0f00] glow"
          >
            <span className="text-lg">＋</span> 방 만들기
          </Link>
          <button
            onClick={() => setJoinOpen((v) => !v)}
            className="tap flex h-[58px] items-center justify-center gap-2 rounded-2xl border border-[var(--line)] bg-white/5 text-[15px] font-bold"
          >
            <span className="text-lg">🔑</span> 방 참여
          </button>
        </div>

        {joinOpen && (
          <div className="mt-3 rounded-2xl border border-[var(--line)] bg-black/25 p-3">
            <label className="text-[11px] font-semibold text-[var(--muted)]">방 코드</label>
            <div className="mt-1.5 flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                inputMode="text"
                autoCapitalize="characters"
                placeholder="예: 7K2M"
                className="score-font h-12 flex-1 rounded-xl border border-[var(--line)] bg-[#0b1424] px-3 text-center text-[20px] tracking-[0.3em] outline-none focus:border-[#f97316]"
              />
              <button
                onClick={() => goJoin(code)}
                disabled={code.length < 4}
                className="tap h-12 rounded-xl bg-[#f97316] px-4 text-[14px] font-bold text-[#1a0f00] disabled:opacity-35"
              >
                입장
              </button>
            </div>
          </div>
        )}
      </section>

      {recents.some((r) => !rooms.some((x) => x.code === r.code)) && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-[13px] font-bold text-[var(--muted)]">이 폰에서 최근에 연 방</h2>
          <ul className="flex flex-col gap-2">
            {recents
              .filter((r) => !rooms.some((x) => x.code === r.code))
              .map((r) => {
                const sport = sportOf(r.sport);
                return (
                  <li key={r.code}>
                    <button
                      onClick={() => goJoin(r.code)}
                      className="tap card flex w-full items-center gap-3 px-3.5 py-3 text-left"
                    >
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl"
                        style={{ background: sport.accentSoft, border: `1px solid ${sport.accent}44` }}
                      >
                        {sport.emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold">{r.name}</span>
                        <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                          {sport.short} · 방 코드 {r.code} · {r.score[0]} : {r.score[1]}
                        </span>
                      </span>
                      <span className="pill shrink-0 px-2 py-1 text-[10px] font-semibold text-[#f97316]">이어하기</span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[13px] font-bold text-[var(--muted)]">
            지금 켜져 있는 방 {rooms.length > 0 && <span className="text-[#f97316]">{rooms.length}</span>}
          </h2>
          <span className="text-[11px] text-[var(--muted)]">
            {joined ? '실시간' : '불러오는 중…'}
          </span>
        </div>

        {rooms.length === 0 ? (
          <div className="card px-4 py-6 text-center">
            <p className="text-[13px] font-semibold">아직 켜져 있는 방이 없어요</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
              방을 만들면 이 목록에 나타납니다.
              <br />
              전광판 역할의 폰이 켜져 있는 동안 목록에 보여요.
              <br />
              점수판에서 🏠 홈을 누르면 그 방은 ‘최근에 연 방’에 남아 있어요.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {rooms.map((r) => {
              const sport = sportOf(r.sport);
              return (
                <li key={r.code}>
                  <button
                    onClick={() => goJoin(r.code)}
                    className="tap card flex w-full items-center gap-3 px-3.5 py-3 text-left"
                  >
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl"
                      style={{ background: sport.accentSoft, border: `1px solid ${sport.accent}44` }}
                    >
                      {sport.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold">{r.name || '이름 없는 방'}</span>
                      <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                        {sport.short} · 방 코드 {r.code} · {r.devices}대 접속
                      </span>
                    </span>
                    <span className="pill px-2 py-1 text-[10px] font-semibold text-[#34d399]">
                      <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#34d399] align-middle live-dot" />
                      LIVE
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[13px] font-bold">처음 쓰는 분을 위한 사용법</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
          준비물은 폰 두 대 이상과 인터넷 연결뿐입니다. 설치도 회원가입도 없습니다.
        </p>
        <ol className="mt-3 flex flex-col gap-3">
          {[
            ['방 만들기', '종목을 고르고 팀 이름·색, 쿼터 수와 시간(또는 세트 목표 점수)을 정합니다. 방 코드는 자동으로 만들어지고, 원하면 4자리 비밀번호를 겁니다.'],
            ['방 코드 알려주기', '진행자 폰 화면의 방 코드를 같이 경기하는 사람에게 알려 줍니다. 홈의 ‘지금 켜져 있는 방’에서도 고를 수 있습니다.'],
            ['폰마다 역할 고르기', '점수를 누를 폰은 컨트롤러, 골대를 비출 폰은 카메라, 쉬는 사람 폰은 벤치·관전으로 들어옵니다. 관전은 보기만 됩니다.'],
            ['점수와 시간 누르기', '컨트롤러 폰에서 점수 버튼을 누르면 연결된 모든 폰의 전광판이 동시에 바뀝니다. 타이머 시작·정지는 같은 화면에서 합니다.'],
            ['쿼터·세트 넘기기', '쿼터(세트)가 끝나면 다음 쿼터로 넘기면 점수는 남고 시간이 새로 시작됩니다. 파울·타임아웃도 버튼으로 셉니다.'],
            ['잘못 눌렀을 때', '점수판의 되돌리기 버튼으로 마지막 동작을 취소합니다. 카메라 자동 감지는 ‘잘못 잡았어요’ 버튼으로 되돌립니다.'],
            ['경기 후', '방을 닫아도 이 폰의 ‘최근에 연 방’에 점수가 남아 있어 이어서 보거나 결과를 확인할 수 있습니다.'],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f97316]/15 text-[11px] font-bold text-[#f97316]">
                {i + 1}
              </span>
              <span>
                <span className="block text-[13px] font-semibold">{t}</span>
                <span className="block text-[12px] leading-relaxed text-[var(--muted)]">{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-xl border border-[var(--line)] bg-black/20 px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
          <span className="font-semibold text-[var(--ink)]">전광판처럼 쓰려면</span> — 브라우저 메뉴에서 ‘홈 화면에 추가’를 하면 주소창
          없는 전체 화면으로 열립니다. 화면이 꺼지지 않도록 켜 두는 기능도 함께 동작합니다.
        </p>
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[13px] font-bold">종목별 점수 기록 팁</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
          방을 만들 때 기본값으로 들어가는 규칙입니다. 쿼터 수·시간·세트 목표 점수는 만드는 화면에서 바꿀 수 있습니다.
        </p>
        <div className="mt-3 flex flex-col gap-2.5">
          {[
            {
              emoji: '🏀',
              name: '농구',
              accent: '#FF7A18',
              rules: '4쿼터 · 쿼터 10분 · 휴식 2분',
              tip: '1·2·3점 버튼으로 나눠 눌러야 득점 기록이 남습니다. 파울과 타임아웃도 버튼으로 세고, 골대 뒤에 세운 폰을 카메라 역할로 두면 2점을 자동으로 올려 줍니다.',
            },
            {
              emoji: '⚽',
              name: '풋살 · 축구',
              accent: '#22C55E',
              rules: '전반·후반 · 25분 · 휴식 10분',
              tip: '득점은 1점 버튼만 씁니다. 전·후반 사이에는 다음 쿼터로 넘겨 시간을 새로 시작하고, 전반 점수는 그대로 남습니다.',
            },
            {
              emoji: '🏸',
              name: '배드민턴 · 탁구',
              accent: '#38BDF8',
              rules: '21점제 · 듀스 30점 상한 · 2세트 먼저',
              tip: '20-20이 되면 2점 차가 날 때까지, 29-29에서는 30점을 먼저 얻은 쪽이 세트를 가져갑니다. 세트가 끝나면 다음 세트로 넘기고, 2세트를 먼저 이기면 경기가 끝납니다.',
            },
            {
              emoji: '🏐',
              name: '배구 · 족구',
              accent: '#A78BFA',
              rules: '5세트 · 25점(마지막 세트 15점) · 3세트 먼저',
              tip: '세트는 2점 차가 필요하고 5세트는 15점까지입니다. 세트마다 타임아웃 횟수를 세어 두면 작전 타임을 놓치지 않습니다.',
            },
            {
              emoji: '⏱️',
              name: '자유 매치',
              accent: '#F472B6',
              rules: '1피리어드 · 10분 · 1·2점 버튼',
              tip: '종목 규칙 없이 점수와 시간만 쓰는 모드입니다. 복식·단식처럼 규칙이 따로 있는 경기나 연습전, 체력 훈련 기록에 쓰기 좋습니다.',
            },
          ].map((s) => (
            <div key={s.name} className="rounded-xl border border-[var(--line)] bg-black/20 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[14px]"
                  style={{ background: `${s.accent}24`, border: `1px solid ${s.accent}55` }}
                >
                  {s.emoji}
                </span>
                <span className="text-[13px] font-bold">{s.name}</span>
              </div>
              <p className="mt-1.5 text-[11.5px] font-semibold" style={{ color: s.accent }}>
                {s.rules}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">{s.tip}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[13px] font-bold">자주 묻는 질문</h2>
        <div className="mt-2.5 flex flex-col gap-1.5">
          {[
            ['설치해야 하나요?', '아니요. 브라우저에서 링크만 열면 됩니다. 홈 화면에 추가하면 주소창 없는 전체 화면 전광판으로 열립니다.'],
            ['몇 대까지 연결되나요?', '정해 둔 상한은 없습니다. 전광판 1대 + 컨트롤러 1~2대 + 관전 여러 대 정도가 가장 편하고, 폰이 많아질수록 점수 반영이 조금 늦어질 수 있습니다.'],
            ['점수가 다른 폰에 안 보여요.', '같은 방 코드로 들어왔는지, 화면 위에 ‘실시간’ 표시가 켜져 있는지 확인해 주세요. 연결이 끊기면 자동으로 다시 시도하고, 그래도 안 되면 새로고침하면 다시 맞춰집니다.'],
            ['카메라가 안 열려요.', '카카오톡·인스타그램 앱 안의 브라우저는 카메라를 막습니다. 사파리·크롬에서 주소를 직접 열고 주소창의 자물쇠(또는 ⓘ)에서 카메라를 허용해 주세요.'],
            ['경기 기록이 저장되나요?', '서버에 쌓아 두지 않습니다. 점수는 경기 중 연결된 폰 사이로만 오가고, 이 폰에서 다시 열 수 있도록 기기에만 남습니다.'],
            ['방 비밀번호를 잊었어요.', '비밀번호는 서버에 저장하지 않아 찾아 줄 수 없습니다. 방을 새로 만들어 코드를 다시 알려 주세요.'],
            ['요금이 있나요?', '무료입니다. 회원가입과 결제가 없고, 운영비는 화면 아래쪽의 Google AdSense 광고로 충당합니다.'],
            ['점수를 잘못 눌렀어요.', '점수판의 되돌리기 버튼을 누르면 마지막 동작이 취소됩니다. 한 번에 여러 번 눌렀다면 누른 만큼 되돌리면 됩니다.'],
          ].map(([q, a]) => (
            <details key={q} className="faq rounded-xl border border-[var(--line)] bg-black/20 px-3 py-2.5">
              <summary className="flex items-center justify-between gap-2 text-[12.5px] font-semibold">
                <span>{q}</span>
                <span className="faq-chevron shrink-0 text-[10px] text-[var(--muted)] transition-transform">▼</span>
              </summary>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <InstallTip />

      {!supabaseReady() && (
        <p className="px-1 text-[11px] leading-relaxed text-[#fca5a5]">
          실시간 서버 키가 설정되지 않아 방 연결이 동작하지 않습니다. (NEXT_PUBLIC_SUPABASE_URL/A N O N KEY)
        </p>
      )}

      <footer className="mt-auto pt-2 text-center text-[10px] text-[var(--muted)]">
        코트스코어 · 설치 없이 링크로 · 데이터는 경기 중에만 기기 사이로 오갑니다
      </footer>
    </main>
  );
}

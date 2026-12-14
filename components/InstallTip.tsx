'use client';

import { useEffect, useState } from 'react';

export default function InstallTip() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem('courtscore:install-tip') === 'hidden') return;
    } catch {
      /* 무시 */
    }
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIos(isIos);
    if (!standalone) setShow(true);
  }, []);

  if (!show) return null;

  const hide = () => {
    setShow(false);
    try {
      localStorage.setItem('courtscore:install-tip', 'hidden');
    } catch {
      /* 무시 */
    }
  };

  return (
    <section className="card px-4 py-3.5">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-base">📲</span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold">홈 화면에 추가하면 앱처럼</p>
          <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
            {ios
              ? '사파리 하단 공유 버튼 → ‘홈 화면에 추가’. 전체 화면으로 열려 전광판이 더 잘 보입니다.'
              : '브라우저 메뉴 → ‘앱 설치’ 또는 ‘홈 화면에 추가’. 전체 화면으로 열립니다.'}
          </p>
        </div>
        <button onClick={hide} className="tap shrink-0 rounded-lg px-2 py-1 text-[11px] text-[var(--muted)]">
          닫기
        </button>
      </div>
    </section>
  );
}

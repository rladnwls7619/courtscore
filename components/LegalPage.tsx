import Link from 'next/link';
import type { ReactNode } from 'react';

type Props = {
  title: string;
  lead?: string;
  updated?: string;
  children: ReactNode;
};

/** 소개·약관·방침·문의처럼 읽는 화면의 공통 틀 */
export default function LegalPage({ title, lead, updated, children }: Props) {
  return (
    <main className="safe-x safe-top mx-auto w-full max-w-[480px] px-4 pt-3 pb-6">
      <header className="flex items-center justify-between">
        <Link
          href="/"
          className="tap pill px-2.5 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
        >
          ← 홈
        </Link>
        <span className="flex items-center gap-2 text-[13px] font-bold tracking-tight">
          <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#f97316] text-[13px]">🏀</span>
          코트스코어
        </span>
      </header>

      <h1 className="mt-5 text-[23px] leading-tight font-extrabold tracking-tight">{title}</h1>
      {lead && <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--muted)]">{lead}</p>}
      {updated && <p className="mt-1.5 text-[11px] text-[var(--muted)]">시행일 {updated}</p>}

      <article className="card legal mt-4 px-4 py-4">{children}</article>

      <p className="mt-4 px-1 text-[11px] leading-relaxed text-[var(--muted)]">
        문의는 <a className="text-[#fdba74] underline underline-offset-2" href="mailto:rladnwls7619@gmail.com">rladnwls7619@gmail.com</a> 으로 보내 주세요.
      </p>
    </main>
  );
}

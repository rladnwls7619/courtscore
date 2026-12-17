'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/about', label: '소개' },
  { href: '/privacy', label: '개인정보처리방침' },
  { href: '/terms', label: '이용약관' },
  { href: '/contact', label: '문의' },
];

/** 모든 화면 아래쪽에 붙는 사이트 안내 링크. 경기 중 전광판(/room)에서는 가리지 않는다. */
export default function SiteFooter() {
  const pathname = usePathname() || '/';
  if (pathname.startsWith('/room')) return null;

  const onCreate = pathname.startsWith('/create');

  return (
    <footer
      className={`mx-auto w-full max-w-[480px] px-4 pt-7 text-center text-[10px] leading-relaxed text-[var(--muted)] ${
        onCreate ? 'pb-32' : 'pb-9'
      }`}
    >
      <nav aria-label="사이트 안내" className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-[11px]">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="tap border-b border-transparent py-0.5 transition hover:border-white/30 hover:text-[var(--ink)]"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <p className="mt-2.5">코트스코어 — 여러 폰으로 하나 되는 스포츠 전광판</p>
      <p className="mt-0.5">
        문의 <a href="mailto:rladnwls7619@gmail.com" className="underline underline-offset-2">rladnwls7619@gmail.com</a>
      </p>
    </footer>
  );
}

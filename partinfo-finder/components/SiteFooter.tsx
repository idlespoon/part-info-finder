import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-2 border-t border-slate-200 px-4 py-6 text-sm">
      <Link href="/feedback">Give feedback</Link>
      <Link href="/privacy">How we use your information</Link>
    </footer>
  );
}

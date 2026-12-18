import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight text-navy-800 no-underline">
          PartIntel
        </Link>
        <nav className="flex flex-wrap gap-4 text-sm">
          <Link href="/identify">Identify</Link>
          <Link href="/search">Catalog search</Link>
          <Link href="/compare">Compare</Link>
          <Link href="/rfq/new">RFQ</Link>
        </nav>
      </div>
    </header>
  );
}

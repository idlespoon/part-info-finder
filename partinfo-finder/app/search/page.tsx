import Link from 'next/link';
import { searchCatalog } from '@/lib/catalog/repository';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const results = q ? searchCatalog(q) : [];
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Catalog search</h1>
      <form className="flex gap-2">
        <input
          className="w-full rounded-md border border-slate-300 p-2"
          name="q"
          defaultValue={q}
          placeholder="Part number or keywords"
        />
        <button className="rounded-md bg-navy-800 px-4 py-2 text-white" type="submit">
          Search
        </button>
      </form>
      <p className="text-sm text-slate-600">Demo catalog results are labeled and are not live inventory.</p>
      <ul className="space-y-3">
        {results.map((part) => (
          <li key={part.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <Link href={`/parts/${part.id}`} className="font-medium">
              {part.title}
            </Link>
            <p className="text-sm text-slate-600">
              {part.manufacturer} {part.partNumber} · {part.verificationStatus}
              {part.isDemo ? ' · Demo' : ''}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

import Link from 'next/link';
import {
  browseCatalog,
  listCategories,
  listManufacturers,
} from '@/lib/catalog/repository';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; manufacturer?: string; category?: string }>;
}) {
  const { q = '', manufacturer = '', category = '' } = await searchParams;
  const results = browseCatalog({ q, manufacturer, category });
  const manufacturers = listManufacturers();
  const categories = listCategories();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-navy-800">Catalog search</h1>
        <p className="mt-2 text-sm text-slate-600">
          Demonstration catalog records are labeled and are not commercially available inventory.
        </p>
      </div>
      <form className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4">
        <input
          className="rounded-md border border-slate-300 p-2 md:col-span-2"
          name="q"
          defaultValue={q}
          placeholder="Part number or keywords"
        />
        <select className="rounded-md border border-slate-300 p-2" name="manufacturer" defaultValue={manufacturer}>
          <option value="">All manufacturers</option>
          {manufacturers.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className="rounded-md border border-slate-300 p-2" name="category" defaultValue={category}>
          <option value="">All categories</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <button className="rounded-md bg-navy-800 px-4 py-2 text-white md:col-span-4" type="submit">
          Search catalog
        </button>
      </form>
      <p className="text-sm text-slate-600">
        {results.length} demonstration record{results.length === 1 ? '' : 's'} found.
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {results.map((part) => (
          <li key={part.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <Link href={`/parts/${part.id}`} className="font-medium">
              {part.title}
            </Link>
            <p className="mt-1 text-sm text-slate-600">
              {part.manufacturer} {part.partNumber} · {part.category}
            </p>
            <p className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-2 py-1 uppercase tracking-wide">
                {part.verificationStatus}
              </span>
              {part.isDemo && (
                <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-950">Demo record</span>
              )}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

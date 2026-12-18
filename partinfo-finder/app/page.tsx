import Link from 'next/link';

const actions = [
  {
    href: '/identify?mode=photo',
    title: 'Upload a Photo',
    body: 'Take or choose a picture of the part, label, or nameplate.',
  },
  {
    href: '/identify?mode=describe',
    title: 'Describe a Part',
    body: 'Use everyday language. Technical terms are optional.',
  },
  {
    href: '/identify?mode=part-number',
    title: 'Enter a Part Number',
    body: 'Full or partial numbers both work.',
  },
  {
    href: '/identify?mode=document',
    title: 'Upload Documentation',
    body: 'Add a PDF, spec sheet, or maintenance note.',
  },
];

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-navy-800 px-6 py-12 text-white md:px-10">
        <p className="text-sm uppercase tracking-[0.2em] text-teal-200">Industrial sourcing</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight md:text-5xl">
          Find the Right Part. Even If You Don&apos;t Know What It&apos;s Called.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-200">
          Upload a photo, describe what you need, or enter a part number. PartIntel helps identify
          industrial components and find purchasing options.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {actions.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="rounded-xl border border-slate-200 bg-white p-6 no-underline shadow-sm transition hover:border-teal-600"
          >
            <h2 className="text-xl font-semibold text-navy-800">{action.title}</h2>
            <p className="mt-2 text-slate-600">{action.body}</p>
          </Link>
        ))}
      </section>

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
        Demonstration catalog and interpreter. PartIntel does not invent manufacturer part numbers,
        specifications, inventory, pricing, or delivery times. Safety-critical replacements need
        qualified review.
      </section>
    </div>
  );
}

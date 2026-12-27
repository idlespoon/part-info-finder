import Link from 'next/link';
import type { PublishedFeedback } from '@/lib/account/types';

const VERDICTS = { right: 'Right part', partly: 'Close, not exact', wrong: 'Wrong part' };

export function FeedbackList({
  items,
  partNames = {},
}: {
  items: PublishedFeedback[];
  partNames?: Record<string, string>;
}) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <p className="text-slate-600">
            {item.author} · {item.createdAt.slice(0, 10)}
            {item.verdict && ` · ${VERDICTS[item.verdict]}`}
            {item.partId && partNames[item.partId] && (
              <>
                {' · '}
                <Link href={`/parts/${item.partId}`}>{partNames[item.partId]}</Link>
              </>
            )}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words">{item.comment}</p>
          {item.reply && (
            <p className="mt-3 whitespace-pre-wrap break-words border-l-2 border-teal-700 pl-3">
              <span className="font-medium">Our reply: </span>
              {item.reply}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

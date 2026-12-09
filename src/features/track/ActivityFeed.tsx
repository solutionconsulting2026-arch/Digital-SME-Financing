import { History } from 'lucide-react';
import { formatDisplayDateTime } from '../../lib/format';

interface ActivityFeedProps {
  items: { at: string; text: string }[];
}

export function ActivityFeed({ items }: ActivityFeedProps) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 space-y-4">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="text-16 font-semibold text-ink">Recent activity</h2>
      </div>

      {items.length === 0 ? (
        <p className="text-14 text-muted">No updates yet.</p>
      ) : (
        <ol className="space-y-3 border-l border-line pl-4 ml-1.5">
          {items.map((item, idx) => (
            <li key={idx} className="relative">
              <span
                className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-surface"
                aria-hidden="true"
              />
              <p className="text-14 text-ink">{item.text}</p>
              <p className="mt-0.5 text-12 text-muted">{formatDisplayDateTime(item.at)}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

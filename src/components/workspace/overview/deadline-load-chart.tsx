import { daysBetween, formatShortDate } from "@/lib/format";
import type { DemoTimelineEvent } from "@/lib/demo/data";
import { cn } from "@/lib/utils";

interface DeadlineLoadChartProps {
  events: DemoTimelineEvent[];
  today: string;
  weeks?: number;
}

/**
 * Small bar chart that shows how many deadline events fall in each of the
 * next weeks. It answers one question: when is the next busy period?
 * Counts are printed above each bar, so the chart never relies on height or
 * colour alone.
 */
export function DeadlineLoadChart({
  events,
  today,
  weeks = 6,
}: DeadlineLoadChartProps) {
  const buckets = Array.from({ length: weeks }, (_, index) => {
    const startOffset = index * 7;
    const startDate = new Date(`${today}T00:00:00Z`);
    startDate.setUTCDate(startDate.getUTCDate() + startOffset);
    const startIso = startDate.toISOString().slice(0, 10);
    const count = events.filter((event) => {
      const offset = daysBetween(today, event.date);
      return offset >= startOffset && offset < startOffset + 7;
    }).length;
    return { startIso, count };
  });

  const max = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const summary = buckets
    .map((bucket) => `week of ${formatShortDate(bucket.startIso)}: ${bucket.count}`)
    .join(", ");

  return (
    <div>
      <div
        aria-hidden="true"
        className="grid grid-cols-6 items-end gap-2 sm:gap-3"
      >
        {buckets.map((bucket, index) => {
          const heightPercent =
            bucket.count === 0
              ? 4
              : Math.max(14, Math.round((bucket.count / max) * 100));
          return (
            <div key={bucket.startIso} className="flex min-w-0 flex-col items-center gap-2">
              <span
                className={cn(
                  "xt-tabular text-xs font-semibold",
                  bucket.count === 0 ? "text-ink-subtle" : "text-ink",
                )}
              >
                {bucket.count}
              </span>
              <div className="flex h-28 w-full items-end justify-center">
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={cn(
                    "w-full max-w-10 rounded-t-lg border border-b-0 transition-[height] duration-500",
                    bucket.count === 0
                      ? "border-white/10 bg-white/[0.06]"
                      : index === 0
                        ? "border-xtrack-orange/60 bg-gradient-to-t from-xtrack-orange/45 to-xtrack-orange shadow-[0_0_24px_-6px_rgb(var(--xtrack-orange-rgb)/0.6)]"
                        : "border-xtrack-primary/50 bg-gradient-to-t from-xtrack-deep-teal/60 to-xtrack-primary",
                  )}
                />
              </div>
              <span className="xt-tabular whitespace-nowrap text-[0.68rem] text-ink-subtle">
                {formatShortDate(bucket.startIso)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="xt-caption mt-4 text-ink-muted">
        <span className="font-semibold text-ink">{total} events</span> fall in
        the next {weeks} weeks. The orange bar is the current week. Every date
        here comes from the demo timeline.
      </p>

      <table className="sr-only">
        <caption>Deadline events per week</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            <th scope="col">Events</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.startIso}>
              <th scope="row">{formatShortDate(bucket.startIso)}</th>
              <td>{bucket.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sr-only">{summary}</p>
    </div>
  );
}

"use client";

import {
  ArrowRight,
  Ban,
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  List,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { IconButton, SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { TimelineKindBadge } from "@/components/workspace/badges";
import {
  FilterSelect,
  SearchField,
  SegmentedPills,
  type FilterOption,
} from "@/components/workspace/controls";
import { WorkspacePanel } from "@/components/workspace/panel";
import {
  DEMO_TODAY,
  demoTimelineEvents,
  getDemoAsset,
  timelineKindMeta,
  type DemoTimelineEvent,
  type TimelineKind,
} from "@/lib/demo/data";
import {
  calendarWeekdays,
  countdownLabel,
  daysBetween,
  formatDate,
  formatLongDate,
  formatMonthYear,
  formatShortDate,
  getMonthGrid,
  isoDate,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type TimelineView = "timeline" | "calendar";
type KindFilter = "all" | TimelineKind;
type TimeframeFilter = "upcoming" | "next-30" | "all" | "past";

const KIND_ORDER: TimelineKind[] = [
  "warranty",
  "renewal",
  "cancellation",
  "action",
];

const kindIcons: Record<TimelineKind, LucideIcon> = {
  warranty: ShieldCheck,
  renewal: RefreshCw,
  cancellation: Ban,
  action: Bell,
};

const kindAccentClasses: Record<TimelineKind, string> = {
  warranty:
    "border-xtrack-primary/55 bg-xtrack-primary/20 text-ink",
  renewal:
    "border-xtrack-primary/70 bg-xtrack-primary/35 text-ink",
  cancellation:
    "border-line-strong bg-white/[0.06] text-ink-muted",
  action:
    "border-xtrack-orange/45 bg-xtrack-orange/14 text-xtrack-orange",
};

const kindDotClasses: Record<TimelineKind, string> = {
  warranty: "bg-xtrack-primary",
  renewal: "bg-white/90",
  cancellation: "bg-white/45",
  action: "bg-xtrack-orange",
};

const timeframeOptions: FilterOption[] = [
  { value: "upcoming", label: "Upcoming dates" },
  { value: "next-30", label: "Next 30 days" },
  { value: "all", label: "All dates (incl. past)" },
  { value: "past", label: "Past events" },
];

function getLinkLabel(event: DemoTimelineEvent): string {
  switch (event.href) {
    case "/drafts":
      return "Open Draft Center";
    case "/documents":
      return "Open Documents";
    case "/vault":
      return "View in My Vault";
    default:
      return "Open record";
  }
}

function parseYearMonth(iso: string): { year: number; month: number } {
  const [yearStr, monthStr] = iso.split("-");
  return { year: Number(yearStr), month: Number(monthStr) - 1 };
}

function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

function toMonthKey(iso: string): string {
  return iso.slice(0, 7);
}

function matchesTimeframe(date: string, timeframe: TimeframeFilter): boolean {
  const delta = daysBetween(DEMO_TODAY, date);
  switch (timeframe) {
    case "upcoming":
      return delta >= 0;
    case "next-30":
      return delta >= 0 && delta <= 30;
    case "past":
      return delta < 0;
    case "all":
    default:
      return true;
  }
}

function EventRow({ event }: { event: DemoTimelineEvent }) {
  const Icon = kindIcons[event.kind];
  const [day, month] = formatShortDate(event.date).split(" ");
  const delta = daysBetween(DEMO_TODAY, event.date);
  const isPast = delta < 0;
  const isUrgent = delta >= 0 && delta <= 7;
  const asset = event.assetId ? getDemoAsset(event.assetId) : undefined;

  return (
    <li className="relative pl-6 sm:pl-8">
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-[0.42rem] top-7 size-2.5 -translate-x-1/2 rounded-full ring-4 ring-xtrack-midnight",
          kindDotClasses[event.kind],
        )}
      />
      <article
        className={cn(
          "xt-glass xt-glass-subtle flex flex-col gap-4 rounded-[1.5rem] p-4 transition-colors duration-200 hover:border-line-strong sm:flex-row sm:items-start sm:p-5",
          isUrgent && "border-xtrack-orange/35",
          isPast && "opacity-80",
        )}
      >
        <div
          className={cn(
            "flex w-16 shrink-0 flex-row items-baseline justify-center gap-1.5 rounded-2xl border px-3 py-2 sm:w-[4.5rem] sm:flex-col sm:items-center sm:gap-0 sm:py-2.5",
            isUrgent
              ? "border-xtrack-orange/45 bg-xtrack-orange/12"
              : "border-line bg-white/[0.04]",
          )}
        >
          <span className="xt-tabular font-display text-xl font-bold leading-none text-ink sm:text-2xl">
            {day}
          </span>
          <span className="xt-meta text-[0.6rem] text-ink-subtle sm:mt-1">
            {month}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <TimelineKindBadge kind={event.kind} />
            <span
              className={cn(
                "xt-tabular inline-flex items-center gap-1.5 text-xs font-medium",
                isUrgent
                  ? "text-xtrack-orange"
                  : isPast
                    ? "text-ink-subtle"
                    : "text-ink-muted",
              )}
            >
              <CalendarClock aria-hidden="true" className="size-3.5" />
              {countdownLabel(event.date, DEMO_TODAY)}
            </span>
          </div>

          <h3 className="mt-2.5 text-[0.98rem] font-semibold leading-snug text-ink">
            {event.title}
          </h3>
          <p className="xt-body-sm mt-1 text-ink-muted">{event.detail}</p>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <FileText aria-hidden="true" className="size-3.5" />
                <span>{event.evidence}</span>
              </span>
              {asset ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-ink-muted">{asset.name}</span>
                </>
              ) : null}
            </div>

            <Link
              href={event.href}
              className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-xtrack-orange transition-colors hover:underline"
            >
              <Icon aria-hidden="true" className="size-3.5 opacity-80" />
              <span>{getLinkLabel(event)}</span>
              <ArrowRight
                aria-hidden="true"
                className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      </article>
    </li>
  );
}

export function TimelineWorkspace() {
  const initialMonth = parseYearMonth(DEMO_TODAY);
  const [view, setView] = useState<TimelineView>("timeline");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [timeframe, setTimeframe] = useState<TimeframeFilter>("upcoming");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(initialMonth);
  const [selectedDay, setSelectedDay] = useState<string>(DEMO_TODAY);

  const normalizedQuery = query.trim().toLowerCase();

  const kindCounts = useMemo(() => {
    const counts: Record<KindFilter, number> = {
      all: 0,
      warranty: 0,
      renewal: 0,
      cancellation: 0,
      action: 0,
    };
    for (const event of demoTimelineEvents) {
      if (view === "timeline" && !matchesTimeframe(event.date, timeframe)) {
        continue;
      }
      counts.all += 1;
      counts[event.kind] += 1;
    }
    return counts;
  }, [timeframe, view]);

  const filteredByKindAndQuery = useMemo(() => {
    return demoTimelineEvents
      .filter((event) => {
        const matchesKind = kindFilter === "all" || event.kind === kindFilter;
        const assetName = event.assetId
          ? (getDemoAsset(event.assetId)?.name ?? "")
          : "";
        const matchesQuery =
          normalizedQuery.length === 0 ||
          [
            event.title,
            event.detail,
            event.evidence,
            assetName,
            timelineKindMeta[event.kind].label,
          ].some((value) => value.toLowerCase().includes(normalizedQuery));
        return matchesKind && matchesQuery;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [kindFilter, normalizedQuery]);

  const timelineEvents = useMemo(() => {
    return filteredByKindAndQuery.filter((event) =>
      matchesTimeframe(event.date, timeframe),
    );
  }, [filteredByKindAndQuery, timeframe]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, DemoTimelineEvent[]>();
    for (const event of timelineEvents) {
      const key = toMonthKey(event.date);
      const list = groups.get(key) ?? [];
      list.push(event);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).map(([key, events]) => ({
      key,
      label: formatMonthYear(`${key}-01`),
      events,
    }));
  }, [timelineEvents]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, DemoTimelineEvent[]>();
    for (const event of filteredByKindAndQuery) {
      const list = map.get(event.date) ?? [];
      list.push(event);
      map.set(event.date, list);
    }
    return map;
  }, [filteredByKindAndQuery]);

  const activeMonths = useMemo(() => {
    const seen = new Set<string>();
    for (const event of filteredByKindAndQuery) {
      seen.add(toMonthKey(event.date));
    }
    return Array.from(seen).sort();
  }, [filteredByKindAndQuery]);

  const monthIso = isoDate(cursor.year, cursor.month, 1);
  const currentMonthKey = toMonthKey(monthIso);
  const monthCells = getMonthGrid(cursor.year, cursor.month);
  const monthEvents = filteredByKindAndQuery.filter(
    (event) => toMonthKey(event.date) === currentMonthKey,
  );
  const selectedDayEvents = eventsByDate.get(selectedDay) ?? [];

  const next7DaysCount = demoTimelineEvents.filter((event) => {
    const delta = daysBetween(DEMO_TODAY, event.date);
    return delta >= 0 && delta <= 7;
  }).length;

  const filtersActive =
    kindFilter !== "all" ||
    normalizedQuery.length > 0 ||
    (view === "timeline" && timeframe !== "upcoming");

  const resetFilters = () => {
    setKindFilter("all");
    setQuery("");
    setTimeframe("upcoming");
  };

  const jumpToMonthKey = (key: string) => {
    const [yearStr, monthStr] = key.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr) - 1;
    setCursor({ year, month });
    const firstEvent = filteredByKindAndQuery.find(
      (event) => toMonthKey(event.date) === key,
    );
    if (firstEvent) setSelectedDay(firstEvent.date);
  };

  const stepMonth = (delta: number) => {
    const next = shiftMonth(cursor.year, cursor.month, delta);
    setCursor(next);
    const key = toMonthKey(isoDate(next.year, next.month, 1));
    const firstEvent = filteredByKindAndQuery.find(
      (event) => toMonthKey(event.date) === key,
    );
    if (firstEvent) {
      setSelectedDay(firstEvent.date);
    } else if (key === toMonthKey(DEMO_TODAY)) {
      setSelectedDay(DEMO_TODAY);
    } else {
      setSelectedDay(isoDate(next.year, next.month, 1));
    }
  };

  const jumpToToday = () => {
    setCursor(initialMonth);
    setSelectedDay(DEMO_TODAY);
  };

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {KIND_ORDER.map((kind) => {
          const Icon = kindIcons[kind];
          const count = demoTimelineEvents.filter(
            (event) =>
              event.kind === kind && daysBetween(DEMO_TODAY, event.date) >= 0,
          ).length;
          const active = kindFilter === kind;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={active}
              onClick={() => setKindFilter(active ? "all" : kind)}
              className={cn(
                "xt-glass xt-glass-interactive flex flex-col gap-2.5 rounded-[1.5rem] p-4 text-left",
                active &&
                  "border-xtrack-primary/65 bg-xtrack-primary/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="xt-caption font-medium text-ink-muted">
                  {timelineKindMeta[kind].label}
                </span>
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-xl border",
                    kindAccentClasses[kind],
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </span>
              </span>
              <span className="xt-tabular font-display text-2xl font-bold leading-none text-ink">
                {count}
              </span>
              <span className="xt-caption text-ink-subtle">
                Upcoming {count === 1 ? "date" : "dates"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <SegmentedPills
          label="Event type filter"
          value={kindFilter}
          onChange={(value) => setKindFilter(value as KindFilter)}
          options={[
            { value: "all", label: "All events", count: kindCounts.all },
            ...KIND_ORDER.map((kind) => ({
              value: kind,
              label: timelineKindMeta[kind].label,
              count: kindCounts[kind],
            })),
          ]}
        />

        <div
          role="group"
          aria-label="Timeline view mode"
          className="flex items-center gap-1 rounded-full border border-line bg-white/[0.03] p-1"
        >
          <button
            type="button"
            aria-pressed={view === "timeline"}
            onClick={() => setView("timeline")}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors duration-200",
              view === "timeline"
                ? "bg-xtrack-primary/35 text-ink"
                : "text-ink-subtle hover:bg-white/[0.07] hover:text-ink",
            )}
          >
            <List aria-hidden="true" className="size-4" />
            <span>Timeline</span>
          </button>
          <button
            type="button"
            aria-pressed={view === "calendar"}
            onClick={() => setView("calendar")}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors duration-200",
              view === "calendar"
                ? "bg-xtrack-primary/35 text-ink"
                : "text-ink-subtle hover:bg-white/[0.07] hover:text-ink",
            )}
          >
            <CalendarDays aria-hidden="true" className="size-4" />
            <span>Calendar</span>
          </button>
        </div>
      </div>

      <div className="xt-glass xt-glass-subtle mt-4 rounded-2xl p-4">
        <div
          className={cn(
            "grid gap-3",
            view === "timeline" ? "sm:grid-cols-[minmax(0,1fr)_16rem]" : "",
          )}
        >
          <SearchField
            label="Search timeline events"
            placeholder="Search event, item, or evidence document…"
            value={query}
            onChange={setQuery}
          />
          {view === "timeline" ? (
            <FilterSelect
              label="Timeframe"
              value={timeframe}
              onChange={(value) => setTimeframe(value as TimeframeFilter)}
              options={timeframeOptions}
              hideLabel
            />
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            aria-live="polite"
            className="xt-caption text-ink-subtle"
          >
            {view === "timeline" ? (
              <>
                Showing{" "}
                <span className="xt-tabular font-semibold text-ink">
                  {timelineEvents.length}
                </span>{" "}
                matching {timelineEvents.length === 1 ? "event" : "events"}.{" "}
                <span className="xt-tabular text-xtrack-orange">
                  {next7DaysCount}
                </span>{" "}
                due within 7 days of {formatDate(DEMO_TODAY)}.
              </>
            ) : (
              <>
                <span className="xt-tabular font-semibold text-ink">
                  {monthEvents.length}
                </span>{" "}
                {monthEvents.length === 1 ? "event" : "events"} in{" "}
                {formatMonthYear(monthIso)}. Demo today is{" "}
                {formatDate(DEMO_TODAY)}.
              </>
            )}
          </p>
          {filtersActive ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
            >
              <X aria-hidden="true" className="size-3.5" />
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      {view === "timeline" ? (
        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            {groupedByMonth.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No timeline events match these filters"
                description="Try expanding the timeframe, clearing the search, or switching back to all event types."
                action={
                  <SecondaryButton onClick={resetFilters}>
                    Reset filters
                  </SecondaryButton>
                }
              />
            ) : (
              <div className="space-y-8">
                {groupedByMonth.map((group) => (
                  <section
                    key={group.key}
                    aria-labelledby={`month-${group.key}`}
                  >
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h2
                        id={`month-${group.key}`}
                        className="xt-heading-3 text-ink"
                      >
                        {group.label}
                      </h2>
                      <StatusBadge tone="neutral">
                        {group.events.length}{" "}
                        {group.events.length === 1 ? "event" : "events"}
                      </StatusBadge>
                    </div>
                    <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[0.42rem] before:top-6 before:w-px before:bg-line">
                      {group.events.map((event) => (
                        <EventRow key={event.id} event={event} />
                      ))}
                    </ol>
                  </section>
                ))}
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-5 xl:sticky xl:top-28 xl:self-start">
            <WorkspacePanel
              title="Reference date"
              description="Countdowns stay anchored to the sample date."
              icon={CalendarClock}
            >
              <p className="xt-tabular font-display text-lg font-bold text-ink">
                {formatLongDate(DEMO_TODAY)}
              </p>
              <p className="xt-caption mt-2 text-ink-muted">
                Every deadline here comes from the demo data layer. Confirm
                dates directly against your own receipts before taking action.
              </p>
              <div className="mt-4">
                <SecondaryButton
                  size="sm"
                  fullWidth
                  icon={<CalendarDays />}
                  onClick={() => {
                    setView("calendar");
                    jumpToToday();
                  }}
                >
                  Open month calendar
                </SecondaryButton>
              </div>
            </WorkspacePanel>

            <WorkspacePanel
              title="Event legend"
              description="Colour always pairs with an icon and label."
              icon={List}
            >
              <ul className="space-y-3">
                {KIND_ORDER.map((kind) => {
                  const Icon = kindIcons[kind];
                  return (
                    <li key={kind} className="flex items-center gap-3">
                      <span
                        className={cn(
                          "inline-flex size-8 shrink-0 items-center justify-center rounded-xl border",
                          kindAccentClasses[kind],
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">
                          {timelineKindMeta[kind].label}
                        </p>
                        <p className="xt-caption text-ink-subtle">
                          {kind === "warranty"
                            ? "Confirmed coverage end date"
                            : kind === "renewal"
                              ? "Scheduled billing date"
                              : kind === "cancellation"
                                ? "Last day to give notice"
                                : "Follow-up task in XTrack"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </WorkspacePanel>
          </aside>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,0.8fr)]">
          <WorkspacePanel
            title={formatMonthYear(monthIso)}
            description="Select any day to inspect its scheduled deadlines and evidence."
            icon={CalendarDays}
            action={
              <div className="flex items-center gap-1.5">
                <IconButton
                  label="Previous month"
                  icon={<ChevronLeft />}
                  size="sm"
                  onClick={() => stepMonth(-1)}
                />
                <SecondaryButton size="sm" onClick={jumpToToday}>
                  Today
                </SecondaryButton>
                <IconButton
                  label="Next month"
                  icon={<ChevronRight />}
                  size="sm"
                  onClick={() => stepMonth(1)}
                />
              </div>
            }
          >
            <div className="grid grid-cols-7 gap-1.5 pb-2 text-center">
              {calendarWeekdays.map((weekday) => (
                <div
                  key={weekday}
                  className="xt-meta py-1 text-[0.62rem] text-ink-subtle"
                >
                  {weekday}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {monthCells.map((cell, index) => {
                if (!cell.iso || cell.day === null) {
                  return (
                    <div
                      key={`empty-${index}`}
                      aria-hidden="true"
                      className="min-h-[3.5rem] rounded-xl border border-transparent sm:min-h-[5.25rem]"
                    />
                  );
                }

                const dayEvents = eventsByDate.get(cell.iso) ?? [];
                const isToday = cell.iso === DEMO_TODAY;
                const isSelected = cell.iso === selectedDay;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDay(cell.iso!)}
                    aria-pressed={isSelected}
                    aria-label={`${formatDate(cell.iso)}${isToday ? " (demo today)" : ""}, ${dayEvents.length} ${dayEvents.length === 1 ? "event" : "events"}`}
                    className={cn(
                      "flex min-h-[3.5rem] flex-col rounded-xl border p-1.5 text-left transition-colors duration-200 sm:min-h-[5.25rem] sm:p-2",
                      isSelected
                        ? "border-xtrack-orange/75 bg-xtrack-primary/25 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]"
                        : isToday
                          ? "border-xtrack-orange/45 bg-xtrack-orange/[0.08] hover:bg-xtrack-orange/[0.13]"
                          : dayEvents.length > 0
                            ? "border-line-strong bg-white/[0.04] hover:bg-white/[0.08]"
                            : "border-line/70 bg-white/[0.015] hover:bg-white/[0.05]",
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-1">
                      <span
                        className={cn(
                          "xt-tabular inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                          isToday
                            ? "bg-xtrack-orange text-xtrack-midnight"
                            : "text-ink",
                        )}
                      >
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 ? (
                        <span className="xt-tabular text-[0.62rem] font-semibold text-ink-subtle sm:hidden">
                          {dayEvents.length}
                        </span>
                      ) : null}
                    </span>

                    {dayEvents.length > 0 ? (
                      <>
                        <span className="mt-1.5 hidden w-full space-y-1 sm:block">
                          {dayEvents.slice(0, 2).map((event) => (
                            <span
                              key={event.id}
                              className="flex items-center gap-1 rounded-md bg-xtrack-midnight/60 px-1.5 py-0.5 text-[0.65rem] font-medium leading-tight text-ink-muted"
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "size-1.5 shrink-0 rounded-full",
                                  kindDotClasses[event.kind],
                                )}
                              />
                              <span className="truncate">{event.title}</span>
                            </span>
                          ))}
                          {dayEvents.length > 2 ? (
                            <span className="block px-1 text-[0.62rem] font-medium text-xtrack-orange">
                              +{dayEvents.length - 2} more
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-auto flex flex-wrap gap-1 pt-1 sm:hidden">
                          {dayEvents.slice(0, 3).map((event) => (
                            <span
                              key={event.id}
                              aria-hidden="true"
                              className={cn(
                                "size-1.5 rounded-full",
                                kindDotClasses[event.kind],
                              )}
                            />
                          ))}
                        </span>
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {monthEvents.length === 0 ? (
              <p className="xt-caption mt-4 rounded-2xl border border-dashed border-line px-4 py-3 text-ink-muted">
                No matching events fall in {formatMonthYear(monthIso)}. Choose
                another month below to jump straight to scheduled dates.
              </p>
            ) : null}

            {activeMonths.length > 0 ? (
              <div className="mt-5 border-t border-line pt-4">
                <p className="xt-meta mb-2.5 text-ink-subtle">
                  Jump to month with events
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeMonths.map((key) => {
                    const count = filteredByKindAndQuery.filter(
                      (event) => toMonthKey(event.date) === key,
                    ).length;
                    const active = key === currentMonthKey;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => jumpToMonthKey(key)}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-xtrack-primary/65 bg-xtrack-primary/30 text-ink"
                            : "border-line bg-white/[0.03] text-ink-muted hover:bg-white/[0.07] hover:text-ink",
                        )}
                      >
                        <span>{formatMonthYear(`${key}-01`)}</span>
                        <span
                          className={cn(
                            "xt-tabular",
                            active ? "text-xtrack-orange" : "text-ink-subtle",
                          )}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </WorkspacePanel>

          <div className="flex flex-col gap-5 xl:sticky xl:top-28 xl:self-start">
            <WorkspacePanel
              title={formatLongDate(selectedDay)}
              description={
                selectedDay === DEMO_TODAY
                  ? "Demo today"
                  : countdownLabel(selectedDay, DEMO_TODAY)
              }
              icon={CalendarClock}
              action={
                <StatusBadge
                  tone={selectedDayEvents.length > 0 ? "info" : "neutral"}
                >
                  {selectedDayEvents.length}{" "}
                  {selectedDayEvents.length === 1 ? "event" : "events"}
                </StatusBadge>
              }
            >
              {selectedDayEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center">
                  <p className="text-sm font-medium text-ink">
                    No events on this date
                  </p>
                  <p className="xt-caption mt-1 text-ink-muted">
                    Select a highlighted day in the calendar or switch to the
                    chronological Timeline view.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {selectedDayEvents.map((event) => {
                    const Icon = kindIcons[event.kind];
                    return (
                      <li
                        key={event.id}
                        className="rounded-2xl border border-line bg-white/[0.03] p-4"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <TimelineKindBadge kind={event.kind} />
                        </div>
                        <h3 className="mt-2.5 text-sm font-semibold text-ink">
                          {event.title}
                        </h3>
                        <p className="xt-caption mt-1 text-ink-muted">
                          {event.detail}
                        </p>
                        <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-ink-subtle">
                          <FileText aria-hidden="true" className="size-3.5" />
                          <span>{event.evidence}</span>
                        </p>
                        <Link
                          href={event.href}
                          className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-xtrack-orange hover:underline"
                        >
                          <Icon aria-hidden="true" className="size-3.5" />
                          <span>{getLinkLabel(event)}</span>
                          <ArrowRight aria-hidden="true" className="size-3.5" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </WorkspacePanel>

            <WorkspacePanel title="Legend" icon={List}>
              <ul className="grid grid-cols-2 gap-2.5">
                {KIND_ORDER.map((kind) => (
                  <li
                    key={kind}
                    className="flex items-center gap-2 text-xs text-ink-muted"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        kindDotClasses[kind],
                      )}
                    />
                    <span className="truncate">
                      {timelineKindMeta[kind].label}
                    </span>
                  </li>
                ))}
              </ul>
            </WorkspacePanel>
          </div>
        </div>
      )}
    </>
  );
}

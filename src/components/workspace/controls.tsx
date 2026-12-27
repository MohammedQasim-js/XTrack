"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useId } from "react";

import { cn } from "@/lib/utils";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}

/** Glass search input with a clear button. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder = "Search",
  className,
}: SearchFieldProps) {
  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={placeholder}
        className="xt-input min-h-11 pl-10 pr-10 text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          title="Clear search"
          className="absolute right-3 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-subtle transition-colors hover:bg-white/[0.08] hover:text-ink"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  className?: string;
  hideLabel?: boolean;
}

/** Native select in the glass style. The label stays visible by default. */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  className,
  hideLabel = false,
}: FilterSelectProps) {
  const id = useId();

  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={id}
        className={cn(
          "mb-1.5 block text-xs font-medium text-ink-muted",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="xt-select min-h-11 py-2 pr-9 text-sm"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
        />
      </div>
    </div>
  );
}

export interface PillOption {
  value: string;
  label: string;
  count?: number;
}

interface SegmentedPillsProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: PillOption[];
  className?: string;
}

/** Row of selectable filter pills. State is exposed with aria-pressed. */
export function SegmentedPills({
  label,
  value,
  onChange,
  options,
  className,
}: SegmentedPillsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors duration-200",
              active
                ? "border-xtrack-primary/60 bg-xtrack-primary/30 text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]"
                : "border-line bg-white/[0.03] text-ink-muted hover:bg-white/[0.07] hover:text-ink",
            )}
          >
            <span>{option.label}</span>
            {typeof option.count === "number" ? (
              <span
                className={cn(
                  "xt-tabular text-xs",
                  active ? "text-xtrack-orange" : "text-ink-subtle",
                )}
              >
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}

/** Glass switch with role="switch". Pass a visible label through `label`. */
export function Toggle({ checked, onChange, label, id }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="xt-switch"
    >
      <span className="sr-only">{label}</span>
    </button>
  );
}

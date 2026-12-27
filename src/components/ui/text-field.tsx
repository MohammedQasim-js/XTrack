"use client";

import { CircleAlert } from "lucide-react";
import {
  useId,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

interface TextFieldProps
  extends Omit<ComponentPropsWithoutRef<"input">, "className" | "id"> {
  label: string;
  id?: string;
  hint?: string;
  error?: string;
  leadingIcon?: ReactNode;
  containerClassName?: string;
}

export function TextField({
  label,
  id,
  hint,
  error,
  leadingIcon,
  containerClassName,
  ...inputProps
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("w-full", containerClassName)}>
      <label
        htmlFor={inputId}
        className="xt-caption mb-2 block font-medium text-ink"
      >
        {label}
      </label>
      <div className="relative">
        {leadingIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-subtle [&>svg]:size-4"
          >
            {leadingIcon}
          </span>
        ) : null}
        <input
          id={inputId}
          className={cn("xt-input", leadingIcon && "pl-11")}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
      </div>
      {hint ? (
        <p id={hintId} className="xt-caption mt-2 text-ink-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className="xt-caption mt-2 flex items-start gap-1.5 font-medium text-xtrack-orange"
        >
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

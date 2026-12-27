import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type ButtonSize = "sm" | "md" | "lg";

const textSizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-4 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-base",
};

const iconSizeClasses: Record<ButtonSize, string> = {
  sm: "size-9",
  md: "size-11",
  lg: "size-12",
};

interface ActionProps {
  children: ReactNode;
  size?: ButtonSize;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  fullWidth?: boolean;
  className?: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  title?: string;
  target?: string;
  rel?: string;
  "aria-label"?: string;
}

interface ActionRootProps {
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  title?: string;
  target?: string;
  rel?: string;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  ariaHasPopup?: "dialog" | "menu";
  ariaControls?: string;
  className?: string;
  children: ReactNode;
}

function ActionRoot({
  href,
  onClick,
  disabled = false,
  type = "button",
  title,
  target,
  rel,
  ariaLabel,
  ariaExpanded,
  ariaHasPopup,
  ariaControls,
  className,
  children,
}: ActionRootProps) {
  if (href !== undefined) {
    return (
      <Link
        href={href}
        onClick={onClick}
        target={target}
        rel={rel}
        title={title}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={className}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHasPopup}
      aria-controls={ariaControls}
      className={className}
    >
      {children}
    </button>
  );
}

function ActionContent({
  icon,
  iconPosition = "left",
  children,
}: Pick<ActionProps, "icon" | "iconPosition" | "children">) {
  return (
    <>
      {icon && iconPosition === "left" ? (
        <span
          aria-hidden="true"
          className="shrink-0 [&>svg]:size-[1.15em]"
        >
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
      {icon && iconPosition === "right" ? (
        <span
          aria-hidden="true"
          className="shrink-0 [&>svg]:size-[1.15em]"
        >
          {icon}
        </span>
      ) : null}
    </>
  );
}

export function PrimaryButton(props: ActionProps) {
  const {
    children,
    size = "md",
    icon,
    iconPosition = "left",
    fullWidth = false,
    className,
    href,
    onClick,
    disabled,
    type,
    title,
    target,
    rel,
    "aria-label": ariaLabel,
  } = props;

  return (
    <ActionRoot
      href={href}
      onClick={onClick}
      disabled={disabled}
      type={type}
      title={title}
      target={target}
      rel={rel}
      ariaLabel={ariaLabel}
      className={cn(
        "xt-button xt-button-primary",
        textSizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
    >
      <ActionContent icon={icon} iconPosition={iconPosition}>
        {children}
      </ActionContent>
    </ActionRoot>
  );
}

export function SecondaryButton(props: ActionProps) {
  const {
    children,
    size = "md",
    icon,
    iconPosition = "left",
    fullWidth = false,
    className,
    href,
    onClick,
    disabled,
    type,
    title,
    target,
    rel,
    "aria-label": ariaLabel,
  } = props;

  return (
    <ActionRoot
      href={href}
      onClick={onClick}
      disabled={disabled}
      type={type}
      title={title}
      target={target}
      rel={rel}
      ariaLabel={ariaLabel}
      className={cn(
        "xt-button xt-button-secondary",
        textSizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
    >
      <ActionContent icon={icon} iconPosition={iconPosition}>
        {children}
      </ActionContent>
    </ActionRoot>
  );
}

interface IconButtonProps {
  label: string;
  icon: ReactNode;
  size?: ButtonSize;
  variant?: "glass" | "ghost" | "primary";
  className?: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  "aria-expanded"?: boolean;
  "aria-haspopup"?: "dialog" | "menu";
  "aria-controls"?: string;
}

const iconVariantClasses = {
  glass: "xt-button xt-icon-button",
  ghost: "xt-button xt-button-ghost p-0",
  primary: "xt-button xt-button-primary p-0",
} as const;

export function IconButton({
  label,
  icon,
  size = "md",
  variant = "glass",
  className,
  href,
  onClick,
  disabled,
  "aria-expanded": ariaExpanded,
  "aria-haspopup": ariaHasPopup,
  "aria-controls": ariaControls,
}: IconButtonProps) {
  return (
    <ActionRoot
      href={href}
      onClick={onClick}
      disabled={disabled}
      ariaLabel={label}
      ariaExpanded={ariaExpanded}
      ariaHasPopup={ariaHasPopup}
      ariaControls={ariaControls}
      title={label}
      className={cn(
        iconVariantClasses[variant],
        iconSizeClasses[size],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="inline-flex [&>svg]:size-[1.15rem]"
      >
        {icon}
      </span>
    </ActionRoot>
  );
}

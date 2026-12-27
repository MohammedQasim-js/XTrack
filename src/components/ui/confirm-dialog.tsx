"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ShieldCheck, TriangleAlert, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { xtrackEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  icon?: LucideIcon;
  confirmDisabled?: boolean;
  children?: ReactNode;
  className?: string;
}

/**
 * Controlled confirmation dialog. The caller owns the open state and the
 * confirm action, so the dialog can never complete a side effect by itself.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  icon,
  confirmDisabled = false,
  children,
  className,
}: ConfirmDialogProps) {
  const reduceMotion = usePrefersReducedMotion();
  const Icon = icon ?? (tone === "danger" ? TriangleAlert : ShieldCheck);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="xt-glass-overlay fixed inset-0 z-50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.2 }}
              />
            </Dialog.Overlay>
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
              <Dialog.Content asChild forceMount>
                <motion.div
                  className={cn(
                    "xt-glass xt-glass-modal relative max-h-[calc(100dvh_-_2rem)] w-full max-w-lg overflow-y-auto p-6 sm:p-7",
                    className,
                  )}
                  initial={{
                    opacity: 0,
                    y: reduceMotion ? 0 : 14,
                    scale: reduceMotion ? 1 : 0.97,
                  }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: reduceMotion ? 0 : 8,
                    scale: reduceMotion ? 1 : 0.98,
                  }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.22,
                    ease: xtrackEase,
                  }}
                >
                  <div className="flex items-start gap-4 pr-10">
                    <span
                      className={cn(
                        "inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border",
                        tone === "danger"
                          ? "border-xtrack-orange/45 bg-xtrack-orange/15 text-xtrack-orange"
                          : "border-xtrack-primary/45 bg-xtrack-primary/25 text-ink",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <Dialog.Title className="xt-heading-3">
                        {title}
                      </Dialog.Title>
                      <Dialog.Description className="xt-body-sm mt-2 text-ink-muted">
                        {description}
                      </Dialog.Description>
                    </div>
                  </div>

                  {children ? <div className="mt-5">{children}</div> : null}

                  <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <SecondaryButton
                      onClick={() => onOpenChange(false)}
                      disabled={confirmDisabled}
                    >
                      {cancelLabel}
                    </SecondaryButton>
                    <PrimaryButton
                      onClick={onConfirm}
                      disabled={confirmDisabled}
                    >
                      {confirmLabel}
                    </PrimaryButton>
                  </div>

                  <IconButton
                    className="absolute right-4 top-4"
                    label="Close dialog"
                    icon={<X />}
                    size="sm"
                    variant="ghost"
                    onClick={() => onOpenChange(false)}
                  />
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}

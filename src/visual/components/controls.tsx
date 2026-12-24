"use client";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/visual/lib/cn";

type ButtonProps = ComponentProps<"button"> & { variant?: "plain" | "primary" | "ghost"; icon?: LucideIcon };

export const Button = ({ variant = "plain", icon: Icon, className, children, ...props }: ButtonProps) => (
  <button type="button" className={cn("button", variant !== "plain" && variant, className)} {...props}>
    {Icon && <Icon aria-hidden />}
    {children}
  </button>
);

/** The label is read by screen readers and shown as a tooltip. */
export const IconButton = ({ label, icon: Icon, variant = "ghost", className, ...props }: ButtonProps & { label: string; icon: LucideIcon }) => (
  <button type="button" className={cn("button square", variant !== "plain" && variant, className)} aria-label={label} data-tip={label} {...props}>
    <Icon aria-hidden />
  </button>
);

export const EmptyState = ({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) => (
  <div className="empty-state">
    <h2>{title}</h2>
    {children}
    {actions && <div className="row">{actions}</div>}
  </div>
);

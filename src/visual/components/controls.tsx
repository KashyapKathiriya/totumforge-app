"use client";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button as Primitive, type ButtonProps } from "@/visual/components/ui/button";

type IconProps = ButtonProps & { icon?: LucideIcon };

export const Button = ({ icon: Icon, children, ...props }: IconProps) => (
  <Primitive {...props}>
    {Icon && <Icon aria-hidden />}
    {children}
  </Primitive>
);

/** The label is read by screen readers and shown as a tooltip. */
export const IconButton = ({ label, icon: Icon, variant = "ghost", ...props }: ButtonProps & { label: string; icon: LucideIcon }) => (
  <Primitive variant={variant} size="icon" aria-label={label} data-tip={label} {...props}>
    <Icon aria-hidden />
  </Primitive>
);

export const EmptyState = ({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) => (
  <div className="empty-state">
    <h2>{title}</h2>
    {children}
    {actions && <div className="row">{actions}</div>}
  </div>
);

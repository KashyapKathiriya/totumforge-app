"use client";
// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import type { ComponentProps } from "react";
import { cn } from "@/visual/lib/cn";

export const Input = ({ className, ...props }: ComponentProps<"input">) => <input data-slot="input" className={cn("input", className)} {...props} />;

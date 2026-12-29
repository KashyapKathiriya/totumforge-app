"use client";
// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { Check } from "lucide-react";
import { cn } from "@/visual/lib/cn";

export const Checkbox = ({ className, ...props }: CheckboxPrimitive.Root.Props & { className?: string }) => (
  <CheckboxPrimitive.Root data-slot="checkbox" className={cn("checkbox", className)} {...props}>
    <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="checkbox-mark">
      <Check aria-hidden />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
);

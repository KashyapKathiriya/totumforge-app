"use client";
// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@/visual/lib/cn";

export const Switch = ({ className, ...props }: SwitchPrimitive.Root.Props & { className?: string }) => (
  <SwitchPrimitive.Root data-slot="switch" className={cn("toggle", className)} {...props}>
    <SwitchPrimitive.Thumb data-slot="switch-thumb" className="toggle-thumb" />
  </SwitchPrimitive.Root>
);

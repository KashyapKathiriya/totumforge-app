"use client";
// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import { Radio } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import type { ComponentProps } from "react";
import { cn } from "@/visual/lib/cn";

export const RadioGroup = ({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive> & { className?: string }) => (
  <RadioGroupPrimitive data-slot="radio-group" className={cn("segmented", className)} {...props} />
);

/** One segment. The whole segment is the radio button. */
export const RadioGroupItem = (props: Radio.Root.Props) => <Radio.Root data-slot="radio-group-item" className="segment" {...props} />;

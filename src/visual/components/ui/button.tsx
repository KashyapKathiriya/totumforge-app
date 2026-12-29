// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/visual/lib/cn";

export const buttonVariants = cva("button", {
  variants: {
    variant: { default: "primary", outline: "", ghost: "ghost" },
    size: { default: "", icon: "square" },
  },
  defaultVariants: { variant: "outline", size: "default" },
});

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export const Button = ({ variant, size, className, ...props }: ButtonProps) => (
  <button type="button" data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
);

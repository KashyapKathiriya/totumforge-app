"use client";
// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "@/visual/lib/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTitle = DialogPrimitive.Title;
export const DialogClose = DialogPrimitive.Close;

export const DialogContent = ({ className, ...props }: DialogPrimitive.Popup.Props & { className?: string }) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Backdrop data-slot="dialog-overlay" className="dialog-overlay" />
    <DialogPrimitive.Popup data-slot="dialog-content" className={cn("dialog", className)} {...props} />
  </DialogPrimitive.Portal>
);

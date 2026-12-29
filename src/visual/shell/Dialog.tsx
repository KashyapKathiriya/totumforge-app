"use client";
import type { ReactNode } from "react";
import { Dialog as Root, DialogContent } from "@/visual/components/ui/dialog";

type Props = Omit<Parameters<typeof DialogContent>[0], "children"> & { onClose: () => void; children: ReactNode };

/** A shadcn dialog that is open while it is mounted. The parent decides what closing means. */
export const Dialog = ({ onClose, ...props }: Props) => (
  <Root open onOpenChange={(open) => !open && onClose()}>
    <DialogContent {...props} />
  </Root>
);

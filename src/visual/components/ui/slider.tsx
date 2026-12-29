"use client";
// From shadcn/ui (Base UI flavour), styled with the site's own classes. See DESIGN.md.
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "@/visual/lib/cn";

interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

export const Slider = ({ value, onValueChange, className, "aria-label": label, ...props }: SliderProps) => (
  <SliderPrimitive.Root
    data-slot="slider"
    className={cn("slider", className)}
    value={value}
    onValueChange={(next) => onValueChange(Array.isArray(next) ? next[0] : (next as number))}
    thumbAlignment="edge"
    {...props}
  >
    <SliderPrimitive.Control className="slider-control">
      <SliderPrimitive.Track data-slot="slider-track" className="slider-track">
        <SliderPrimitive.Indicator data-slot="slider-range" className="slider-range" />
        <SliderPrimitive.Thumb data-slot="slider-thumb" className="slider-thumb" aria-label={label} />
      </SliderPrimitive.Track>
    </SliderPrimitive.Control>
  </SliderPrimitive.Root>
);

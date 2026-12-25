import { useEffect, useRef, useState } from "react";

/** True once the element has been on screen. */
export function useSeen<T extends Element>() {
  const element = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.2 });
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, []);
  return [element, seen] as const;
}

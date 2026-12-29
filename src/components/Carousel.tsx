import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';
import { useReducedMotion } from '@/lib/useReducedMotion';

export interface CarouselItem {
  id: string;
  content: ReactNode;
}

export interface CarouselProps {
  label: string;
  items: CarouselItem[];
  className?: string;
}

export function Carousel({ label, items, className }: CarouselProps) {
  const regionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, nextIndex));
      setActiveIndex(clamped);

      const track = trackRef.current;
      if (!track) return;
      const slide = track.children.item(clamped) as HTMLElement | null;
      if (!slide) return;

      if (typeof track.scrollTo === 'function') {
        track.scrollTo({
          left: slide.offsetLeft,
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }
    },
    [items.length, reducedMotion],
  );

  useEffect(() => {
    const region = regionRef.current;
    if (!region) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };

    region.addEventListener('keydown', handleKeyDown);
    return () => region.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, scrollToIndex]);

  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const children = Array.from(track.children) as HTMLElement[];
    if (children.length === 0) return;

    let closestIndex = 0;
    let smallestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i];
      if (!child) continue;
      const distance = Math.abs(child.offsetLeft - track.scrollLeft);
      if (distance < smallestDistance) {
        smallestDistance = distance;
        closestIndex = i;
      }
    }
    setActiveIndex(closestIndex);
  }, []);

  return (
    <div
      ref={regionRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className={cn('relative', className)}
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="no-scrollbar flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth motion-reduce:scroll-auto pb-4"
      >
        {items.map((item, index) => (
          <div
            key={item.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
            className="snap-start shrink-0 basis-[82%] sm:basis-[46%] lg:basis-[calc(33.333%-14px)] min-w-0"
          >
            {item.content}
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <p
          aria-live="polite"
          className="text-[14px] text-[var(--surface-fg-muted)] tabular-nums"
        >
          {activeIndex + 1} of {items.length}
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous slide"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--surface-card)] text-[var(--surface-fg)] transition-opacity duration-200 cursor-pointer hover:opacity-85 disabled:opacity-35 disabled:cursor-not-allowed motion-reduce:transition-none"
          >
            <ChevronLeft
              aria-hidden="true"
              className="h-5 w-5"
              strokeWidth={1.5}
            />
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            disabled={activeIndex >= items.length - 1}
            aria-label="Next slide"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--surface-card)] text-[var(--surface-fg)] transition-opacity duration-200 cursor-pointer hover:opacity-85 disabled:opacity-35 disabled:cursor-not-allowed motion-reduce:transition-none"
          >
            <ChevronRight
              aria-hidden="true"
              className="h-5 w-5"
              strokeWidth={1.5}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

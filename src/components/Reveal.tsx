import { useEffect, useRef, useState, type ReactNode } from 'react';

interface RevealOptions {
  threshold?: number;
  rootMargin?: string;
}

export function useScrollReveal(options?: RevealOptions) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    // Immediately reveal if already inside viewport on mount or anchor jump
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: options?.threshold ?? 0.12,
        rootMargin: options?.rootMargin ?? '0px 0px -6% 0px',
      },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [options?.rootMargin, options?.threshold]);

  return { ref, visible };
}

interface RevealProps {
  children: ReactNode;
  delayMs?: number;
  distancePx?: number;
  className?: string;
}

export function Reveal({
  children,
  delayMs = 0,
  distancePx = 26,
  className = '',
}: RevealProps) {
  const { ref, visible } = useScrollReveal();

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : `translate3d(0, ${distancePx}px, 0)`,
        transitionProperty: 'opacity, transform',
        transitionDuration: '820ms',
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        transitionDelay: `${delayMs}ms`,
        willChange: visible ? 'auto' : 'opacity, transform',
      }}
    >
      {children}
    </div>
  );
}

interface SplitWordsProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  baseDelayMs?: number;
  staggerMs?: number;
}

/**
 * Editorial masked word-by-word fade and glide reveal triggered smoothly on scroll.
 */
export function SplitWords({
  text,
  className = '',
  as = 'h2',
  baseDelayMs = 60,
  staggerMs = 52,
}: SplitWordsProps) {
  const { ref, visible } = useScrollReveal({ threshold: 0.15 });
  const words = text.split(/\s+/).filter(Boolean);
  const Tag = as;

  return (
    <div ref={ref}>
      <Tag className={className} aria-label={text}>
        {words.map((word, idx) => (
          <span
            key={`${word}-${idx}`}
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom pb-[0.06em]"
          >
            <span
              className="inline-block"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 108%, 0)',
                transitionProperty: 'opacity, transform',
                transitionDuration: '760ms',
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                transitionDelay: `${baseDelayMs + idx * staggerMs}ms`,
              }}
            >
              {word}
            </span>
            {idx < words.length - 1 ? '\u00A0' : ''}
          </span>
        ))}
      </Tag>
    </div>
  );
}

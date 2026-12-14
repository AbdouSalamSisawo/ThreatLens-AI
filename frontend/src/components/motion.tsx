/* Motion primitives: scroll reveal, a letter-by-letter blur-in headline, a
   word-by-word reveal, a count-up number and the button text roll.
   Every effect is decorative: content is in the DOM from the start, the CSS
   hides it only once JS has marked the page ready (html.js-reveal), and
   people who prefer reduced motion see everything at once. */

import { createElement, useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** Calls back once, the first time the element scrolls into view. */
function useInView<T extends Element>(onEnter: () => void, threshold = 0.15) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      onEnter();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onEnter();
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // onEnter is stable enough for a one-shot effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threshold]);
  return ref;
}

/** Fades content up (or scales a visual in) as it enters the viewport. */
export function Reveal({
  as = "div",
  variant = "up",
  delay = 0,
  className,
  style,
  children,
  ...rest
}: {
  as?: ElementType;
  variant?: "up" | "scale";
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  [key: string]: unknown;
}) {
  const ref = useInView<HTMLElement>(() => ref.current?.classList.add("is-visible"));
  return createElement(
    as,
    {
      ref,
      "data-reveal": variant === "scale" ? "scale" : "",
      className,
      style: { ...style, ["--reveal-delay" as string]: `${delay}ms` },
      ...rest,
    },
    children,
  );
}

/** Headline whose letters blur in one after another on load. Screen readers
    get the plain sentence; the letters are presentation only. */
export function BlurInText({ text, step = 28, start = 100 }: { text: string; step?: number; start?: number }) {
  let i = 0;
  const words = text.split(" ");
  return (
    <span>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden className="inline-block whitespace-nowrap">
          {Array.from(word).map((ch, c) => (
            <span key={c} className="blur-letter" style={{ animationDelay: `${start + i++ * step}ms` }}>
              {ch}
            </span>
          ))}
          {w < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </span>
  );
}

/** Heading whose words blur in one by one when it scrolls into view. */
export function RevealWords({ text, step = 90 }: { text: string; step?: number }) {
  const ref = useInView<HTMLSpanElement>(() => ref.current?.classList.add("is-visible"));
  const words = text.split(" ");
  return (
    <span ref={ref} data-reveal-words="">
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden>
          <span className="reveal-word" style={{ animationDelay: `${w * step}ms` }}>
            {word}
          </span>
          {w < words.length - 1 && " "}
        </span>
      ))}
    </span>
  );
}

/** Counts from 0 to a real value once visible. Renders the final value
    straight away for reduced motion and for assistive technology. */
export function CountUp({ value, format, duration = 1400 }: { value: number; format: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));
  const ref = useInView<HTMLSpanElement>(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(value * eased);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, 0.4);
  return (
    <span ref={ref}>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/** Button label that rolls up to an identical copy on hover. */
export function RollText({ children }: { children: string }) {
  return (
    <span className="roll">
      <span data-text={children}>{children}</span>
    </span>
  );
}

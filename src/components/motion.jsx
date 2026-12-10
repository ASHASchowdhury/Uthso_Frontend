import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { useEffect, useRef } from 'react';

const ease = [0.2, 0.7, 0.2, 1];

/** Wraps each routed page: a soft rise-in so screens feel placed, not swapped. */
export function Page({ children, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -6, transition: { duration: 0.15 } }}
      transition={{ duration: 0.4, ease }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Children marked <Stagger.Item> fade up one after another. */
export function Stagger({ children, className = '', as = 'div', delay = 0, gap = 0.05, ...rest }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }}
      {...rest}
    >
      {children}
    </M>
  );
}
Stagger.Item = function StaggerItem({ children, className = '', as = 'div', ...rest }) {
  const M = motion[as];
  return (
    <M
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.42, ease } },
      }}
      {...rest}
    >
      {children}
    </M>
  );
};

/** Counts up from 0 the first time it scrolls into view. */
export function AnimatedNumber({ value = 0, className = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString('en-US'));
  useEffect(() => {
    if (!inView) return;
    if (reduce) return mv.set(value);
    const c = animate(mv, value, { duration: 0.9, ease: 'easeOut' });
    return c.stop;
  }, [inView, value, reduce, mv]);
  return (
    <motion.span ref={ref} className={`num ${className}`}>
      {rounded}
    </motion.span>
  );
}

const ECG = 'M0 30 H70 L80 30 L88 10 L96 50 L104 22 L110 30 H160 L168 30 L174 4 L182 56 L190 30 H260 L268 30 L276 16 L284 44 L292 30 H360';

/** The Utsho heartbeat line. Draws itself, then a glint runs along it. */
export function Pulse({ className = '', stroke = 'currentColor', loop = true, width = 360 }) {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 360 60" width={width} className={className} aria-hidden="true" fill="none">
      <motion.path
        d={ECG}
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.35"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.6, ease: 'easeInOut' }}
      />
      {!reduce && loop && (
        <motion.path
          d={ECG}
          stroke={stroke}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0.12, pathOffset: -0.12 }}
          animate={{ pathOffset: 1.05 }}
          transition={{ duration: 2.6, ease: 'linear', repeat: Infinity, delay: 1.2, repeatDelay: 0.6 }}
        />
      )}
    </svg>
  );
}

/** A small live dot, e.g. for "checked in" or "live". */
export function LiveDot({ tone = 'bg-moss' }) {
  return (
    <span className="relative inline-flex h-2 w-2" aria-hidden="true">
      <span className={`absolute inset-0 rounded-full ${tone} animate-ping2`} />
      <span className={`relative h-2 w-2 rounded-full ${tone}`} />
    </span>
  );
}

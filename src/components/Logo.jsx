import { motion } from 'framer-motion';

/** Utsho (উৎস, "source"): a spring drop with a heartbeat through it. */
export function LogoMark({ size = 36, animated = true, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#2F5E5B" />
      <path d="M20 7c5.5 7.2 9 12.1 9 16.4A9 9 0 0 1 11 23.4C11 19.1 14.5 14.2 20 7Z" fill="#E3ECE8" />
      <motion.path
        d="M12.5 24h4l1.6-3.6 2.6 6.4 1.8-4.2 1.2 1.4h3.8"
        fill="none"
        stroke="#2F5E5B"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={animated ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: 'easeInOut', delay: 0.2 }}
      />
    </svg>
  );
}

export function Wordmark({ dark = false, sub = 'Oncology record' }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-tight">
        <p className={`font-serif text-lg font-semibold ${dark ? 'text-white' : 'text-ink'}`}>
          Utsho <span className={`bn text-md font-normal ${dark ? 'text-sand' : 'text-ochre'}`}>উৎস</span>
        </p>
        {sub && <p className={`text-xs ${dark ? 'text-charcoal-sub' : 'text-ink-muted'}`}>{sub}</p>}
      </div>
    </div>
  );
}

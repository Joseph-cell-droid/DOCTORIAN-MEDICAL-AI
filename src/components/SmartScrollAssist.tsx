import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface SmartScrollAssistProps {
  currentView: string;
}

export const SmartScrollAssist: React.FC<SmartScrollAssistProps> = ({ currentView }) => {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastPctRef = useRef(-1);
  const lastVisRef = useRef(false);

  useEffect(() => {
    if (currentView === 'ai_nexus') {
      setVisible(false);
      return;
    }

    const viewport = document.getElementById('app-scroll-viewport');
    const target: EventTarget = viewport || window;

    const measure = () => {
      rafRef.current = null;
      const top = viewport ? viewport.scrollTop : window.scrollY;
      const maxScroll = viewport
        ? Math.max(1, viewport.scrollHeight - viewport.clientHeight)
        : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      const nextVisible = top > 300;
      const nextPct = Math.min(100, Math.max(0, Math.round((top / maxScroll) * 100)));

      if (nextVisible !== lastVisRef.current) {
        lastVisRef.current = nextVisible;
        setVisible(nextVisible);
      }
      if (Math.abs(nextPct - lastPctRef.current) >= 2 || nextPct === 0 || nextPct === 100) {
        lastPctRef.current = nextPct;
        setProgress(nextPct);
      }
    };

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(measure);
    };

    measure();
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', handleScroll);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [currentView]);

  const handleScrollToTop = () => {
    const prefersReduced = document.documentElement.classList.contains('reduced-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const viewport = document.getElementById('app-scroll-viewport');
    if (viewport) {
      viewport.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    }
  };

  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          key="smart-scroll-top-btn"
          initial={{ opacity: 0, scale: 0.85, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 12 }}
          transition={{ duration: 0.18 }}
          onClick={handleScrollToTop}
          aria-label="Scroll cleanly back to top"
          title={`Back to top (${progress}% read)`}
          className="fixed bottom-[calc(74px+env(safe-area-inset-bottom,0px))] right-3.5 sm:bottom-[92px] sm:right-6 z-[95] w-11 h-11 rounded-full bg-white/92 dark:bg-[#192946]/92 backdrop-blur-xl border border-slate-200/90 dark:border-cyan-400/35 shadow-lg shadow-slate-900/15 dark:shadow-slate-950/50 flex items-center justify-center text-slate-800 dark:text-cyan-300 hover:scale-105 active:scale-95 transition-transform cursor-pointer group"
        >
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 44 44">
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.15"
              strokeWidth="2.5"
            />
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 140ms ease-out' }}
            />
          </svg>
          <ArrowUp size={16} strokeWidth={2.3} className="relative z-10 group-hover:-translate-y-0.5 transition-transform" />
        </motion.button>
      )}
    </AnimatePresence>
  );
};

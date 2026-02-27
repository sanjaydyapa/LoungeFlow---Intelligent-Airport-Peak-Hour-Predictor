import { useState, useRef, useEffect, useCallback } from 'react';
import { Clock, ChevronDown } from 'lucide-react';

/**
 * Custom styled hour-range dropdown that matches dashboard UI.
 * Replaces native <select> with a fully styled overlay.
 */
export default function HourDropdown({ forecastHours, selectedIdx, onChange }) {
  const [open, setOpen] = useState(false);      // logical state
  const [visible, setVisible] = useState(false); // controls DOM mount
  const ref = useRef(null);
  const menuRef = useRef(null);

  /* open: mount first, then animate in */
  const doOpen = useCallback(() => {
    setVisible(true);
    setOpen(true);
  }, []);

  /* close: animate out, then unmount after animation ends */
  const doClose = useCallback(() => {
    setOpen(false);
    /* unmount after the exit animation finishes */
    const el = menuRef.current;
    if (el) {
      const onEnd = () => { setVisible(false); el.removeEventListener('animationend', onEnd); };
      el.addEventListener('animationend', onEnd);
    } else {
      setVisible(false);
    }
  }, []);

  /* close on outside click */
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) doClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [doClose]);

  /* close on Escape */
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') doClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [doClose]);

  const formatLabel = (h) => {
    const hr = parseInt(h.hour);
    return `${h.hour} – ${String(hr + 1).padStart(2, '0')}:00`;
  };

  const current = forecastHours[selectedIdx];

  return (
    <div className="relative" ref={ref}>
      {/* ── Trigger ── */}
      <button
        type="button"
        onClick={() => (open ? doClose() : doOpen())}
        className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 transition-all duration-200 cursor-pointer group"
      >
        <Clock className="w-3.5 h-3.5 text-slate-400 group-hover:text-primary-500 transition-colors" />
        <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">
          {current ? formatLabel(current) : '—'}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {/* ── Overlay ── */}
      {visible && (
        <div
          ref={menuRef}
          className={`absolute right-0 top-full mt-1.5 z-50 min-w-[170px] bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-lg shadow-slate-200/60 py-1 ${open ? 'dropdown-open' : 'dropdown-close'}`}
        >
          {forecastHours.map((h, i) => {
            const active = i === selectedIdx;
            return (
              <button
                key={i}
                type="button"
                onClick={() => { onChange(i); doClose(); }}
                className={`w-full text-left px-4 py-2 text-sm transition-all duration-150 cursor-pointer
                  ${active
                    ? 'bg-primary-50 text-primary-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium hover:translate-x-0.5'
                  }`}
                style={{ transitionDelay: open ? `${i * 25}ms` : '0ms' }}
              >
                {formatLabel(h)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

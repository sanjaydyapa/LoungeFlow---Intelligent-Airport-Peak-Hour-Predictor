import { useState, useEffect, useRef } from 'react';
import { Plane, Clock } from 'lucide-react';

/**
 * Header component.
 * @param {{ simTime?: string | null }} props
 *   simTime – ISO-ish timestamp from the simulation (e.g. "2024-08-15 14:00").
 *   When provided the clock shows the simulation date+time and "ticks" forward
 *   at an accelerated pace (~60× real-time so 1 min simulated = 1 sec wall-clock)
 *   until the next simTime update arrives.
 *   When null / undefined the clock shows "--:--:--" waiting for simulation.
 */
export default function Header({ simTime }) {
  const [displayTime, setDisplayTime] = useState(null);
  const intervalRef = useRef(null);
  const baseRef = useRef(null);       // Date object of the latest simTime
  const wallStartRef = useRef(null);  // wall-clock ms when simTime last changed
  const SPEED = 60; // 60× real-time between reveals

  /* When simTime changes, reset the accelerated clock base */
  useEffect(() => {
    if (!simTime) {
      setDisplayTime(null);
      clearInterval(intervalRef.current);
      return;
    }
    const parsed = new Date(simTime.replace(' ', 'T'));
    if (isNaN(parsed)) return;
    baseRef.current = parsed;
    wallStartRef.current = Date.now();
    setDisplayTime(parsed);

    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      const elapsed = Date.now() - wallStartRef.current;
      const simElapsed = elapsed * SPEED;
      setDisplayTime(new Date(baseRef.current.getTime() + simElapsed));
    }, 1000);

    return () => clearInterval(intervalRef.current);
  }, [simTime]);

  const formattedDate = displayTime
    ? displayTime.toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      })
    : null;

  const formattedTime = displayTime
    ? displayTime.toLocaleTimeString('en-US', {
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      })
    : null;

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center shadow-lg shadow-primary-500/25">
              <Plane className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                LoungeFlow <span className="gradient-text">AI</span>
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                6-Hour Forecast & Resource Optimization Dashboard
              </p>
            </div>
          </div>

          {/* Right Side Controls */}
          <div className="flex items-center gap-4 flex-wrap">
            {/* Airport badge — ATL only */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-medium text-slate-700">
              <span className="text-primary-600 font-semibold">ATL</span>
              <span className="hidden sm:inline text-slate-500">|</span>
              <span className="hidden sm:inline">Hartsfield–Jackson Atlanta International Airport</span>
            </div>

            {/* Date & Time — synced with simulation */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Clock className="w-4 h-4 text-primary-500" />
              {displayTime ? (
                <div className="text-sm">
                  <span className="text-slate-500 hidden md:inline">{formattedDate} · </span>
                  <span className="font-semibold text-slate-800 tabular-nums">{formattedTime}</span>
                </div>
              ) : (
                <span className="text-sm text-slate-400 font-medium">Waiting for simulation…</span>
              )}
              <span className={`w-2 h-2 rounded-full ${displayTime ? 'bg-emerald-500 pulse-dot' : 'bg-slate-300'}`} />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

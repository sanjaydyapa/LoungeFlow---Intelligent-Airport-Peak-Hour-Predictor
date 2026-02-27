import { useState, useEffect, useMemo, useCallback } from 'react';
import Header from './components/Header';
import KPICards from './components/KPICards';
import HistoricalChart from './components/HistoricalChart';
import ForecastChart from './components/ForecastChart';
import StaffingPanel from './components/StaffingPanel';
import MenuPanel from './components/MenuPanel';
import {
  fetchHistorical,
  fetchForecast,
  fetchKPI,
} from './services/api';
import {
  generateHistoricalData,
  generateForecastData,
  getKPIData,
} from './data/dummyData';

function App() {
  /* ── live API state ── */
  const [historicalData, setHistoricalData] = useState(null);
  const [forecastData, setForecastData]     = useState(null);
  const [kpiData, setKpiData]               = useState(null);
  const [apiReady, setApiReady]             = useState(false);

  /* ── simulation state (lifted from ForecastChart) ── */
  const [simState, setSimState] = useState(null);

  /* ── fallback dummy data ── */
  const dummyHistorical = useMemo(() => generateHistoricalData(), []);
  const dummyForecast   = useMemo(() => generateForecastData(), []);
  const dummyKpi        = useMemo(() => getKPIData(dummyHistorical, dummyForecast), [dummyHistorical, dummyForecast]);

  /* ── fetcher ── */
  const loadAll = useCallback(async () => {
    try {
      const [hist, fc, kpi] = await Promise.all([
        fetchHistorical(),
        fetchForecast(),
        fetchKPI(),
      ]);
      if (hist.ok)  setHistoricalData(hist.data);
      if (fc.ok)    setForecastData(fc.data.forecast);
      if (kpi.ok)   setKpiData(kpi.data);
      setApiReady(hist.ok && fc.ok);
    } catch {
      console.warn('API unreachable — using fallback data');
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  /* ── resolve data (API → fallback) ── */
  const h = historicalData ?? dummyHistorical;

  /* ── Refetch historical data when simulation starts (anchor to sim start time) ── */
  useEffect(() => {
    if (!simState?.startTimestamp) return;
    (async () => {
      const { data, ok } = await fetchHistorical(48, simState.startTimestamp);
      if (ok && data) setHistoricalData(data);
    })();
  }, [simState?.startTimestamp]);

  /* ── Derive KPIs from simulation state ── */
  const simKpi = useMemo(() => {
    if (!simState) return null;
    const revealed = simState.revealed || [];
    const forecast = simState.forecast || [];
    if (!revealed.length) return null;

    const latest = revealed[revealed.length - 1];
    const currentCrowd = latest.actual;

    // Next hour prediction: the next un-revealed forecast point
    const nextStep = revealed.length;
    const nextForecast = forecast[nextStep];
    const nextHourPrediction = nextForecast ? nextForecast.predicted : latest.predicted;

    // Peak across all forecast points
    const peakEntry = forecast.reduce((p, c) => (c.predicted > p.predicted ? c : p), forecast[0]);
    const peakToday = peakEntry?.predicted ?? 0;
    const peakTime = peakEntry?.time || peakEntry?.hour || '--';

    // Average of revealed actuals
    const avgDailyCrowd = Math.round(
      revealed.reduce((sum, r) => sum + r.actual, 0) / revealed.length
    );

    return { currentCrowd, nextHourPrediction, peakToday, peakTime, avgDailyCrowd };
  }, [simState]);

  // KPI: use sim-derived values during simulation, placeholder when idle
  const k = simKpi ?? kpiData ?? dummyKpi;

  /* ── Forecast hours for staffing & menu panels ── */
  const forecastHours = useMemo(() => {
    if (!simState) return [];
    const forecast = simState.forecast || [];
    const revealed = simState.revealed || [];
    return forecast.map((f, i) => {
      const r = revealed.find((rv) => rv.step === i);
      return {
        hour: f.hour,
        label: f.fullLabel || f.hour,
        predicted: f.predicted,
        actual: r?.actual ?? null,
        accuracy: r?.accuracy ?? null,
        revealed: !!r,
      };
    });
  }, [simState]);

  /* ── Sim time for the header clock ── */
  const simTime = useMemo(() => {
    if (!simState) return null;
    const revealed = simState.revealed || [];
    if (!revealed.length) return null;
    return revealed[revealed.length - 1].timestamp; // "YYYY-MM-DD HH:MM"
  }, [simState]);

  return (
    <div className="min-h-screen bg-surface">
      <Header simTime={simTime} />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Connection badge */}
        <div className="flex justify-end">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full ${
              apiReady
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${apiReady ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {apiReady ? 'Live ML Predictions' : 'Demo Mode (API offline)'}
          </span>
        </div>

        {/* KPI Summary Cards */}
        <KPICards kpiData={k} simActive={!!simKpi} />

        {/* 6-Hour Forecast - Main Highlight */}
        <ForecastChart onSimUpdate={setSimState} />

        {/* Historical Chart */}
        <HistoricalChart data={h} />

        {/* Staffing & Menu — side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <StaffingPanel forecastHours={forecastHours} />
          <MenuPanel forecastHours={forecastHours} />
        </div>

        {/* Footer */}
        <footer className="text-center py-6 border-t border-slate-200">
          <p className="text-xs text-slate-400">
            LoungeFlow AI · Smart Airport Lounge Optimization · Powered by Predictive Analytics
          </p>
        </footer>
      </main>
    </div>
  );
}

export default App;

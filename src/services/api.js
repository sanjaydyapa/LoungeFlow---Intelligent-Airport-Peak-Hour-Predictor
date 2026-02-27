/**
 * LoungeFlow AI – API Service Layer
 * Connects the React dashboard to the Flask backend.
 * Falls back to dummy data if the API is unreachable.
 */

const API_BASE = "http://127.0.0.1:5000/api";

async function apiFetch(endpoint, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { data: await res.json(), ok: true };
  } catch (err) {
    console.warn(`API ${endpoint} failed:`, err.message);
    return { data: null, ok: false, error: err.message };
  }
}

// ─── Data Endpoints ──────────────────────────────────────────────────

export async function fetchMetadata() {
  return apiFetch("/metadata");
}

export async function fetchHistorical(hours = 48, before = null) {
  let url = `/historical?hours=${hours}`;
  if (before) url += `&before=${encodeURIComponent(before)}`;
  return apiFetch(url);
}

export async function fetchForecast(offset) {
  const q = offset !== undefined ? `?offset=${offset}` : "";
  return apiFetch(`/forecast${q}`);
}

export async function fetchKPI() {
  return apiFetch("/kpi");
}

export async function fetchStaffing() {
  return apiFetch("/staffing");
}

export async function fetchMenu() {
  return apiFetch("/menu");
}

export async function fetchHourlyResources(startHour, endHour) {
  return apiFetch(`/hourly-resources?start=${startHour}&end=${endHour}`);
}

// ─── Simulation Endpoints ────────────────────────────────────────────

export async function startSimulation(offset, interval = 15) {
  return apiFetch("/simulation/start", {
    method: "POST",
    body: JSON.stringify({ offset, interval }),
  });
}

export async function fetchSimulationState() {
  return apiFetch("/simulation/state");
}

export async function resetSimulation() {
  return apiFetch("/simulation/reset", { method: "POST" });
}

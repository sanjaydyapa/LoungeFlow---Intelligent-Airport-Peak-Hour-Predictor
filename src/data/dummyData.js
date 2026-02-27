// Dummy data for the LoungeFlow AI Dashboard
// All data is placeholder and will be replaced with real API data

const now = new Date();
const currentHour = now.getHours();

// Helper to get day label
function getDayLabel(date) {
  const today = new Date(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.getDate() === today.getDate() && date.getMonth() === today.getMonth()) return 'Today';
  if (date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth()) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Generate historical data (past 48 hours)
export function generateHistoricalData() {
  const data = [];
  for (let i = 47; i >= 0; i--) {
    const date = new Date(now);
    date.setHours(date.getHours() - i);
    const hour = date.getHours();

    // Simulate realistic airport lounge patterns
    let baseCrowd;
    if (hour >= 5 && hour <= 8) baseCrowd = 60 + Math.random() * 40; // Morning rush
    else if (hour >= 11 && hour <= 14) baseCrowd = 70 + Math.random() * 35; // Lunch
    else if (hour >= 17 && hour <= 20) baseCrowd = 80 + Math.random() * 50; // Evening peak
    else if (hour >= 21 || hour <= 4) baseCrowd = 15 + Math.random() * 25; // Night
    else baseCrowd = 40 + Math.random() * 30; // Normal

    const dayLabel = getDayLabel(date);
    const timeStr = `${String(hour).padStart(2, '0')}:00`;

    data.push({
      time: `${dayLabel} ${timeStr}`,
      xLabel: `${dayLabel} ${String(hour).padStart(2, '0')}:00`,
      hour: timeStr,
      crowd: Math.round(baseCrowd),
      dayLabel,
      fullDate: date.toISOString(),
    });
  }
  return data;
}

// Generate 6-hour forecast data
export function generateForecastData() {
  const data = [];
  const peakHourOffset = 3; // Peak will be 3 hours from now

  for (let i = 0; i <= 6; i++) {
    const date = new Date(now);
    date.setHours(date.getHours() + i);
    const hour = date.getHours();

    let predicted;
    if (i === peakHourOffset) predicted = 124; // Peak hour
    else if (i === peakHourOffset - 1 || i === peakHourOffset + 1) predicted = 98 + Math.round(Math.random() * 15);
    else if (i === 0) predicted = 72 + Math.round(Math.random() * 10);
    else predicted = 55 + Math.round(Math.random() * 30);

    const dayLabel = getDayLabel(date);
    data.push({
      time: `${String(hour).padStart(2, '0')}:00`,
      dayLabel,
      fullLabel: `${dayLabel} ${String(hour).padStart(2, '0')}:00`,
      predicted,
      isPeak: i === peakHourOffset,
      confidence: 85 + Math.round(Math.random() * 12),
    });
  }
  return data;
}

// Get the peak forecast entry
export function getPeakForecast(forecastData) {
  return forecastData.reduce((peak, entry) =>
    entry.predicted > peak.predicted ? entry : peak
  , forecastData[0]);
}

// KPI values
export function getKPIData(historicalData, forecastData) {
  const currentCrowd = historicalData[historicalData.length - 1]?.crowd || 0;
  const nextHourPrediction = forecastData[1]?.predicted || 0;
  const peak = getPeakForecast(forecastData);
  const avgDaily = Math.round(
    historicalData.slice(-24).reduce((sum, d) => sum + d.crowd, 0) / 24
  );

  return {
    currentCrowd,
    nextHourPrediction,
    peakToday: peak.predicted,
    peakTime: peak.time,
    avgDailyCrowd: avgDaily,
  };
}

// Staffing recommendation
export function getStaffingRecommendation(forecastData) {
  const peak = getPeakForecast(forecastData);
  let recommended, status, statusColor, statusLabel;

  if (peak.predicted > 110) {
    recommended = 10;
    status = 'critical';
    statusColor = 'red';
    statusLabel = 'Critical Load';
  } else if (peak.predicted > 80) {
    recommended = 8;
    status = 'high';
    statusColor = 'yellow';
    statusLabel = 'High Demand';
  } else {
    recommended = 5;
    status = 'optimal';
    statusColor = 'green';
    statusLabel = 'Optimal';
  }

  return { recommended, status, statusColor, statusLabel };
}

// Menu recommendations
export function getMenuRecommendation(forecastData) {
  const peak = getPeakForecast(forecastData);
  const factor = peak.predicted / 100;

  return [
    { name: 'Coffee', quantity: Math.round(95 * factor), unit: 'cups' },
    { name: 'Sandwiches', quantity: Math.round(72 * factor), unit: 'units' },
    { name: 'Snacks', quantity: Math.round(88 * factor), unit: 'units' },
    { name: 'Beverages', quantity: Math.round(65 * factor), unit: 'bottles' },
    { name: 'Salads', quantity: Math.round(42 * factor), unit: 'units' },
    { name: 'Desserts', quantity: Math.round(35 * factor), unit: 'units' },
  ];
}

// Airport list
export const airports = [
  { code: 'ATL', name: 'Hartsfield–Jackson Atlanta International Airport' },
];

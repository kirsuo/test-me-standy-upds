// Saved recording runs: each Start → Stop Recording becomes its own run.
// Runs are kept in the browser's localStorage so they survive starting a new
// recording, a page refresh or a closed tab, until you delete them.
import type { SensorData } from '../types/sensor';

export interface Run {
  id: number;          // 1, 2, 3 … never reused, so "Run 2" always means the same run
  startedAt: string;   // ISO time the recording started
  data: SensorData[];
}

const STORAGE_KEY = 'hybrid-engine-runs-v1';

// Column order used to store rows compactly (arrays instead of objects).
const FIELDS = [
  'weight', 'avgWeight', 'zLoad0', 'avgZLoad0', 'zLoad1', 'avgZLoad1',
  'psi', 'avgPsi', 'temp1', 'temp2', 'temp3',
  'coldJunction1', 'coldJunction2', 'coldJunction3',
] as const;

interface StoredRun { id: number; startedAt: string; rows: number[][] }

const toStored = (run: Run): StoredRun => ({
  id: run.id,
  startedAt: run.startedAt,
  rows: run.data.map(d => [parseFloat(d.timestamp), ...FIELDS.map(f => d[f] as number)]),
});

const fromStored = (s: StoredRun): Run => ({
  id: s.id,
  startedAt: s.startedAt,
  data: s.rows.map(([t, ...vals]) => {
    const point = { timestamp: t.toFixed(3), currentTime: t.toFixed(3) } as SensorData;
    FIELDS.forEach((f, i) => { (point[f] as number) = vals[i]; });
    return point;
  }),
});

export function loadRuns(): Run[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredRun[]).map(fromStored) : [];
  } catch {
    return [];
  }
}

/** Returns false if the browser refused (storage full). */
export function saveRuns(runs: Run[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(runs.map(toStored)));
    return true;
  } catch {
    return false;
  }
}

// ── Summary numbers shown in the Saved Runs list ────────────────────────────
export function runSummary(run: Run) {
  const max = (k: keyof SensorData) =>
    run.data.reduce((m, d) => Math.max(m, (d[k] as number) || 0), 0);
  const last = run.data[run.data.length - 1];
  return {
    duration: last ? parseFloat(last.timestamp) : 0,
    points: run.data.length,
    peakWeight: max('weight'),
    peakPsi: max('psi'),
  };
}

// ── CSV export ──────────────────────────────────────────────────────────────
const fileStamp = (iso: string) => iso.replace(/[:.]/g, '-').replace(/-\d{3}Z$/, '');

export function runCsvFiles(run: Run): { name: string; rows: string[] }[] {
  const prefix = `run${run.id}`;
  const stamp = fileStamp(run.startedAt);
  const t = (d: SensorData) => parseFloat(d.timestamp).toFixed(3);
  return [
    {
      name: `${prefix}_force_${stamp}.csv`,
      rows: [
        'Time (s),Horiz Weight (lbs),Horiz Avg (lbs),Z-Cell0 (lbs),Z-Cell0 Avg (lbs),Z-Cell1 (lbs),Z-Cell1 Avg (lbs)',
        ...run.data.map(r => [t(r), r.weight.toFixed(4), r.avgWeight.toFixed(4), r.zLoad0.toFixed(4),
          r.avgZLoad0.toFixed(4), r.zLoad1.toFixed(4), r.avgZLoad1.toFixed(4)].join(',')),
      ],
    },
    {
      name: `${prefix}_pressure_${stamp}.csv`,
      rows: [
        'Time (s),Pressure (PSIG),Avg Pressure (PSIG)',
        ...run.data.map(r => `${t(r)},${r.psi.toFixed(3)},${r.avgPsi.toFixed(3)}`),
      ],
    },
    {
      name: `${prefix}_temperature_${stamp}.csv`,
      rows: [
        'Time (s),Sensor1 Hot (C),Sensor1 Ambient (C),Sensor2 Hot (C),Sensor2 Ambient (C),Sensor3 Hot (C),Sensor3 Ambient (C)',
        ...run.data.map(r => [t(r), r.temp1.toFixed(2), r.coldJunction1.toFixed(2), r.temp2.toFixed(2),
          r.coldJunction2.toFixed(2), r.temp3.toFixed(2), r.coldJunction3.toFixed(2)].join(',')),
      ],
    },
  ];
}

function downloadFile(name: string, rows: string[]) {
  const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.style.display = 'none';
  document.body.appendChild(link); link.click();
  setTimeout(() => { document.body.removeChild(link); URL.revokeObjectURL(url); }, 200);
}

/** Downloads the run's three CSV files (force, pressure, temperature). */
export function downloadRun(run: Run) {
  runCsvFiles(run).forEach((f, i) => setTimeout(() => downloadFile(f.name, f.rows), i * 150));
}

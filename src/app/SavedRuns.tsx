"use client"
import React from 'react';
import { runSummary, type Run } from './runStorage';

interface SavedRunsProps {
  runs: Run[];
  selectedRunId: number | null;
  isRecording: boolean;
  autoDownload: boolean;
  onAutoDownloadChange: (on: boolean) => void;
  onView: (id: number) => void;
  onDownload: (id: number) => void;
  onDelete: (id: number) => void;
}

const SavedRuns: React.FC<SavedRunsProps> = ({
  runs, selectedRunId, isRecording, autoDownload, onAutoDownloadChange, onView, onDownload, onDelete,
}) => (
  <div className="bg-white p-6 rounded-xl shadow-lg space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold text-gray-800">Saved Runs</h2>
        <p className="text-sm text-gray-500">
          Every Start → Stop Recording is saved here as its own run, and stays saved in this browser
          until you delete it.
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm text-gray-700 select-none">
        <input
          type="checkbox"
          className="h-4 w-4"
          checked={autoDownload}
          onChange={e => onAutoDownloadChange(e.target.checked)}
        />
        Also download CSV files automatically when a run stops
      </label>
    </div>

    {runs.length === 0 ? (
      <p className="text-sm text-gray-500 italic">No runs yet. Start and stop a recording to save one.</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-gray-500 border-b">
              <th className="py-2 pr-4">Run</th>
              <th className="py-2 pr-4">Started</th>
              <th className="py-2 pr-4 text-right">Duration</th>
              <th className="py-2 pr-4 text-right">Peak horiz.</th>
              <th className="py-2 pr-4 text-right">Peak PSI</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {[...runs].reverse().map(run => {
              const s = runSummary(run);
              const selected = run.id === selectedRunId;
              return (
                <tr key={run.id} className={`border-b last:border-0 ${selected ? 'bg-blue-50' : ''}`}>
                  <td className="py-2 pr-4 font-semibold text-gray-900">
                    Run {run.id}
                    {selected && <span className="ml-2 text-xs font-medium text-blue-700">shown in graphs</span>}
                  </td>
                  <td className="py-2 pr-4 text-gray-700">{new Date(run.startedAt).toLocaleString()}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{s.duration.toFixed(1)} s</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{s.peakWeight.toFixed(2)} lbs</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{s.peakPsi.toFixed(1)} PSIG</td>
                  <td className="py-2 text-right whitespace-nowrap space-x-2">
                    <button
                      className="px-3 py-1 rounded-md bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => onView(run.id)}
                      disabled={isRecording || selected}
                    >
                      View
                    </button>
                    <button
                      className="px-3 py-1 rounded-md bg-purple-600 text-white hover:bg-purple-700"
                      onClick={() => onDownload(run.id)}
                    >
                      Download CSV
                    </button>
                    <button
                      className="px-3 py-1 rounded-md bg-red-50 text-red-700 hover:bg-red-100"
                      onClick={() => onDelete(run.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

export default SavedRuns;

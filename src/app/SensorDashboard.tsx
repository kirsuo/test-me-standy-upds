"use client"
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { SensorData } from '../types/sensor';
import SensorControls from './SensorControls';
import SensorStats from './SensorStats';
import SensorGraph from './SensorGraph';
import PsiGraph from './PsiGraph';
import SavedRuns from './SavedRuns';
import { loadRuns, saveRuns, downloadRun, type Run } from './runStorage';

// ── Classify lines for the monitor color coding ───────────────────────────
const lineColor = (line: string) => {
  if (/Current Weight:/i.test(line))       return 'text-blue-400';  // horizontal
  if (/AvgWeight:/i.test(line))            return 'text-blue-300';
  if (/Psi:|Current:/i.test(line))         return 'text-red-400';   // pressure
  if (line.startsWith('→ sent:'))          return 'text-cyan-300 font-bold'; // command you sent
  return 'text-gray-400';
};


// Lines that are not sensor readings: board replies (e.g. "Zero offset" after a tare) and commands you sent.
const isMessageLine = (line: string) => lineColor(line) === 'text-gray-400' || line.startsWith('→ sent:');
const MESSAGE_LOG_SIZE = 15;

const LiveSensorDashboard = () => {
  const [serialData, setSerialData]     = useState<SensorData[]>([]);
  const [isRecording, setIsRecording]   = useState(false);
  const [isConnected, setIsConnected]   = useState(false);
  const [error, setError]               = useState('');
  const [port, setPort]                 = useState<SerialPort | null>(null);
  const [elapsedTime, setElapsedTime]   = useState(0);

  // ── Raw serial log (for the debug monitor) ───────────────────────────────
  const [rawLog, setRawLog]         = useState<string[]>([]);
  const rawLogRef                   = useRef<string[]>([]);
  const RAW_LOG_SIZE                = 40;
  // Board messages and sent commands, kept separately so sensor data doesn't push them off screen
  const [messageLog, setMessageLog] = useState<string[]>([]);
  const messageLogRef               = useRef<string[]>([]);
  const logMessage = (line: string) => {
    const stamp = new Date().toLocaleTimeString();
    messageLogRef.current = [`${stamp}  ${line}`, ...messageLogRef.current].slice(0, MESSAGE_LOG_SIZE);
  };

  // ── Horizontal load cell ──────────────────────────────────────────────────
  const [currentWeight, setCurrentWeight] = useState(0);
  const [avgWeight,     setAvgWeight]     = useState(0);
  const currentWeightRef = useRef(0);
  const avgWeightRef     = useRef(0);

  // ── Pressure sensor ───────────────────────────────────────────────────────
  const [currentPsi, setCurrentPsi] = useState(0);
  const [avgPsi,     setAvgPsi]     = useState(0);
  const currentPsiRef  = useRef(0);
  const avgPsiRef      = useRef(0);
  const psiReadingsRef = useRef<number[]>([]);
  const PSI_WINDOW_SIZE = 10;

  // ── Recording ─────────────────────────────────────────────────────────────
  const startTimeRef     = useRef<number | null>(null);
  const recordedDataRef  = useRef<SensorData[]>([]);
  const timeIntervalRef  = useRef<NodeJS.Timeout | null>(null);
  const reconnectTimeout = useRef<NodeJS.Timeout | null>(null);

  // ── Saved runs (one per Start → Stop Recording) ───────────────────────────
  const [runs, setRuns]                   = useState<Run[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [autoDownload, setAutoDownload]   = useState(false);
  const recordingStartedAtRef             = useRef<string>('');

  useEffect(() => {
    setRuns(loadRuns());
    setAutoDownload(localStorage.getItem('hybrid-engine-auto-download') === 'true');
  }, []);

  const updateRuns = (next: Run[]) => {
    setRuns(next);
    if (!saveRuns(next)) {
      setError('Browser storage is full, so the newest run is only kept until you close this tab. ' +
        'Download it now, then delete old runs you have already downloaded.');
    }
  };

  const handleAutoDownloadChange = (on: boolean) => {
    setAutoDownload(on);
    localStorage.setItem('hybrid-engine-auto-download', String(on));
  };

  // Warn before closing or refreshing the tab in the middle of a recording.
  useEffect(() => {
    if (!isRecording) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isRecording]);

  // ── Tab ───────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'force' | 'pressure' | 'both'>('both');

  // ── PSI average ───────────────────────────────────────────────────────────
  const calculateAvgPsi = useCallback((newPsi: number) => {
    psiReadingsRef.current.push(newPsi);
    if (psiReadingsRef.current.length > PSI_WINDOW_SIZE)
      psiReadingsRef.current.shift();
    const avg = psiReadingsRef.current.reduce((a, v) => a + v, 0) / psiReadingsRef.current.length;
    setAvgPsi(avg);
    avgPsiRef.current = avg;
    return avg;
  }, []);

  // ── Parse incoming serial lines ───────────────────────────────────────────
  // useCallback + stable refs means this function never goes stale inside the
  // startReading loop, even across React re-renders.
  const processSerialLine = useCallback((line: string) => {

    // ── Append to raw monitor ─────────────────────────────────────────────
    rawLogRef.current = [line, ...rawLogRef.current].slice(0, RAW_LOG_SIZE);
    if (isMessageLine(line)) logMessage(line);

    // ── Horizontal load cell (LoadCellCode.ino — unchanged) ───────────────
    // Format:  "Current Weight: 1.23"
    if (line.includes('Current Weight:')) {
      const m = line.match(/Current Weight:\s*([\d.-]+)/i);
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) { setCurrentWeight(v); currentWeightRef.current = v; }
      }
    }
    // Format:  "\tAvgWeight: 1.22"
    if (line.includes('AvgWeight:')) {
      const m = line.match(/AvgWeight:\s*([\d.-]+)/i);
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) { setAvgWeight(v); avgWeightRef.current = v; }
      }
    }

    // ── Pressure sensor ───────────────────────────────────────────────────
    // Format A (direct): "Psi: 12.34"
    if (line.includes('Psi:')) {
      const m = line.match(/Psi:\s*([\d.-]+)/i);
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) { setCurrentPsi(v); currentPsiRef.current = v; calculateAvgPsi(v); }
      }
    }
    // Format B (derived from current): "Current: 4.12"
    // Note: only match lines that start with "Current:" not "Current Weight:"
    else if (/^\s*Current:\s*/i.test(line)) {
      const m = line.match(/Current:\s*([\d.-]+)/i);
      if (m) {
        const current = parseFloat(m[1]);
        if (!isNaN(current)) {
          const psi = Math.max(0, (62.50 * current) - 255);
          setCurrentPsi(psi); currentPsiRef.current = psi;
          calculateAvgPsi(psi);
        }
      }
    }
  }, [calculateAvgPsi]);

  // ── Keep a ref to processSerialLine that is always current ───────────────
  // startReading runs in an infinite async loop and captures its closure
  // at call time. Storing the parser in a ref and calling processSerialLineRef.current()
  // inside the loop guarantees we always invoke the latest version of the
  // parser even after React re-renders update it.
  const processSerialLineRef = useRef(processSerialLine);
  useEffect(() => {
    processSerialLineRef.current = processSerialLine;
  }, [processSerialLine]);

  // ── Sync raw log to state at 4 Hz (enough to read, not enough to thrash) ─
  useEffect(() => {
    const id = setInterval(() => {
      setRawLog([...rawLogRef.current]);
      setMessageLog(prev => prev[0] === messageLogRef.current[0] ? prev : [...messageLogRef.current]);
    }, 250);
    return () => clearInterval(id);
  }, []);

  // ── Recording interval ────────────────────────────────────────────────────
  useEffect(() => {
    if (timeIntervalRef.current) {
      clearInterval(timeIntervalRef.current);
      timeIntervalRef.current = null;
    }

    if (isConnected && isRecording && startTimeRef.current) {
      let tick = 0;
      timeIntervalRef.current = setInterval(() => {
        const t = (Date.now() - startTimeRef.current!) / 1000;
        tick++;

        const point: SensorData = {
          timestamp:     t.toFixed(3),
          currentTime:   t.toFixed(3),
          weight:        currentWeightRef.current,
          avgWeight:     avgWeightRef.current,
          psi:           currentPsiRef.current,
          avgPsi:        avgPsiRef.current,
        };

        recordedDataRef.current.push(point);

        if (tick % 5 === 0) {
          setElapsedTime(t);
          setSerialData([...recordedDataRef.current]);
        }
      }, 20);
    }

    return () => {
      if (timeIntervalRef.current) clearInterval(timeIntervalRef.current);
    };
  }, [isConnected, isRecording]);

  // ── Serial connection ─────────────────────────────────────────────────────
  const handlePortConnection = async () => {
    try {
      const selectedPort = await navigator.serial.requestPort();
      await selectedPort.open({ baudRate: 115200 });
      setPort(selectedPort);
      setIsConnected(true);
      setError('');
      startReading(selectedPort);
    } catch (err) {
      setError('Failed to connect: ' + (err as Error).message);
      setIsConnected(false);
    }
  };

  const startReading = async (selectedPort: SerialPort) => {
    if (!selectedPort.readable) { setError('Port not readable'); return; }
    const reader = selectedPort.readable.getReader();
    let buffer = '';
    let retries = 0;

    try {
      while (true) {
        try {
          const { value, done } = await reader.read();
          if (done) break;
          retries = 0;
          buffer += new TextDecoder().decode(value);
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed) {
              // Always call via ref so we never use a stale closure
              processSerialLineRef.current(trimmed);
            }
          }
        } catch (readErr: any) {
          if (readErr.name === 'BreakError') {
            await new Promise(r => setTimeout(r, 1000));
            continue;
          }
          if (readErr.name === 'FramingError' && retries < 3) {
            retries++;
            await new Promise(r => setTimeout(r, 500));
            continue;
          }
          throw readErr;
        }
      }
    } catch (err: any) {
      setError(`Read error: ${err.name}: ${err.message}`);
      setIsConnected(false);
      try { reader.releaseLock(); } catch (_) {}
      reconnectTimeout.current = setTimeout(() => {
        setPort(null);
        handlePortConnection();
      }, 3000);
      return;
    } finally {
      reader.releaseLock();
    }
  };

  const sendCommand = async (cmd: string) => {
    if (!port?.writable) {
      setError(`Could not send "${cmd.trim()}": the serial port is not open for writing. Try reconnecting.`);
      return;
    }
    const writer = port.writable.getWriter();
    try {
      await writer.write(new TextEncoder().encode(cmd));
      // Show what was sent in the Raw Serial Monitor, so you can see whether the board answers.
      rawLogRef.current = [`→ sent: ${cmd.trim()}`, ...rawLogRef.current].slice(0, RAW_LOG_SIZE);
      logMessage(`→ sent: ${cmd.trim()}`);
    }
    catch (err) { setError('Command failed: ' + (err as Error).message); }
    finally { writer.releaseLock(); }
  };
  const handleSendCustom = (text: string) => sendCommand(text.trim() + '\n');

  // ── Commands ──────────────────────────────────────────────────────────────
  const handleTare        = () => sendCommand('t\n');

  // ── Recording toggle ──────────────────────────────────────────────────────
  const handleToggleRecording = () => {
    if (!isRecording) {
      startTimeRef.current = Date.now();
      recordingStartedAtRef.current = new Date().toISOString();
      recordedDataRef.current = [];
      setSerialData([]);
      setSelectedRunId(null);
      setElapsedTime(0);
    } else {
      // Every stop saves the recording as a new run, so starting again never loses it.
      const data = [...recordedDataRef.current];
      startTimeRef.current = null;
      setElapsedTime(0);
      if (data.length > 0) {
        const run: Run = {
          id: runs.reduce((m, r) => Math.max(m, r.id), 0) + 1,
          startedAt: recordingStartedAtRef.current,
          data,
        };
        updateRuns([...runs, run]);
        setSelectedRunId(run.id);
        setSerialData(data);
        if (autoDownload) downloadRun(run);
      }
    }
    setIsRecording(r => !r);
  };

  const selectedRun = runs.find(r => r.id === selectedRunId) ?? null;

  const handleViewRun = (id: number) => {
    const run = runs.find(r => r.id === id);
    if (!run) return;
    setSelectedRunId(id);
    setSerialData(run.data);
  };

  const handleDownloadRun = (id: number) => {
    const run = runs.find(r => r.id === id);
    if (run) downloadRun(run);
  };

  const handleDeleteRun = (id: number) => {
    if (!window.confirm(`Delete Run ${id}? Download it first if you still need the data.`)) return;
    updateRuns(runs.filter(r => r.id !== id));
    if (id === selectedRunId) { setSelectedRunId(null); setSerialData([]); }
  };

  // ── Export (the run currently shown in the graphs) ───────────────────────
  const handleExport = () => {
    if (!selectedRun) { setError('No run selected to export'); return; }
    downloadRun(selectedRun);
  };

  // ── Cleanup ───────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
      if (port) {
        port.readable?.cancel().catch(() => {});
        port.writable?.abort().catch(() => {});
      }
    };
  }, [port]);

  const formatTime = (s: number) => {
    const m   = Math.floor(s / 60);
    const sec = (s % 60).toFixed(1);
    return `${m.toString().padStart(2, '0')}:${sec.padStart(4, '0')}`;
  };

  const tabStyle = (active: boolean) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
      active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
    }`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-lg">
          <h1 className="text-3xl font-bold text-gray-900">Sensor Dashboard</h1>
          <div className="text-xl font-semibold text-gray-600">{formatTime(elapsedTime)}</div>
        </div>

        {/* Stats */}
        <SensorStats
          data={serialData}
          currentWeight={currentWeight}
          avgWeight={avgWeight}
          currentPsi={currentPsi}
          avgPsi={avgPsi}
          isRecording={isRecording}
        />

        {/* Controls */}
        <SensorControls
          isConnected={isConnected}
          isRecording={isRecording}
          onConnect={handlePortConnection}
          onTare={handleTare}
          onToggleRecording={handleToggleRecording}
          onExport={handleExport}
          onSendCommand={handleSendCustom}
          hasData={!isRecording && selectedRun !== null}
        />

        {/* Board messages: replies to tare and the commands you sent */}
        <div className="bg-gray-900 rounded-xl shadow-lg p-4">
          <p className="text-gray-300 font-mono text-sm mb-2">
            💬 Board messages &amp; commands sent
            <span className="ml-3 text-xs text-gray-500">
              anything the board prints that isn&apos;t a sensor reading shows up here
            </span>
          </p>
          <div className="h-32 overflow-y-auto font-mono text-xs space-y-0.5">
            {messageLog.length === 0 ? (
              <p className="text-gray-600 italic">Nothing yet. Press Tare Load Cell and watch for the board&apos;s &quot;Zero offset&quot; reply.</p>
            ) : (
              messageLog.map((line, i) => (
                <div key={i} className={line.includes('→ sent:') ? 'text-cyan-300 font-bold' : 'text-gray-200'}>{line}</div>
              ))
            )}
          </div>
        </div>

        <SavedRuns
          runs={runs}
          selectedRunId={selectedRunId}
          isRecording={isRecording}
          autoDownload={autoDownload}
          onAutoDownloadChange={handleAutoDownloadChange}
          onView={handleViewRun}
          onDownload={handleDownloadRun}
          onDelete={handleDeleteRun}
        />

        {/* ── Raw Serial Monitor ─────────────────────────────────────────── */}
        {/* This panel lets you verify what data is actually arriving from    */}
        {/* the XBee receiver. Color key:                                     */}
        {/*   blue = load cell · red = pressure · cyan = command sent           */}
        <details className="bg-gray-900 rounded-xl shadow-lg">
          <summary className="text-gray-300 font-mono text-sm p-4 cursor-pointer select-none">
            📡 Raw Serial Monitor — {rawLog.length} lines
            <span className="ml-4 text-xs text-gray-500">
              blue=load cell · red=pressure · cyan=command sent
            </span>
          </summary>
          <div className="px-4 pb-4 h-48 overflow-y-auto font-mono text-xs space-y-0.5">
            {rawLog.length === 0 ? (
              <p className="text-gray-600 italic">No data yet — connect to a sensor.</p>
            ) : (
              rawLog.map((line, i) => (
                <div key={i} className={lineColor(line)}>{line}</div>
              ))
            )}
          </div>
        </details>

        {/* Graphs */}
        <div className="bg-white p-4 rounded-xl shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-800">
              Data Visualization
              <span className="ml-3 text-base font-medium text-gray-500">
                {isRecording ? '· recording new run' : selectedRun ? `· Run ${selectedRun.id}` : ''}
              </span>
            </h2>
            <div className="flex space-x-2">
              <button className={tabStyle(activeTab === 'force')}       onClick={() => setActiveTab('force')}>Force Only</button>
              <button className={tabStyle(activeTab === 'pressure')}    onClick={() => setActiveTab('pressure')}>Pressure Only</button>
              <button className={tabStyle(activeTab === 'both')}        onClick={() => setActiveTab('both')}>Both</button>
            </div>
          </div>

          <div className="space-y-4">
            {(activeTab === 'force' || activeTab === 'both') && (
              <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                <SensorGraph
                  data={serialData} isRecording={isRecording}
                  weightKey="weight" avgWeightKey="avgWeight"
                  title="Load Cell"
                  yLabel="Weight (lbs)" lineColor="#2563eb" avgLineColor="#16a34a"
                />
              </div>
            )}

            {(activeTab === 'pressure' || activeTab === 'both') && (
              <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                <PsiGraph data={serialData} isRecording={isRecording} />
              </div>
            )}

          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded-lg">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Export notice */}
        {!isRecording && selectedRun && (
          <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded-lg">
            <p className="text-sm text-blue-700">
              <span className="font-medium">Export Info:</span> Export Data downloads Run {selectedRun.id} as two CSV files (force and pressure), each named starting with run{selectedRun.id}_.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveSensorDashboard;
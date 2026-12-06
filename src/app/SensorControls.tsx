"use client"
import React, { useState } from 'react';
import type { SensorControlsProps } from '../types/sensor';

const SensorControls: React.FC<SensorControlsProps> = ({
  isConnected,
  isRecording,
  onConnect,
  onTare,
  onTareZ0,
  onTareZ1,
  onCalibrate,
  onCalibrateZ0,
  onCalibrateZ1,
  onToggleRecording,
  onExport,
  onSendCommand,
  hasData,
}) => {
  const disabled = !isConnected || isRecording;
  const [customCommand, setCustomCommand] = useState('');

  const submitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCommand.trim()) return;
    onSendCommand(customCommand);
    setCustomCommand('');
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg space-y-4">
      <h2 className="text-xl font-semibold text-gray-800">Sensor Controls</h2>

      {/* Top row — connection, recording, export */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          className={`px-4 py-3 rounded-lg font-medium transition-colors ${
            isConnected
              ? 'bg-green-100 text-green-800 hover:bg-green-200'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
          onClick={onConnect}
          disabled={isConnected && isRecording}
        >
          {isConnected ? 'Connected ✓' : 'Connect Sensor'}
        </button>

        <button
          className={`px-4 py-3 rounded-lg font-medium transition-colors ${
            isRecording
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
          onClick={onToggleRecording}
          disabled={!isConnected}
        >
          {isRecording ? 'Stop Recording' : 'Start Recording'}
        </button>

        <button
          className="px-4 py-3 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={onExport}
          disabled={!hasData}
        >
          Export Data
        </button>
      </div>

      {/* Tare row */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Tare</p>
        <div className="grid grid-cols-3 gap-3">
          <button
            className="px-4 py-2 bg-gray-100 text-gray-800 rounded-lg font-medium hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            onClick={onTare}
            disabled={disabled}
          >
            Horiz. Cell
          </button>
          <button
            className="px-4 py-2 bg-gray-100 text-gray-800 rounded-lg font-medium hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            onClick={onTareZ0}
            disabled={disabled}
          >
            Z-Cell 0
          </button>
          <button
            className="px-4 py-2 bg-gray-100 text-gray-800 rounded-lg font-medium hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            onClick={onTareZ1}
            disabled={disabled}
          >
            Z-Cell 1
          </button>
        </div>
      </div>

      {/* Calibrate row */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Calibrate</p>
        <div className="grid grid-cols-3 gap-3">
          <button
            className="px-4 py-2 bg-amber-50 text-amber-800 rounded-lg font-medium hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            onClick={onCalibrate}
            disabled={disabled}
          >
            Horiz. Cell
          </button>
          <button
            className="px-4 py-2 bg-amber-50 text-amber-800 rounded-lg font-medium hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            onClick={onCalibrateZ0}
            disabled={disabled}
          >
            Z-Cell 0
          </button>
          <button
            className="px-4 py-2 bg-amber-50 text-amber-800 rounded-lg font-medium hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            onClick={onCalibrateZ1}
            disabled={disabled}
          >
            Z-Cell 1
          </button>
        </div>
      </div>

      {/* Send any text to the board, e.g. the known weight the calibration asks for */}
      <form onSubmit={submitCustom}>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Send to board</p>
        <div className="flex gap-3">
          <input
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono disabled:bg-gray-50"
            placeholder="Type a command or value (e.g. the known calibration weight) and press Enter"
            value={customCommand}
            onChange={e => setCustomCommand(e.target.value)}
            disabled={!isConnected}
          />
          <button
            type="submit"
            className="px-4 py-2 bg-gray-800 text-white rounded-lg font-medium hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            disabled={!isConnected || !customCommand.trim()}
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
};

export default SensorControls;
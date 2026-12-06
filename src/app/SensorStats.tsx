"use client"
import React, { useEffect, useState } from 'react';
import type { SensorStatsProps, StatCardProps } from '../types/sensor';

const StatCard: React.FC<StatCardProps> = ({ title, value, unit = '' }) => (
  <div className="bg-white rounded-xl p-4 shadow-lg hover:shadow-xl transition-shadow">
    <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider">{title}</h3>
    <p className="mt-2 text-2xl font-bold text-gray-900">
      {typeof value === 'number' ? value.toFixed(2) : '0.00'}
      {unit && <span className="text-base font-semibold text-gray-500 ml-1">{unit}</span>}
    </p>
  </div>
);

const SensorStats: React.FC<SensorStatsProps> = ({
  data = [],
  currentWeight,
  avgWeight,
  currentPsi,
  isRecording,
}) => {
  const [stats, setStats] = useState({ maxWeight: 0, maxPsi: 0, duration: 0 });

  // Reset peaks when a recording starts
  useEffect(() => {
    if (isRecording) setStats({ maxWeight: currentWeight, maxPsi: currentPsi, duration: 0 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording]);

  // Track peaks during recording
  useEffect(() => {
    if (!isRecording) return;
    setStats(prev => ({
      ...prev,
      maxWeight: Math.max(prev.maxWeight, currentWeight || 0),
      maxPsi:    Math.max(prev.maxPsi,    currentPsi    || 0),
    }));
  }, [currentWeight, currentPsi, isRecording]);

  // Recording duration from the latest data point
  const dataLength = data?.length ?? 0;
  useEffect(() => {
    if (!isRecording || dataLength === 0) return;
    setStats(prev => ({ ...prev, duration: parseFloat(data[dataLength - 1].timestamp) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataLength, isRecording]);

  const safe = (v: number) => (typeof v === 'number' && !isNaN(v) ? v : 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard title="Load Cell"         value={safe(currentWeight)} unit="lbs" />
        <StatCard title="Load Cell Average" value={safe(avgWeight)}     unit="lbs" />
        <StatCard title="Peak Load"         value={stats.maxWeight}     unit="lbs" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard title="Current PSI"       value={safe(currentPsi)}    unit="PSIG" />
        <StatCard title="Peak PSI"          value={stats.maxPsi}        unit="PSIG" />
        <StatCard title="Duration"          value={stats.duration}      unit="s" />
      </div>
    </div>
  );
};

export default SensorStats;

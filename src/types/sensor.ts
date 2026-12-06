// src/types/sensor.ts
export interface SensorData {
  timestamp: string;
  // Main (horizontal) load cell — LoadCellCalibrationCode.ino
  weight: number;
  avgWeight: number;
  // Pressure sensor
  psi: number;
  avgPsi: number;
  currentTime?: string;
}

export interface SensorStatsProps {
  data: SensorData[];
  currentWeight: number;
  avgWeight: number;
  currentPsi: number;
  avgPsi: number;
  isRecording: boolean;
}

export interface StatCardProps {
  title: string;
  value: number;
  unit?: string;
}

export interface SensorGraphProps {
  data: SensorData[];
  isRecording: boolean;
  windowSize?: number;
  weightKey?: keyof SensorData;
  avgWeightKey?: keyof SensorData;
  title?: string;
  yLabel?: string;
  lineColor?: string;
  avgLineColor?: string;
}

export interface SensorControlsProps {
  isConnected: boolean;
  isRecording: boolean;
  onConnect: () => Promise<void>;
  onTare: () => Promise<void>;
  onToggleRecording: () => void;
  onExport: () => void;
  onSendCommand: (text: string) => Promise<void>;
  hasData: boolean;
}

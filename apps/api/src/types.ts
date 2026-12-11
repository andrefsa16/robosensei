export type StationStatus = "AVAILABLE" | "IN_TRAINING" | "ATTENTION" | "MAINTENANCE" | "PAUSED";
export type SessionStatus = "RUNNING" | "PAUSED" | "COMPLETED" | "EMERGENCY_STOP";

export interface GuidanceNote {
  id: string;
  note: string;
  createdAt: string;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  level: string;
  modality: string;
  enrollmentActive: boolean;
  weeklyFrequency: number;
  avgPrecision: number;
  history: number[];
  isCertifiedHolder: boolean;
  guidanceNotes: GuidanceNote[];
}

export interface ClassSlot {
  id: string;
  time: string;
  title: string;
  instructor: string;
  stationId?: string;
  enrolled: number;
  capacity: number;
  notes?: string;
}

export interface Station {
  id: string;
  name: string;
  status: StationStatus;
  cycles: number;
  maxCycles: number;
  studentName?: string;
  comboName?: string;
  precision?: number;
}

export interface TrainingSession {
  id: string;
  studentId: string;
  studentName: string;
  stationId: string;
  combo: string;
  speedPct: number;
  rounds: number;
  roundMinutes: number;
  avgForceN: number;
  avgResponseMs: number;
  totalStrikes: number;
  precisionPct: number;
  status: SessionStatus;
  startedAt: string;
}

export interface Alert {
  id: string;
  type: "HARDWARE" | "RETENTION" | "FORCE_LIMIT" | "SENSOR";
  title: string;
  message: string;
  resolved: boolean;
  actionLabel: string;
  stationId?: string;
  studentId?: string;
}

export interface DatabaseState {
  students: Student[];
  slots: ClassSlot[];
  stations: Station[];
  activeSession: TrainingSession | null;
  completedSessions: TrainingSession[];
  alerts: Alert[];
}

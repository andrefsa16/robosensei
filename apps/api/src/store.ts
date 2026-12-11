import fs from "node:fs";
import path from "node:path";
import type { DatabaseState } from "./types.js";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const initialData: DatabaseState = {
  students: [
    {
      id: "stu-andre",
      name: "André Fernandes",
      email: "andre.fernandes@ct-luta.com.br",
      level: "Intermediário",
      modality: "Muay Thai / Boxe",
      enrollmentActive: true,
      weeklyFrequency: 4,
      avgPrecision: 91,
      history: [74, 78, 81, 84, 86, 91],
      isCertifiedHolder: true,
      guidanceNotes: [
        {
          id: "gn-1",
          note: "Excelente evolução nos cruzados de esquerda. Liberado para Combo 05.",
          createdAt: "2026-12-10T19:40:00.000Z",
        },
      ],
    },
    {
      id: "stu-mariana",
      name: "Mariana Souza",
      email: "mariana.souza@ct-luta.com.br",
      level: "Iniciante",
      modality: "Boxe",
      enrollmentActive: true,
      weeklyFrequency: 1,
      avgPrecision: 64,
      history: [70, 68, 66, 65, 64, 64],
      isCertifiedHolder: false,
      guidanceNotes: [],
    },
    {
      id: "stu-lucas",
      name: "Lucas Mendes",
      email: "lucas.mendes@ct-luta.com.br",
      level: "Iniciante",
      modality: "Boxe Básico",
      enrollmentActive: true,
      weeklyFrequency: 3,
      avgPrecision: 76,
      history: [68, 70, 72, 74, 75, 76],
      isCertifiedHolder: true,
      guidanceNotes: [],
    },
  ],
  slots: [
    {
      id: "slot-1800",
      time: "18:00",
      title: "Boxe",
      instructor: "Prof. Lucas Dalton",
      stationId: "EST-01",
      enrolled: 12,
      capacity: 12,
      notes: "Estação #01",
    },
    {
      id: "slot-1930",
      time: "19:30",
      title: "Muay Thai Técnico",
      instructor: "Prof. Gustavo Demonier",
      stationId: "EST-02",
      enrolled: 9,
      capacity: 12,
      notes: "Estação #02 disponível",
    },
    {
      id: "slot-2030",
      time: "20:30",
      title: "Manopla Mista",
      instructor: "Prof. Gustavo Demonier",
      stationId: "EST-03",
      enrolled: 10,
      capacity: 12,
      notes: "Estação #03 • Prática em dupla",
    },
  ],
  stations: [
    {
      id: "EST-01",
      name: "Estação #01",
      status: "IN_TRAINING",
      cycles: 2180,
      maxCycles: 5000,
      studentName: "Lucas M.",
      comboName: "Boxe Básico",
      precision: 76,
    },
    {
      id: "EST-02",
      name: "Estação #02",
      status: "AVAILABLE",
      cycles: 3412,
      maxCycles: 5000,
    },
    {
      id: "EST-03",
      name: "Estação #03",
      status: "ATTENTION",
      cycles: 1940,
      maxCycles: 5000,
      studentName: "Mariana S.",
      comboName: "Força acima do limite",
      precision: 64,
    },
    {
      id: "EST-04",
      name: "Estação #04",
      status: "MAINTENANCE",
      cycles: 5012,
      maxCycles: 5000,
      comboName: "Contingência: dupla manual",
    },
  ],
  activeSession: {
    id: "S-418",
    studentId: "stu-andre",
    studentName: "André Fernandes",
    stationId: "EST-02",
    combo: "Combo 04 — Jab, Direto, Cruzado + Esquiva",
    speedPct: 75,
    rounds: 3,
    roundMinutes: 3,
    avgForceN: 446,
    avgResponseMs: 264,
    totalStrikes: 138,
    precisionPct: 89,
    status: "RUNNING",
    startedAt: new Date().toISOString(),
  },
  completedSessions: [],
  alerts: [
    {
      id: "alt-force-03",
      type: "FORCE_LIMIT",
      title: "Força acima do limite — Estação #03",
      message: "Pico de impacto acima do limite seguro registrado no round atual.",
      resolved: false,
      actionLabel: "Verificar Estação",
      stationId: "EST-03",
    },
    {
      id: "alt-hw-04",
      type: "HARDWARE",
      title: "Manutenção necessária — Estação #04",
      message:
        "Manopla direita atingiu 5.000 ciclos. Bloqueio preventivo recomendado antes da próxima aula.",
      resolved: false,
      actionLabel: "Confirmar Bloqueio",
      stationId: "EST-04",
    },
    {
      id: "alt-sensor-02",
      type: "SENSOR",
      title: "Sensor reconectado — Estação #02",
      message: "Sensor de impacto ficou offline brevemente e reconectou há 2 min.",
      resolved: false,
      actionLabel: "Ciente",
      stationId: "EST-02",
    },
    {
      id: "alt-ret-mariana",
      type: "RETENTION",
      title: "Risco de Evasão — Mariana Souza",
      message: "Queda de frequência nos últimos 12 dias e precisão abaixo de 65%.",
      resolved: false,
      actionLabel: "Registrar Orientação",
      studentId: "stu-mariana",
    },
  ],
};

function loadDb(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), "utf-8");
    return structuredClone(initialData);
  }
  const raw = fs.readFileSync(DB_FILE, "utf-8");
  const parsed = JSON.parse(raw) as DatabaseState;
  // Garante campos novos em db.json existente
  parsed.students = parsed.students.map((s) => ({
    ...s,
    isCertifiedHolder: s.isCertifiedHolder ?? false,
    guidanceNotes: s.guidanceNotes ?? [],
  }));
  return parsed;
}

export const db: DatabaseState = loadDb();

export function saveDb(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
}

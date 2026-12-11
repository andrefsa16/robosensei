import http from "node:http";
import express from "express";
import cors from "cors";
import { WebSocketServer, WebSocket } from "ws";
import { db, saveDb } from "./store.js";
import type { StationStatus, TrainingSession } from "./types.js";

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

function broadcast(event: string, payload: unknown): void {
  const message = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

wss.on("connection", (ws) => {
  ws.send(
    JSON.stringify({
      event: "SYNC_STATE",
      payload: {
        activeSession: db.activeSession,
        stations: db.stations,
        alerts: db.alerts,
        slots: db.slots,
        students: db.students,
      },
    })
  );
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "robosensei-api" });
});

app.get("/api/state", (_req, res) => {
  res.json(db);
});

// Login / validacao de matricula
app.post("/api/auth/login", (req, res) => {
  const { email } = req.body as { email?: string };
  const student =
    db.students.find((s) => s.email.toLowerCase() === String(email ?? "").toLowerCase()) ??
    db.students[0];

  if (!student.enrollmentActive) {
    res.status(403).json({ error: "Matrícula inativa. Procure a recepção do CT." });
    return;
  }
  res.json({ student });
});

// Criar conta de aluno (valida cadastro e cria perfil ativo)
app.post("/api/auth/register", (req, res) => {
  const { name, email } = req.body as { name?: string; email?: string };
  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }
  const existing = db.students.find((s) => s.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    res.json({ student: existing });
    return;
  }
  const displayName =
    name && name.trim().length > 0
      ? name.trim()
      : email.split("@")[0].replace(/[._]/g, " ");
  const newStudent = {
    id: `stu-${Date.now()}`,
    name: displayName,
    email: email.trim().toLowerCase(),
    level: "Iniciante",
    modality: "Muay Thai / Boxe",
    enrollmentActive: true,
    weeklyFrequency: 1,
    avgPrecision: 75,
    history: [70, 72, 74, 75],
    isCertifiedHolder: false,
    guidanceNotes: [],
  };
  db.students.push(newStudent);
  saveDb();
  broadcast("STUDENTS_UPDATED", { students: db.students, alerts: db.alerts });
  res.status(201).json({ student: newStudent });
});

// Indicadores operacionais para o Gestor do CT (BDD/IBD Nivel 0)
app.get("/api/manager/indicators", (_req, res) => {
  const totalEnrolled = db.slots.reduce((acc, s) => acc + s.enrolled, 0);
  const totalCapacity = db.slots.reduce((acc, s) => acc + s.capacity, 0);
  const operationalStations = db.stations.filter((s) => s.status !== "MAINTENANCE").length;
  const openAlerts = db.alerts.filter((a) => !a.resolved).length;
  const certifiedHolders = db.students.filter((s) => s.isCertifiedHolder).length;

  res.json({
    occupancyPct: totalCapacity > 0 ? Math.round((totalEnrolled / totalCapacity) * 100) : 0,
    totalEnrolled,
    totalCapacity,
    operationalStations,
    totalStations: db.stations.length,
    openAlerts,
    certifiedHolders,
    statusOperacionalCT: openAlerts > 2 ? "ATENCAO" : "OPERACIONAL",
  });
});

// Agendamento de turma com trava de lotacao e alocacao real de estacao
app.post("/api/bookings", (req, res) => {
  const { slotId } = req.body as { slotId: string };
  const slot = db.slots.find((s) => s.id === slotId);
  if (!slot) {
    res.status(404).json({ error: "Turma não encontrada." });
    return;
  }
  if (slot.enrolled >= slot.capacity) {
    res.status(409).json({ error: `Turma lotada (limite máximo de ${slot.capacity} alunos atingido).` });
    return;
  }

  // Aloca a estacao vinculada a turma (ou primeira estacao operacional disponivel)
  const fallbackMap: Record<string, string> = {
    "slot-1800": "EST-01",
    "slot-1930": "EST-02",
    "slot-2030": "EST-03",
  };
  const preferredId = slot.stationId ?? fallbackMap[slot.id];
  const allocatedStation =
    db.stations.find((st) => st.id === preferredId && st.status !== "MAINTENANCE") ??
    db.stations.find((st) => st.status === "AVAILABLE") ??
    db.stations.find((st) => st.status !== "MAINTENANCE") ??
    db.stations[0];

  slot.enrolled += 1;
  saveDb();
  broadcast("SLOT_UPDATED", { slot, slots: db.slots });
  res.json({ ok: true, slot, station: allocatedStation });
});

// Ajustar turma (capacidade / vagas) no painel do professor
app.patch("/api/slots/:id", (req, res) => {
  const slot = db.slots.find((s) => s.id === req.params.id);
  if (!slot) {
    res.status(404).json({ error: "Turma não encontrada." });
    return;
  }
  const { enrolled, capacity } = req.body as { enrolled?: number; capacity?: number };
  if (typeof capacity === "number" && capacity >= 4 && capacity <= 20) {
    slot.capacity = capacity;
    if (slot.enrolled > slot.capacity) slot.enrolled = slot.capacity;
  }
  if (typeof enrolled === "number" && enrolled >= 0 && enrolled <= slot.capacity) {
    slot.enrolled = enrolled;
  }
  saveDb();
  broadcast("SLOT_UPDATED", { slot, slots: db.slots });
  res.json({ slot, slots: db.slots });
});

// Atualizar status de estacao (liberar manutencao / bloquear)
app.post("/api/stations/:id/status", (req, res) => {
  const station = db.stations.find((s) => s.id === req.params.id);
  if (!station) {
    res.status(404).json({ error: "Estação não encontrada." });
    return;
  }
  const { status, resetCycles } = req.body as { status: StationStatus; resetCycles?: boolean };
  station.status = status;
  if (resetCycles) {
    station.cycles = 0;
  }
  if (status === "AVAILABLE") {
    station.studentName = undefined;
    station.comboName = undefined;
    station.precision = undefined;
    const hwAlert = db.alerts.find((a) => a.stationId === station.id && !a.resolved);
    if (hwAlert) hwAlert.resolved = true;
  } else if (status === "MAINTENANCE") {
    station.studentName = undefined;
    station.comboName = "Contingência: dupla manual";
  }
  saveDb();
  broadcast("STATIONS_UPDATED", { stations: db.stations, alerts: db.alerts });
  res.json({ station, stations: db.stations, alerts: db.alerts });
});

// Salvar orientacao pedagogica do aluno
app.post("/api/students/:id/guidance", (req, res) => {
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) {
    res.status(404).json({ error: "Aluno não encontrado." });
    return;
  }
  const { note } = req.body as { note?: string };
  if (!note || !note.trim()) {
    res.status(400).json({ error: "Informe uma orientação." });
    return;
  }
  student.guidanceNotes.unshift({
    id: `gn-${Date.now()}`,
    note: note.trim(),
    createdAt: new Date().toISOString(),
  });
  const retAlert = db.alerts.find((a) => a.studentId === student.id && !a.resolved);
  if (retAlert) retAlert.resolved = true;

  saveDb();
  broadcast("STUDENTS_UPDATED", { students: db.students, alerts: db.alerts });
  res.json({ student, students: db.students, alerts: db.alerts });
});

// Certificar ou remover certificacao de segurador manual
app.post("/api/students/:id/holder", (req, res) => {
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) {
    res.status(404).json({ error: "Aluno não encontrado." });
    return;
  }
  const { isCertifiedHolder } = req.body as { isCertifiedHolder: boolean };
  student.isCertifiedHolder = Boolean(isCertifiedHolder);
  saveDb();
  broadcast("STUDENTS_UPDATED", { students: db.students, alerts: db.alerts });
  res.json({ student, students: db.students });
});

// Iniciar sessao na estacao
app.post("/api/sessions/start", (req, res) => {
  const { studentId, stationId, combo, speedPct, rounds, roundMinutes } = req.body as {
    studentId?: string;
    stationId?: string;
    combo?: string;
    speedPct?: number;
    rounds?: number;
    roundMinutes?: number;
  };

  const student = db.students.find((s) => s.id === studentId) ?? db.students[0];
  const targetStationId = stationId ?? "EST-02";
  const station = db.stations.find((st) => st.id === targetStationId);

  if (!station || station.status === "MAINTENANCE") {
    res.status(409).json({ error: "Estação indisponível ou em manutenção." });
    return;
  }

  const chosenCombo = combo ?? "Combo 04 — Jab, Direto, Cruzado + Esquiva";
  const session: TrainingSession = {
    id: `S-${Math.floor(420 + Math.random() * 500)}`,
    studentId: student.id,
    studentName: student.name,
    stationId: station.id,
    combo: chosenCombo,
    speedPct: speedPct ?? 75,
    rounds: rounds ?? 3,
    roundMinutes: roundMinutes ?? 3,
    avgForceN: 420,
    avgResponseMs: 270,
    totalStrikes: 0,
    precisionPct: 88,
    status: "RUNNING",
    startedAt: new Date().toISOString(),
  };

  station.status = "IN_TRAINING";
  station.studentName =
    student.name.split(" ")[0] + " " + (student.name.split(" ")[1]?.[0] ?? "") + ".";
  station.comboName = chosenCombo.split("—")[0].trim();
  station.precision = session.precisionPct;

  db.activeSession = session;
  saveDb();
  broadcast("SESSION_STARTED", { session, stations: db.stations });
  res.json({ session });
});

// Registrar golpe (simulador IoT / totem)
app.post("/api/sessions/strike", (req, res) => {
  if (!db.activeSession || db.activeSession.status !== "RUNNING") {
    res.status(400).json({ error: "Nenhuma sessão em execução." });
    return;
  }

  const { target, forceN, responseMs, centerHit } = req.body as {
    target: "ESQ" | "DIR";
    forceN?: number;
    responseMs?: number;
    centerHit?: boolean;
  };

  const session = db.activeSession;
  const f = forceN ?? Math.floor(390 + Math.random() * 110);
  const r = responseMs ?? Math.floor(220 + Math.random() * 75);
  const hit = centerHit ?? Math.random() > 0.12;

  const n = session.totalStrikes;
  session.avgForceN = Math.round((session.avgForceN * n + f) / (n + 1));
  session.avgResponseMs = Math.round((session.avgResponseMs * n + r) / (n + 1));
  session.totalStrikes += 1;
  session.precisionPct = Math.min(
    99,
    Math.max(55, Math.round((session.precisionPct * n + (hit ? 100 : 60)) / (n + 1)))
  );

  const station = db.stations.find((st) => st.id === session.stationId);
  if (station) {
    station.cycles += 1;
    station.precision = session.precisionPct;
    if (f >= 490) {
      station.status = "ATTENTION";
      const existingForce = db.alerts.find(
        (a) => a.type === "FORCE_LIMIT" && a.stationId === station.id && !a.resolved
      );
      if (!existingForce) {
        db.alerts.unshift({
          id: `alt-force-${Date.now()}`,
          type: "FORCE_LIMIT",
          title: `Força acima do limite — ${station.name}`,
          message: `Pico de ${f} N registrado por ${session.studentName}.`,
          resolved: false,
          actionLabel: "Verificar Estação",
          stationId: station.id,
        });
      }
    }
  }

  saveDb();
  broadcast("STRIKE_RECORDED", {
    target,
    forceN: f,
    responseMs: r,
    centerHit: hit,
    session,
    stations: db.stations,
    alerts: db.alerts,
  });

  res.json({ session, strike: { target, forceN: f, responseMs: r, centerHit: hit } });
});

// Pausar / Retomar / Encerrar / Emergencia
app.post("/api/sessions/control", (req, res) => {
  const { action } = req.body as { action: "PAUSE" | "RESUME" | "FINISH" | "EMERGENCY_STOP" };
  if (!db.activeSession) {
    res.status(400).json({ error: "Nenhuma sessão ativa." });
    return;
  }

  const session = db.activeSession;
  const station = db.stations.find((st) => st.id === session.stationId);

  if (action === "PAUSE") {
    session.status = "PAUSED";
    if (station) station.status = "PAUSED";
  } else if (action === "RESUME") {
    session.status = "RUNNING";
    if (station) station.status = "IN_TRAINING";
  } else if (action === "FINISH" || action === "EMERGENCY_STOP") {
    session.status = action === "FINISH" ? "COMPLETED" : "EMERGENCY_STOP";
    db.completedSessions.unshift({ ...session });
    const student = db.students.find((s) => s.id === session.studentId);
    if (student && action === "FINISH") {
      student.avgPrecision = session.precisionPct;
      student.history = [...student.history.slice(-5), session.precisionPct];
    }
    if (station) {
      station.status = action === "EMERGENCY_STOP" ? "MAINTENANCE" : "AVAILABLE";
      station.studentName = undefined;
      station.comboName =
        action === "EMERGENCY_STOP" ? "Parada de emergência acionada" : undefined;
    }
  }

  saveDb();
  broadcast("SESSION_CONTROLLED", {
    action,
    session,
    stations: db.stations,
    students: db.students,
  });
  res.json({ session, stations: db.stations, students: db.students });
});

// Resolver alerta no painel do professor
app.post("/api/alerts/:id/resolve", (req, res) => {
  const alert = db.alerts.find((a) => a.id === req.params.id);
  if (!alert) {
    res.status(404).json({ error: "Alerta não encontrado." });
    return;
  }
  alert.resolved = true;
  saveDb();
  broadcast("ALERT_RESOLVED", { alert, alerts: db.alerts });
  res.json({ alert, alerts: db.alerts });
});

server.listen(PORT, () => {
  console.log(`RoboSensei API rodando em http://localhost:${PORT}`);
});

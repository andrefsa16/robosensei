"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play, RotateCcw, Square } from "lucide-react";
import { apiFetch, WS_URL } from "@/lib/api";

interface TrainingSession {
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
  status: "RUNNING" | "PAUSED" | "COMPLETED" | "EMERGENCY_STOP";
}

export default function TotemPage() {
  const [session, setSession] = useState<TrainingSession | null>(null);
  const [activeTarget, setActiveTarget] = useState<"ESQ" | "DIR">("ESQ");
  const [secondsLeft, setSecondsLeft] = useState(102);
  const [autoSim, setAutoSim] = useState(false);
  const [lastHit, setLastHit] = useState<{ esq: number; dir: number }>({ esq: 468, dir: 412 });

  useEffect(() => {
    apiFetch<{ activeSession: TrainingSession | null }>("/api/state")
      .then((d) => setSession(d.activeSession))
      .catch(() => {});

    const ws = new WebSocket(WS_URL);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.event === "SYNC_STATE" && msg.payload.activeSession) {
        setSession(msg.payload.activeSession);
      } else if (msg.event === "SESSION_STARTED") {
        setSession(msg.payload.session);
        setSecondsLeft((msg.payload.session.roundMinutes ?? 3) * 60);
      } else if (msg.event === "STRIKE_RECORDED") {
        setSession(msg.payload.session);
        if (msg.payload.target === "ESQ") {
          setLastHit((p) => ({ ...p, esq: msg.payload.forceN }));
        } else {
          setLastHit((p) => ({ ...p, dir: msg.payload.forceN }));
        }
        setActiveTarget(msg.payload.target === "ESQ" ? "DIR" : "ESQ");
      } else if (msg.event === "SESSION_CONTROLLED") {
        setSession(msg.payload.session);
        if (msg.payload.session.status !== "RUNNING") {
          setAutoSim(false);
        }
      }
    };
    return () => ws.close();
  }, []);

  useEffect(() => {
    if (!session || session.status !== "RUNNING") return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [session?.status]);

  useEffect(() => {
    if (!autoSim || !session || session.status !== "RUNNING") return;
    const t = setInterval(() => {
      sendStrike(activeTarget);
    }, 1200);
    return () => clearInterval(t);
  }, [autoSim, session?.status, activeTarget]);

  async function sendStrike(target: "ESQ" | "DIR") {
    try {
      await apiFetch("/api/sessions/strike", {
        method: "POST",
        body: JSON.stringify({ target }),
      });
    } catch {
      // ignore
    }
  }

  async function sendControl(action: "PAUSE" | "RESUME" | "FINISH" | "EMERGENCY_STOP") {
    try {
      const res = await apiFetch<{ session: TrainingSession }>("/api/sessions/control", {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      setSession(res.session);
      if (action !== "RESUME") setAutoSim(false);
    } catch {
      // ignore
    }
  }

  async function handleRestartSession() {
    try {
      // Libera a estacao caso tenha parado por emergencia
      if (session?.stationId) {
        await apiFetch(`/api/stations/${session.stationId}/status`, {
          method: "POST",
          body: JSON.stringify({ status: "AVAILABLE" }),
        });
      }
      const res = await apiFetch<{ session: TrainingSession }>("/api/sessions/start", {
        method: "POST",
        body: JSON.stringify({
          studentId: session?.studentId ?? "stu-andre",
          stationId: session?.stationId ?? "EST-02",
          combo: session?.combo ?? "Combo 04 — Jab, Direto, Cruzado + Esquiva",
          speedPct: session?.speedPct ?? 75,
          rounds: session?.rounds ?? 3,
          roundMinutes: session?.roundMinutes ?? 3,
        }),
      });
      setSession(res.session);
      setSecondsLeft(180);
    } catch {
      // ignore
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const isPaused = session?.status === "PAUSED";
  const isStopped = session?.status === "EMERGENCY_STOP" || session?.status === "COMPLETED";

  return (
    <div className="min-h-screen bg-[#0b0b0c] text-white flex flex-col p-6">
      <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col bg-[#111113] border border-neutral-800 rounded-3xl overflow-hidden">
        {/* Header */}
        <header className="px-7 py-4 border-b border-neutral-800 flex flex-wrap gap-3 items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">
              {session?.stationId ?? "Estação #02"} — Treino em Andamento
            </h1>
            <p className="text-xs text-neutral-400 mt-0.5">
              {session?.studentName ?? "André Fernandes"} • {session?.combo ?? "Combo 04"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!isStopped && (
              <button
                type="button"
                disabled={isPaused}
                onClick={() => setAutoSim((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                  autoSim
                    ? "bg-[#dc2626] border-[#dc2626] text-white"
                    : "bg-[#1c1c1e] border-neutral-700 text-neutral-200 hover:border-white"
                }`}
              >
                {autoSim ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {autoSim ? "Parar Simulação" : "Simular Robô (Auto)"}
              </button>
            )}
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#1c1c1e] border border-[#dc2626] flex items-center gap-2">
              <span className="text-[#dc2626]">●</span>
              {session?.status === "RUNNING"
                ? "Sensores Ativos"
                : session?.status === "PAUSED"
                ? "Pausado"
                : session?.status === "EMERGENCY_STOP"
                ? "Parada de Emergência"
                : "Concluído"}
            </span>
            <Link href="/" className="text-xs font-bold text-neutral-400 hover:text-white">
              Menu
            </Link>
          </div>
        </header>

        {/* Main Grid */}
        <div className="flex-1 grid lg:grid-cols-[1.2fr_1fr] gap-6 p-6">
          {/* Left: Timer & Pads */}
          <section className="bg-[#141416] border border-neutral-800 rounded-2xl p-6 flex flex-col">
            <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-4">
              Sequência Ativa
            </div>

            <div className="bg-[#0b0b0c] border border-neutral-800 rounded-2xl p-6 text-center mb-5">
              <div className="text-xs font-extrabold uppercase tracking-widest text-[#dc2626]">
                Round 2 de {session?.rounds ?? 3} • Velocidade {session?.speedPct ?? 75}%
              </div>
              <div className="text-6xl font-extrabold tracking-wider my-2">
                {mm}:{ss}
              </div>
              <div className="flex flex-wrap justify-center gap-2 mt-3">
                {["1. Jab", "2. Direto", "3. Cruzado Esq.", "4. Upper Dir."].map((chip, i) => (
                  <span
                    key={chip}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      i === 2
                        ? "bg-[#dc2626] border-[#dc2626] text-white"
                        : "bg-[#1c1c1e] border-neutral-800 text-neutral-400"
                    }`}
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex-1 bg-[#0b0b0c] border border-neutral-800 rounded-2xl p-6 flex items-center justify-around">
              <button
                type="button"
                disabled={isPaused || isStopped}
                onClick={() => sendStrike("ESQ")}
                className={`w-36 h-36 rounded-full border-4 flex flex-col items-center justify-center transition cursor-pointer disabled:opacity-40 ${
                  activeTarget === "ESQ" && !isStopped
                    ? "border-[#dc2626] bg-[#220a0a] shadow-[0_0_0_8px_rgba(220,38,38,0.18)]"
                    : "border-neutral-700 bg-[#141416]"
                }`}
              >
                <b className="text-base">ALVO ESQ.</b>
                <span className="text-xs text-neutral-300 mt-1">{lastHit.esq} N</span>
                <span className="text-[11px] font-bold text-[#dc2626] mt-0.5">
                  {activeTarget === "ESQ" ? "● ATIVO" : "Clique p/ simular"}
                </span>
              </button>

              <div className="text-center text-xs text-neutral-400 space-y-1">
                <div className="text-white font-bold text-sm">
                  {session?.stationId ?? "Estação #02"}
                </div>
                <div>Modo Manopla</div>
                <div>{isStopped ? "Aguardando reinício" : "Atuadores OK"}</div>
              </div>

              <button
                type="button"
                disabled={isPaused || isStopped}
                onClick={() => sendStrike("DIR")}
                className={`w-36 h-36 rounded-full border-4 flex flex-col items-center justify-center transition cursor-pointer disabled:opacity-40 ${
                  activeTarget === "DIR" && !isStopped
                    ? "border-[#dc2626] bg-[#220a0a] shadow-[0_0_0_8px_rgba(220,38,38,0.18)]"
                    : "border-neutral-700 bg-[#141416]"
                }`}
              >
                <b className="text-base">ALVO DIR.</b>
                <span className="text-xs text-neutral-300 mt-1">{lastHit.dir} N</span>
                <span className="text-[11px] font-bold text-[#dc2626] mt-0.5">
                  {activeTarget === "DIR" ? "● ATIVO" : "Clique p/ simular"}
                </span>
              </button>
            </div>
          </section>

          {/* Right: Metrics & Controls */}
          <section className="bg-[#141416] border border-neutral-800 rounded-2xl p-6 flex flex-col">
            <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-4">
              Desempenho em Tempo Real
            </div>

            <div className="grid grid-cols-2 gap-4 flex-1 mb-5">
              <div className="bg-[#0b0b0c] border border-neutral-800 rounded-2xl p-5 flex flex-col justify-center">
                <span className="text-xs font-semibold uppercase text-neutral-400">
                  Força Média
                </span>
                <strong className="text-4xl font-extrabold mt-2">
                  {session?.avgForceN ?? 446} N
                </strong>
                <span className="text-xs text-neutral-300 mt-1.5">+8% vs. último treino</span>
              </div>

              <div className="bg-[#0b0b0c] border border-neutral-800 rounded-2xl p-5 flex flex-col justify-center">
                <span className="text-xs font-semibold uppercase text-neutral-400">
                  Tempo de Resposta
                </span>
                <strong className="text-4xl font-extrabold mt-2">
                  {session?.avgResponseMs ?? 264} ms
                </strong>
                <span className="text-xs text-neutral-300 mt-1.5">19 ms mais rápido</span>
              </div>

              <div className="bg-[#0b0b0c] border border-neutral-800 rounded-2xl p-5 flex flex-col justify-center">
                <span className="text-xs font-semibold uppercase text-neutral-400">
                  Golpes no Round
                </span>
                <strong className="text-4xl font-extrabold mt-2">
                  {session?.totalStrikes ?? 138}
                </strong>
                <span className="text-xs text-neutral-300 mt-1.5">Ritmo alvo: 130–150</span>
              </div>

              <div className="bg-[#0b0b0c] border border-neutral-800 rounded-2xl p-5 flex flex-col justify-center">
                <span className="text-xs font-semibold uppercase text-neutral-400">
                  Precisão no Centro
                </span>
                <strong className="text-4xl font-extrabold mt-2">
                  {session?.precisionPct ?? 89}%
                </strong>
                <span className="text-xs text-neutral-300 mt-1.5">Acertos limpos</span>
              </div>
            </div>

            {isStopped ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleRestartSession}
                  className="py-4 rounded-xl bg-[#dc2626] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-red-700 transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Nova Sessão
                </button>
                <Link
                  href="/aluno"
                  className="py-4 rounded-xl bg-white text-[#111111] font-bold text-sm text-center hover:bg-neutral-200 transition"
                >
                  Ver Evolução no App →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-3">
                <button
                  type="button"
                  onClick={() => sendControl(isPaused ? "RESUME" : "PAUSE")}
                  className="py-4 rounded-xl bg-white text-[#111111] font-bold text-sm hover:bg-neutral-200 transition cursor-pointer"
                >
                  {isPaused ? "Retomar" : "Pausar"}
                </button>
                <button
                  type="button"
                  onClick={() => sendControl("FINISH")}
                  className="py-4 rounded-xl bg-[#1c1c1e] border border-neutral-700 text-white font-bold text-sm hover:bg-neutral-800 transition cursor-pointer"
                >
                  Encerrar
                </button>
                <button
                  type="button"
                  onClick={() => sendControl("EMERGENCY_STOP")}
                  className="py-4 rounded-xl bg-[#dc2626] text-white font-extrabold text-sm hover:bg-red-700 transition cursor-pointer"
                >
                  PARADA EMERGÊNCIA
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, WS_URL } from "@/lib/api";

interface Station {
  id: string;
  name: string;
  status: "AVAILABLE" | "IN_TRAINING" | "MAINTENANCE" | "PAUSED";
  cycles: number;
  maxCycles: number;
  studentName?: string;
  comboName?: string;
  precision?: number;
}

interface Student {
  id: string;
  name: string;
  level: string;
  weeklyFrequency: number;
  avgPrecision: number;
}

interface Alert {
  id: string;
  type: "HARDWARE" | "RETENTION";
  title: string;
  message: string;
  resolved: boolean;
  actionLabel: string;
}

export default function ProfessorPage() {
  const [stations, setStations] = useState<Station[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  async function loadAll() {
    try {
      const data = await apiFetch<{
        stations: Station[];
        students: Student[];
        alerts: Alert[];
      }>("/api/state");
      setStations(data.stations);
      setStudents(data.students);
      setAlerts(data.alerts);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadAll();
    const ws = new WebSocket(WS_URL);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.payload?.stations) setStations(msg.payload.stations);
      if (msg.event === "ALERT_RESOLVED") {
        setAlerts((prev) =>
          prev.map((a) => (a.id === msg.payload.id ? msg.payload : a))
        );
      }
    };
    return () => ws.close();
  }, []);

  async function resolveAlert(id: string) {
    try {
      const res = await apiFetch<{ alert: Alert }>(`/api/alerts/${id}/resolve`, {
        method: "POST",
      });
      setAlerts((prev) => prev.map((a) => (a.id === id ? res.alert : a)));
    } catch {
      // ignore
    }
  }

  const pendingAlerts = alerts.filter((a) => !a.resolved).length;
  const activeStations = stations.filter((s) => s.status !== "MAINTENANCE").length;

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex">
      {/* Sidebar */}
      <aside className="w-60 bg-[#111111] text-neutral-300 p-5 flex flex-col">
        <div className="text-xl font-extrabold text-white pb-4 mb-4 border-b border-neutral-800">
          Robo<span className="text-[#dc2626]">Sensei</span>
        </div>
        <nav className="space-y-1.5 text-sm font-semibold">
          <div className="px-3.5 py-2.5 rounded-xl bg-[#dc2626] text-white">
            Monitoramento
          </div>
          <div className="px-3.5 py-2.5 rounded-xl text-neutral-400">Desempenho</div>
          <div className="px-3.5 py-2.5 rounded-xl text-neutral-400">
            Alertas ({pendingAlerts})
          </div>
          <div className="px-3.5 py-2.5 rounded-xl text-neutral-400">Turmas e Vagas</div>
          <div className="px-3.5 py-2.5 rounded-xl text-neutral-400">Seguradores</div>
        </nav>

        <div className="mt-auto pt-4 border-t border-neutral-800 text-xs text-neutral-400">
          <div className="font-bold text-white">Prof. Gustavo Demonier</div>
          <div>Turma 19:30 • Muay Thai</div>
          <Link href="/" className="inline-block mt-2 text-[#dc2626] font-bold">
            ← Voltar ao Hub
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        <header className="bg-white border-b border-neutral-200 px-7 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold text-[#111111]">Painel do Professor</h1>
            <p className="text-xs text-neutral-500">
              Visão geral das estações, alunos no tatame e alertas
            </p>
          </div>
          <Link
            href="/totem"
            className="px-3.5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold"
          >
            Abrir Totem ao Vivo →
          </Link>
        </header>

        <div className="p-6 grid lg:grid-cols-[1.45fr_1fr] gap-5 flex-1">
          {/* Left Column */}
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-4 gap-3.5">
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Lotação 19:30
                </div>
                <div className="text-2xl font-extrabold text-[#111111] mt-1">9 / 12</div>
                <div className="text-xs text-neutral-500 mt-0.5">Dentro do limite</div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Estações
                </div>
                <div className="text-2xl font-extrabold text-[#111111] mt-1">
                  {activeStations} / {stations.length || 4}
                </div>
                <div className="text-xs text-neutral-500 mt-0.5">Operacionais</div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Em Atenção
                </div>
                <div className="text-2xl font-extrabold text-[#dc2626] mt-1">
                  {pendingAlerts}
                </div>
                <div className="text-xs text-neutral-500 mt-0.5">Alertas abertos</div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Treino Manual
                </div>
                <div className="text-2xl font-extrabold text-[#111111] mt-1">28%</div>
                <div className="text-xs text-neutral-500 mt-0.5">Meta do mês OK</div>
              </div>
            </div>

            {/* Stations Map */}
            <section className="bg-white border border-neutral-200 rounded-2xl p-5">
              <h2 className="text-sm font-extrabold text-[#111111] mb-3.5">
                Mapa de Estações
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {stations.map((st) => {
                  const isWarn = st.status === "MAINTENANCE";
                  return (
                    <div
                      key={st.id}
                      className={`rounded-xl p-3.5 border ${
                        isWarn
                          ? "border-[#dc2626] bg-red-50/70"
                          : "border-neutral-200 bg-neutral-50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <b className={`text-sm ${isWarn ? "text-[#dc2626]" : "text-[#111111]"}`}>
                          {st.name}
                        </b>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            isWarn
                              ? "bg-[#dc2626] text-white"
                              : st.status === "IN_TRAINING"
                              ? "bg-[#111111] text-white"
                              : "bg-white text-neutral-600 border border-neutral-300"
                          }`}
                        >
                          {st.status === "IN_TRAINING"
                            ? "Em Treino"
                            : st.status === "MAINTENANCE"
                            ? "Manutenção"
                            : st.status === "PAUSED"
                            ? "Pausado"
                            : "Disponível"}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-600 mt-1.5">
                        {st.studentName
                          ? `${st.studentName} • ${st.comboName ?? ""} • ${st.precision ?? 0}%`
                          : st.comboName ?? "Pronta para próxima reserva"}
                      </div>
                      <div className="text-[11px] text-neutral-500 mt-1">
                        Ciclos: {st.cycles.toLocaleString("pt-BR")} /{" "}
                        {st.maxCycles.toLocaleString("pt-BR")}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Students Table */}
            <section className="bg-white border border-neutral-200 rounded-2xl p-5 flex-1">
              <h2 className="text-sm font-extrabold text-[#111111] mb-3">
                Acompanhamento dos Alunos
              </h2>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-neutral-500 border-b border-neutral-200 uppercase">
                    <th className="py-2">Aluno</th>
                    <th className="py-2">Nível</th>
                    <th className="py-2">Precisão</th>
                    <th className="py-2">Frequência</th>
                    <th className="py-2">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((stu) => {
                    const risk = stu.avgPrecision < 70;
                    return (
                      <tr key={stu.id} className="border-b border-neutral-100 last:border-none">
                        <td className="py-3 font-bold text-[#111111]">{stu.name}</td>
                        <td className="py-3 text-neutral-600">{stu.level}</td>
                        <td className={`py-3 font-bold ${risk ? "text-[#dc2626]" : ""}`}>
                          {stu.avgPrecision}%
                        </td>
                        <td className={`py-3 font-bold ${risk ? "text-[#dc2626]" : ""}`}>
                          {stu.weeklyFrequency}x/sem
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                              risk
                                ? "bg-[#dc2626] text-white"
                                : "border border-neutral-300 text-[#111111]"
                            }`}
                          >
                            {risk ? "Orientar" : "Histórico"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-5">
            <section className="bg-white border border-neutral-200 rounded-2xl p-5">
              <h2 className="text-sm font-extrabold text-[#111111] mb-3.5">
                Central de Alertas
              </h2>
              <div className="space-y-3">
                {alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`border border-neutral-200 border-l-4 ${
                      al.type === "HARDWARE" ? "border-l-[#dc2626]" : "border-l-[#111111]"
                    } rounded-xl p-3.5 ${al.resolved ? "opacity-55" : ""}`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-[#111111]">{al.title}</h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          al.type === "HARDWARE"
                            ? "bg-[#dc2626] text-white"
                            : "border border-neutral-300 text-neutral-600"
                        }`}
                      >
                        {al.type === "HARDWARE" ? "Hardware" : "Retenção"}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
                      {al.message}
                    </p>
                    <div className="mt-3">
                      <button
                        type="button"
                        disabled={al.resolved}
                        onClick={() => resolveAlert(al.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          al.resolved
                            ? "bg-neutral-200 text-neutral-500 cursor-default"
                            : al.type === "HARDWARE"
                            ? "bg-[#dc2626] text-white"
                            : "bg-[#111111] text-white"
                        }`}
                      >
                        {al.resolved ? "Resolvido ✓" : al.actionLabel}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-neutral-200 rounded-2xl p-5 flex-1">
              <h2 className="text-sm font-extrabold text-[#111111] mb-3.5">
                Equilíbrio de Treino Manual
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-neutral-500">
                    Limite por Turma
                  </div>
                  <div className="text-xl font-extrabold text-[#111111] mt-1">12 alunos</div>
                </div>
                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                  <div className="text-[10px] font-bold uppercase text-neutral-500">
                    Seguradores Ativos
                  </div>
                  <div className="text-xl font-extrabold text-[#111111] mt-1">14 certif.</div>
                </div>
              </div>
              <p className="text-xs text-neutral-600 mt-3.5 leading-relaxed">
                Contingência ativa na Estação #04 com dupla manual alocada para manter a
                capacidade da turma.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, CheckCircle2, Wrench, ShieldCheck } from "lucide-react";
import { apiFetch, WS_URL } from "@/lib/api";

interface GuidanceNote {
  id: string;
  note: string;
  createdAt: string;
}

interface Station {
  id: string;
  name: string;
  status: "AVAILABLE" | "IN_TRAINING" | "ATTENTION" | "MAINTENANCE" | "PAUSED";
  cycles: number;
  maxCycles: number;
  studentName?: string;
  comboName?: string;
  precision?: number;
}

interface Student {
  id: string;
  name: string;
  email: string;
  level: string;
  modality: string;
  weeklyFrequency: number;
  avgPrecision: number;
  history: number[];
  isCertifiedHolder: boolean;
  guidanceNotes: GuidanceNote[];
}

interface ClassSlot {
  id: string;
  time: string;
  title: string;
  instructor: string;
  enrolled: number;
  capacity: number;
  notes?: string;
}

interface Alert {
  id: string;
  type: "HARDWARE" | "RETENTION" | "FORCE_LIMIT" | "SENSOR";
  title: string;
  message: string;
  resolved: boolean;
  actionLabel: string;
  stationId?: string;
  studentId?: string;
}

interface ManagerIndicators {
  occupancyPct: number;
  totalEnrolled: number;
  totalCapacity: number;
  operationalStations: number;
  totalStations: number;
  openAlerts: number;
  certifiedHolders: number;
  statusOperacionalCT: string;
}

type NavTab =
  | "monitoramento"
  | "desempenho"
  | "alertas"
  | "turmas"
  | "seguradores"
  | "gestor";

export default function ProfessorPage() {
  const [tab, setTab] = useState<NavTab>("monitoramento");
  const [stations, setStations] = useState<Station[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [indicators, setIndicators] = useState<ManagerIndicators | null>(null);
  const [modalStudent, setModalStudent] = useState<Student | null>(null);
  const [modalMode, setModalMode] = useState<"history" | "guidance">("history");
  const [noteInput, setNoteInput] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function loadAll() {
    try {
      const data = await apiFetch<{
        stations: Station[];
        students: Student[];
        slots: ClassSlot[];
        alerts: Alert[];
      }>("/api/state");
      setStations(data.stations);
      setStudents(data.students);
      setSlots(data.slots);
      setAlerts(data.alerts);
      const ind = await apiFetch<ManagerIndicators>("/api/manager/indicators");
      setIndicators(ind);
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
      if (msg.payload?.students) setStudents(msg.payload.students);
      if (msg.payload?.slots) setSlots(msg.payload.slots);
      if (msg.payload?.alerts) setAlerts(msg.payload.alerts);
      if (msg.event === "ALERT_RESOLVED" && msg.payload?.alert) {
        setAlerts((prev) =>
          prev.map((a) => (a.id === msg.payload.alert.id ? msg.payload.alert : a))
        );
      }
    };
    return () => ws.close();
  }, []);

  async function resolveAlert(id: string) {
    try {
      const res = await apiFetch<{ alerts: Alert[] }>(`/api/alerts/${id}/resolve`, {
        method: "POST",
      });
      setAlerts(res.alerts);
      showToast("Alerta marcado como resolvido.");
    } catch {
      // ignore
    }
  }

  async function updateStation(
    id: string,
    status: "AVAILABLE" | "MAINTENANCE",
    resetCycles = false
  ) {
    try {
      const res = await apiFetch<{ stations: Station[]; alerts: Alert[] }>(
        `/api/stations/${id}/status`,
        {
          method: "POST",
          body: JSON.stringify({ status, resetCycles }),
        }
      );
      setStations(res.stations);
      setAlerts(res.alerts);
      showToast(
        status === "AVAILABLE"
          ? "Manutenção concluída e estação liberada!"
          : "Estação colocada em manutenção preventiva."
      );
    } catch {
      // ignore
    }
  }

  async function updateSlot(id: string, patch: { enrolled?: number; capacity?: number }) {
    try {
      const res = await apiFetch<{ slots: ClassSlot[] }>(`/api/slots/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setSlots(res.slots);
      showToast("Turma atualizada com sucesso.");
    } catch {
      // ignore
    }
  }

  async function saveGuidance(e: React.FormEvent) {
    e.preventDefault();
    if (!modalStudent || !noteInput.trim()) return;
    try {
      const res = await apiFetch<{ student: Student; students: Student[]; alerts: Alert[] }>(
        `/api/students/${modalStudent.id}/guidance`,
        {
          method: "POST",
          body: JSON.stringify({ note: noteInput }),
        }
      );
      setStudents(res.students);
      setAlerts(res.alerts);
      setModalStudent(res.student);
      setNoteInput("");
      showToast("Orientação registrada no histórico do aluno.");
    } catch {
      // ignore
    }
  }

  async function toggleHolder(student: Student) {
    try {
      const res = await apiFetch<{ students: Student[] }>(
        `/api/students/${student.id}/holder`,
        {
          method: "POST",
          body: JSON.stringify({ isCertifiedHolder: !student.isCertifiedHolder }),
        }
      );
      setStudents(res.students);
      showToast(
        !student.isCertifiedHolder
          ? `${student.name} certificado(a) como segurador manual.`
          : `Certificação removida de ${student.name}.`
      );
    } catch {
      // ignore
    }
  }

  const pendingAlerts = alerts.filter((a) => !a.resolved).length;
  const activeStations = stations.filter((s) => s.status !== "MAINTENANCE").length;
  const certifiedHolders = students.filter((s) => s.isCertifiedHolder).length;
  const mainSlot = slots.find((s) => s.id === "slot-1930");

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex">
      {/* Sidebar */}
      <aside className="w-60 bg-[#111111] text-neutral-300 p-5 flex flex-col shrink-0">
        <div className="text-xl font-extrabold text-white pb-4 mb-4 border-b border-neutral-800">
          Robo<span className="text-[#dc2626]">Sensei</span>
        </div>
        <nav className="space-y-1.5 text-sm font-semibold">
          {(
            [
              ["monitoramento", "Monitoramento"],
              ["desempenho", "Desempenho"],
              ["alertas", `Alertas (${pendingAlerts})`],
              ["turmas", "Turmas e Vagas"],
              ["seguradores", "Seguradores"],
              ["gestor", "Indicadores CT"],
            ] as [NavTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl transition cursor-pointer ${
                tab === id
                  ? "bg-[#dc2626] text-white"
                  : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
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
            <h1 className="text-lg font-extrabold text-[#111111]">
              {tab === "monitoramento" && "Painel do Professor"}
              {tab === "desempenho" && "Desempenho dos Alunos"}
              {tab === "alertas" && "Central de Alertas"}
              {tab === "turmas" && "Turmas e Controle de Vagas"}
              {tab === "seguradores" && "Formação de Seguradores Manuais"}
              {tab === "gestor" && "Indicadores Operacionais — Gestor do CT"}
            </h1>
            <p className="text-xs text-neutral-500">
              Visão geral em tempo real das estações, turmas e alunos
            </p>
          </div>
          <div className="flex items-center gap-3">
            {toast && (
              <span className="px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold">
                {toast}
              </span>
            )}
            <Link
              href="/totem"
              className="px-3.5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-neutral-800 transition"
            >
              Abrir Totem ao Vivo →
            </Link>
          </div>
        </header>

        {/* TAB 1: MONITORAMENTO */}
        {tab === "monitoramento" && (
          <div className="p-6 grid lg:grid-cols-[1.45fr_1fr] gap-5 flex-1">
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-4 gap-3.5">
                <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                  <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                    Lotação 19:30
                  </div>
                  <div className="text-2xl font-extrabold text-[#111111] mt-1">
                    {mainSlot ? `${mainSlot.enrolled} / ${mainSlot.capacity}` : "9 / 12"}
                  </div>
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
                    Seguradores
                  </div>
                  <div className="text-2xl font-extrabold text-[#111111] mt-1">
                    {certifiedHolders} ativos
                  </div>
                  <div className="text-xs text-neutral-500 mt-0.5">Treino manual OK</div>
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
                    const isAttention = st.status === "ATTENTION";
                    return (
                      <div
                        key={st.id}
                        className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                          isWarn
                            ? "border-[#dc2626] bg-red-50/70"
                            : isAttention
                            ? "border-[#111111] bg-neutral-100"
                            : "border-neutral-200 bg-neutral-50"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <b className={`text-sm ${isWarn ? "text-[#dc2626]" : "text-[#111111]"}`}>
                              {st.name}
                            </b>
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                isWarn
                                  ? "bg-[#dc2626] text-white"
                                  : isAttention
                                  ? "bg-red-50 text-[#dc2626] border border-red-200"
                                  : st.status === "IN_TRAINING"
                                  ? "bg-[#111111] text-white"
                                  : "bg-white text-neutral-600 border border-neutral-300"
                              }`}
                            >
                              {st.status === "IN_TRAINING"
                                ? "Em Treino"
                                : st.status === "ATTENTION"
                                ? "Em Atenção"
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

                        <div className="flex gap-2">
                          {isWarn ? (
                            <button
                              type="button"
                              onClick={() => updateStation(st.id, "AVAILABLE", true)}
                              className="px-2.5 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-neutral-800"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Concluir Manutenção
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateStation(st.id, "MAINTENANCE", false)}
                              className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:border-[#dc2626] hover:text-[#dc2626]"
                            >
                              <Wrench className="w-3 h-3" />
                              Manutenção
                            </button>
                          )}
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
                          <td className="py-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModalStudent(stu);
                                setModalMode("history");
                              }}
                              className="px-2.5 py-1 rounded-lg font-bold text-[11px] border border-neutral-300 text-[#111111] hover:border-[#111111] cursor-pointer"
                            >
                              Histórico
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setModalStudent(stu);
                                setModalMode("guidance");
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                                risk
                                  ? "bg-[#dc2626] text-white hover:bg-red-700"
                                  : "bg-[#111111] text-white hover:bg-neutral-800"
                              }`}
                            >
                              Orientar
                            </button>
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
                            al.type === "HARDWARE" || al.type === "FORCE_LIMIT"
                              ? "bg-[#dc2626] text-white"
                              : "border border-neutral-300 text-neutral-600"
                          }`}
                        >
                          {al.type === "HARDWARE"
                            ? "Hardware"
                            : al.type === "FORCE_LIMIT"
                            ? "Força"
                            : al.type === "SENSOR"
                            ? "Sensor"
                            : "Retenção"}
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
                <div className="flex items-center justify-between mb-3.5">
                  <h2 className="text-sm font-extrabold text-[#111111]">
                    Equilíbrio de Treino Manual
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab("seguradores")}
                    className="text-xs font-bold text-[#dc2626] cursor-pointer"
                  >
                    Gerenciar →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-neutral-500">
                      Limite por Turma
                    </div>
                    <div className="text-xl font-extrabold text-[#111111] mt-1">
                      {mainSlot?.capacity ?? 12} alunos
                    </div>
                  </div>
                  <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                    <div className="text-[10px] font-bold uppercase text-neutral-500">
                      Seguradores Ativos
                    </div>
                    <div className="text-xl font-extrabold text-[#111111] mt-1">
                      {certifiedHolders} certif.
                    </div>
                  </div>
                </div>
                <p className="text-xs text-neutral-600 mt-3.5 leading-relaxed">
                  Alunos certificados mantêm a prática em duplas e cobrem contingências quando uma
                  estação entra em manutenção.
                </p>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: DESEMPENHO */}
        {tab === "desempenho" && (
          <div className="p-6 grid md:grid-cols-3 gap-5">
            {students.map((stu) => (
              <div
                key={stu.id}
                className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-[#111111]">{stu.name}</h2>
                    <p className="text-xs text-neutral-500">
                      {stu.modality} • {stu.level}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      stu.avgPrecision < 70
                        ? "bg-red-50 text-[#dc2626] border border-red-200"
                        : "bg-[#111111] text-white"
                    }`}
                  >
                    {stu.avgPrecision}%
                  </span>
                </div>

                <div className="flex items-end gap-2 h-28 pt-3 border-b border-neutral-200">
                  {stu.history.map((v, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[10px] font-bold text-neutral-500">{v}%</span>
                      <div
                        className={`w-full rounded-t ${
                          i === stu.history.length - 1 ? "bg-[#dc2626]" : "bg-[#111111]"
                        }`}
                        style={{ height: `${Math.max(16, v * 0.8)}px` }}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setModalStudent(stu);
                      setModalMode("history");
                    }}
                    className="flex-1 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-[#111111] cursor-pointer"
                  >
                    Ver Histórico ({stu.guidanceNotes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalStudent(stu);
                      setModalMode("guidance");
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#dc2626] text-white text-xs font-bold cursor-pointer"
                  >
                    Orientar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: ALERTAS */}
        {tab === "alertas" && (
          <div className="p-6 max-w-3xl space-y-4">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`bg-white border border-neutral-200 border-l-4 ${
                  al.type === "HARDWARE" ? "border-l-[#dc2626]" : "border-l-[#111111]"
                } rounded-2xl p-5 flex items-center justify-between gap-4 ${
                  al.resolved ? "opacity-60" : ""
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-[#111111]">{al.title}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
                      {al.type === "HARDWARE" ? "Hardware" : "Retenção"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 mt-1">{al.message}</p>
                </div>
                <button
                  type="button"
                  disabled={al.resolved}
                  onClick={() => resolveAlert(al.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                    al.resolved
                      ? "bg-neutral-200 text-neutral-500 cursor-default"
                      : "bg-[#dc2626] text-white hover:bg-red-700"
                  }`}
                >
                  {al.resolved ? "Resolvido ✓" : al.actionLabel}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: TURMAS E VAGAS */}
        {tab === "turmas" && (
          <div className="p-6 max-w-4xl space-y-4">
            {slots.map((slot) => {
              const isFull = slot.enrolled >= slot.capacity;
              return (
                <div
                  key={slot.id}
                  className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-base font-extrabold text-[#111111]">
                        {slot.time} — {slot.title}
                      </h3>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          isFull
                            ? "bg-red-50 text-[#dc2626] border border-red-200"
                            : "bg-[#111111] text-white"
                        }`}
                      >
                        {slot.enrolled} / {slot.capacity} vagas
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">
                      {slot.instructor} {slot.notes ? `• ${slot.notes}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-bold">
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-500">Inscritos:</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlot(slot.id, { enrolled: Math.max(0, slot.enrolled - 1) })
                        }
                        className="w-7 h-7 rounded-lg border border-neutral-300 hover:border-[#111111] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-5 text-center">{slot.enrolled}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlot(slot.id, {
                            enrolled: Math.min(slot.capacity, slot.enrolled + 1),
                          })
                        }
                        className="w-7 h-7 rounded-lg border border-neutral-300 hover:border-[#111111] cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-neutral-500">Limite:</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlot(slot.id, { capacity: Math.max(4, slot.capacity - 1) })
                        }
                        className="w-7 h-7 rounded-lg border border-neutral-300 hover:border-[#111111] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-5 text-center">{slot.capacity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlot(slot.id, { capacity: Math.min(20, slot.capacity + 1) })
                        }
                        className="w-7 h-7 rounded-lg border border-neutral-300 hover:border-[#111111] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 5: SEGURADORES */}
        {tab === "seguradores" && (
          <div className="p-6 max-w-3xl space-y-4">
            <div className="bg-white border border-neutral-200 rounded-2xl p-5">
              <h2 className="text-sm font-extrabold text-[#111111]">
                Certificação em Manopla Manual
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Gerencie quais alunos estão aptos a atuar como seguradores humanos em duplas e
                planos de contingência.
              </p>

              <div className="mt-4 divide-y divide-neutral-100">
                {students.map((stu) => (
                  <div key={stu.id} className="py-3.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-[#111111] flex items-center gap-2">
                        {stu.name}
                        {stu.isCertifiedHolder && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#111111] text-white">
                            <ShieldCheck className="w-3 h-3" /> Certificado
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {stu.modality} • {stu.level} • Precisão {stu.avgPrecision}%
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleHolder(stu)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        stu.isCertifiedHolder
                          ? "border border-neutral-300 text-neutral-700 hover:border-[#dc2626] hover:text-[#dc2626]"
                          : "bg-[#dc2626] text-white hover:bg-red-700"
                      }`}
                    >
                      {stu.isCertifiedHolder ? "Remover Certificação" : "Certificar Segurador"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {/* TAB 6: GESTOR DO CT */}
        {tab === "gestor" && (
          <div className="p-6 max-w-4xl space-y-5">
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Status do CT
                </div>
                <div className="text-xl font-extrabold text-[#dc2626] mt-1.5">
                  {indicators?.statusOperacionalCT ?? "OPERACIONAL"}
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Ocupação Geral
                </div>
                <div className="text-2xl font-extrabold text-[#111111] mt-1">
                  {indicators?.occupancyPct ?? 86}%
                </div>
                <div className="text-xs text-neutral-500">
                  {indicators?.totalEnrolled ?? 31} / {indicators?.totalCapacity ?? 36} vagas
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Estações Ativas
                </div>
                <div className="text-2xl font-extrabold text-[#111111] mt-1">
                  {indicators?.operationalStations ?? activeStations} /{" "}
                  {indicators?.totalStations ?? stations.length}
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <div className="text-[10.5px] font-bold uppercase text-neutral-500">
                  Seguradores Certif.
                </div>
                <div className="text-2xl font-extrabold text-[#111111] mt-1">
                  {indicators?.certifiedHolders ?? certifiedHolders}
                </div>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-2xl p-5">
              <h2 className="text-sm font-extrabold text-[#111111]">
                Resumo Executivo (Gestor do CT)
              </h2>
              <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
                Consolidação em tempo real da ocupação das turmas, disponibilidade do parque de
                manoplas robóticas, alertas abertos ({pendingAlerts}) e capacidade de contingência
                com seguradores humanos.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Modal: Histórico & Orientação */}
      {modalStudent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-[#111111]">
                  {modalMode === "history" ? "Histórico do Aluno" : "Registrar Orientação"}
                </h3>
                <p className="text-xs text-neutral-500">
                  {modalStudent.name} • {modalStudent.modality} ({modalStudent.level})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalStudent(null)}
                className="text-neutral-400 hover:text-[#111111] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalMode === "guidance" && (
              <form onSubmit={saveGuidance} className="mb-5">
                <label className="text-[11px] font-bold uppercase text-neutral-500">
                  Nova Orientação Técnica / Retenção
                </label>
                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Ex: Ajustar guarda na esquiva lateral e agendar treino em dupla..."
                  className="w-full mt-1.5 p-3 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#dc2626]"
                />
                <button
                  type="submit"
                  className="mt-2.5 px-4 py-2.5 rounded-xl bg-[#dc2626] text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
                >
                  Salvar Orientação
                </button>
              </form>
            )}

            <div>
              <div className="text-[11px] font-bold uppercase text-neutral-500 mb-2">
                Evolução de Precisão
              </div>
              <div className="flex items-center gap-2 mb-4">
                {modalStudent.history.map((h, i) => (
                  <span
                    key={i}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      i === modalStudent.history.length - 1
                        ? "bg-[#dc2626] text-white"
                        : "bg-neutral-100 text-[#111111]"
                    }`}
                  >
                    S{i + 1}: {h}%
                  </span>
                ))}
              </div>

              <div className="text-[11px] font-bold uppercase text-neutral-500 mb-2">
                Orientações Registradas ({modalStudent.guidanceNotes.length})
              </div>
              {modalStudent.guidanceNotes.length === 0 ? (
                <p className="text-xs text-neutral-400">Nenhuma orientação registrada ainda.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {modalStudent.guidanceNotes.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700"
                    >
                      {g.note}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

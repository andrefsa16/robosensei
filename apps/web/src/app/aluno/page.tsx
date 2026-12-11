"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrCode, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface Student {
  id: string;
  name: string;
  email: string;
  level: string;
  modality: string;
  enrollmentActive: boolean;
  avgPrecision: number;
  history: number[];
}

interface ClassSlot {
  id: string;
  time: string;
  title: string;
  instructor: string;
  stationId?: string;
  enrolled: number;
  capacity: number;
  notes?: string;
}

interface TrainingSession {
  id: string;
  studentId: string;
  combo: string;
  avgForceN: number;
  avgResponseMs: number;
  totalStrikes: number;
  precisionPct: number;
  status: string;
}

type Step = "login" | "agendar" | "configurar" | "evolucao";

export default function AlunoPage() {
  const [step, setStep] = useState<Step>("login");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("andre.fernandes@ct-luta.com.br");
  const [password, setPassword] = useState("12345678");
  const [confirmPassword, setConfirmPassword] = useState("12345678");
  const [student, setStudent] = useState<Student | null>(null);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const [lastCompleted, setLastCompleted] = useState<TrainingSession | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string>("slot-1930");
  const [bookedStation, setBookedStation] = useState<{ id: string; name: string }>({
    id: "EST-02",
    name: "Estação #02",
  });
  const [bookedSlotLabel, setBookedSlotLabel] = useState<string>("19:30 — Muay Thai Técnico");
  const [combo, setCombo] = useState("Combo 04 — Jab, Direto, Cruzado + Esquiva");
  const [speed, setSpeed] = useState(75);
  const [rounds, setRounds] = useState(3);
  const [qrOpen, setQrOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function showFeedback(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 3500);
  }

  async function loadState() {
    try {
      const data = await apiFetch<{
        slots: ClassSlot[];
        students: Student[];
        completedSessions: TrainingSession[];
      }>("/api/state");
      setSlots(data.slots);
      setAllStudents(data.students);
      if (!student && data.students.length > 0) {
        setStudent(data.students[0]);
      } else if (student) {
        const updated = data.students.find((s) => s.id === student.id);
        if (updated) setStudent(updated);
      }
      if (data.completedSessions.length > 0) {
        setLastCompleted(data.completedSessions[0]);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadState();
  }, []);

  async function loginWithEmail(targetEmail: string) {
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{ student: Student }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: targetEmail }),
      });
      setStudent(res.student);
      setEmail(res.student.email);
      setQrOpen(false);
      setStep("agendar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao entrar");
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (authMode === "register") {
      setError(null);
      if (password.length < 4) {
        setError("A senha deve ter pelo menos 4 caracteres.");
        return;
      }
      if (password !== confirmPassword) {
        setError("As senhas não conferem.");
        return;
      }
      try {
        const res = await apiFetch<{ student: Student }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ name: fullName, email }),
        });
        setStudent(res.student);
        setAuthMode("login");
        showFeedback("Conta criada com sucesso! Matrícula validada.");
        setStep("agendar");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao criar conta");
      }
      return;
    }
    await loginWithEmail(email);
  }

  async function handleBook() {
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        slot: ClassSlot;
        station: { id: string; name: string };
      }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ slotId: selectedSlot }),
      });
      await loadState();
      if (res.station) {
        setBookedStation({ id: res.station.id, name: res.station.name });
      }
      const label = `${res.slot.time} — ${res.slot.title}`;
      setBookedSlotLabel(label);
      showFeedback(`Vaga confirmada em ${label}! ${res.station?.name ?? "Estação"} reservada.`);
      setStep("configurar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao agendar");
    }
  }

  async function handleStartTraining() {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch("/api/sessions/start", {
        method: "POST",
        body: JSON.stringify({
          studentId: student?.id ?? "stu-andre",
          stationId: bookedStation.id,
          combo,
          speedPct: speed,
          rounds,
          roundMinutes: 3,
        }),
      });
      showFeedback(`Parâmetros enviados! Dirija-se ao Totem da ${bookedStation.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao iniciar");
    }
  }

  function applyCombo05() {
    setCombo("Combo 05 — Muay Thai Avançado + Cotovelada");
    setSpeed(85);
    setRounds(3);
    showFeedback("Combo 05 (velocidade 85%) aplicado nos parâmetros!");
    setStep("configurar");
  }

  const history = student?.history ?? [74, 78, 81, 84, 86, 91];

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-[390px] bg-white border border-neutral-200 rounded-[32px] shadow-xl overflow-hidden flex flex-col min-h-[730px] relative">
        {/* Header */}
        <header className="px-5 pt-5 pb-3 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#dc2626] text-white font-extrabold text-xs flex items-center justify-center">
              RS
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-[#111111]">RoboSensei</h1>
              <p className="text-[11px] text-neutral-500">
                {student ? `${student.name} • ${student.level}` : "App do Aluno"}
              </p>
            </div>
          </div>
          <Link href="/" className="text-[11px] font-bold text-neutral-500 hover:text-[#111111]">
            Sair
          </Link>
        </header>

        {/* Body */}
        <div className="flex-1 p-5 flex flex-col gap-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#dc2626]">
              {error}
            </div>
          )}
          {feedback && (
            <div className="p-3 rounded-xl bg-[#111111] text-white text-xs font-semibold flex items-center justify-between gap-2">
              <span>{feedback}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
                aria-label="Fechar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {step === "login" && (
            <form onSubmit={handleLogin} className="flex flex-col gap-4 flex-1 justify-center">
              <div className="text-center mb-1">
                <div className="w-14 h-14 rounded-2xl bg-[#dc2626] text-white font-extrabold text-xl flex items-center justify-center mx-auto mb-3">
                  RS
                </div>
                <h2 className="text-xl font-extrabold text-[#111111]">Bem-vindo ao Tatame</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Acesse sua conta para liberar a estação
                </p>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex flex-col gap-2.5">
                {authMode === "register" && (
                  <>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      Nome completo
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex: Ana Souza"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#dc2626]"
                    />
                  </>
                )}
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#dc2626]"
                />
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Senha
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#dc2626]"
                />
                {authMode === "register" && (
                  <>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      Confirme a senha
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#dc2626]"
                    />
                  </>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#dc2626] text-white font-bold text-sm hover:bg-red-700 transition cursor-pointer"
              >
                {authMode === "register" ? "Confirmar Cadastro" : "Entrar"}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAuthMode(authMode === "login" ? "register" : "login");
                  }}
                  className="py-2.5 rounded-xl bg-red-50 text-[#dc2626] border border-red-200 font-bold text-xs cursor-pointer hover:bg-red-100"
                >
                  {authMode === "login" ? "Criar conta" : "Já tenho conta"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    showFeedback(`Link de recuperação enviado para ${email || "seu e-mail"}.`)
                  }
                  className="py-2.5 rounded-xl border border-neutral-300 text-neutral-700 font-bold text-xs cursor-pointer hover:border-[#111111]"
                >
                  Esqueci minha senha
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-neutral-400">
                <div className="flex-1 h-px bg-neutral-200" />
                <span>ou</span>
                <div className="flex-1 h-px bg-neutral-200" />
              </div>

              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="w-full py-3 rounded-xl border border-neutral-300 text-[#111111] font-bold text-xs flex items-center justify-center gap-2 hover:border-[#111111] transition cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Ler QR Code no Totem
              </button>
            </form>
          )}

          {step === "agendar" && (
            <div className="flex flex-col gap-3 flex-1">
              <div>
                <h2 className="text-lg font-extrabold text-[#111111]">Agendar Sessão</h2>
                <p className="text-xs text-neutral-500">Turmas com limite configurável</p>
              </div>

              {slots.map((slot) => {
                const isFull = slot.enrolled >= slot.capacity;
                const isSelected = selectedSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={isFull}
                    onClick={() => setSelectedSlot(slot.id)}
                    className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                      isFull
                        ? "opacity-55 bg-neutral-50 border-neutral-200 cursor-not-allowed"
                        : isSelected
                        ? "border-[#dc2626] ring-1 ring-[#dc2626] bg-white"
                        : "border-neutral-200 bg-white hover:border-neutral-400"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#111111]">
                        {slot.time} — {slot.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isFull
                            ? "bg-red-50 text-[#dc2626] border border-red-200"
                            : "bg-[#111111] text-white"
                        }`}
                      >
                        {slot.enrolled}/{slot.capacity} {isFull ? "Lotada" : "vagas"}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">
                      {slot.instructor} {slot.notes ? `• ${slot.notes}` : ""}
                    </p>
                  </button>
                );
              })}

              <div className="mt-auto">
                <button
                  type="button"
                  onClick={handleBook}
                  className="w-full py-3.5 rounded-xl bg-[#dc2626] text-white font-bold text-sm hover:bg-red-700 transition cursor-pointer"
                >
                  Confirmar Agendamento
                </button>
              </div>
            </div>
          )}

          {step === "configurar" && (
            <div className="flex flex-col gap-3.5 flex-1">
              <div>
                <h2 className="text-lg font-extrabold text-[#111111]">Configurar Treino</h2>
                <p className="text-xs text-neutral-500">
                  {bookedStation.name} • {bookedSlotLabel}
                </p>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 border-l-4 border-l-[#dc2626] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Sugestão para Hoje
                </div>
                <div className="text-sm font-bold text-[#111111] mt-1">
                  Combo 04 — Jab, Direto, Cruzado + Esquiva
                </div>
                <p className="text-xs text-neutral-600 mt-1">
                  Sua precisão subiu. Ritmo sugerido em 75%.
                </p>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex flex-col gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase text-neutral-500">
                    Sequência de Golpes
                  </label>
                  <select
                    value={combo}
                    onChange={(e) => setCombo(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-semibold"
                  >
                    <option>Combo 04 — Jab, Direto, Cruzado + Esquiva</option>
                    <option>Combo 02 — Boxe Básico (Jab, Direto)</option>
                    <option>Combo 05 — Muay Thai Avançado + Cotovelada</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-neutral-600">Velocidade dos Alvos</span>
                    <span className="text-[#dc2626]">{speed}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="w-full accent-[#dc2626]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-neutral-600">Rounds (3:00 min)</span>
                    <span className="text-[#111111]">{rounds} rounds</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={rounds}
                    onChange={(e) => setRounds(Number(e.target.value))}
                    className="w-full accent-[#111111]"
                  />
                </div>
              </div>

              <div className="mt-auto flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleStartTraining}
                  className="w-full py-3.5 rounded-xl bg-[#dc2626] text-white font-bold text-sm hover:bg-red-700 transition cursor-pointer"
                >
                  Iniciar Treino na {bookedStation.name}
                </button>
                <Link
                  href="/totem"
                  className="w-full py-2.5 rounded-xl border border-neutral-300 text-center text-xs font-bold text-[#111111]"
                >
                  Abrir Totem da Estação →
                </Link>
              </div>
            </div>
          )}

          {step === "evolucao" && (
            <div className="flex flex-col gap-3.5 flex-1">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-[#111111]">Sua Evolução</h2>
                  <p className="text-xs text-neutral-500">Últimas 6 sessões registradas</p>
                </div>
                <button
                  type="button"
                  onClick={loadState}
                  className="text-[11px] font-bold text-[#dc2626] cursor-pointer"
                >
                  Atualizar
                </button>
              </div>

              {lastCompleted && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-neutral-500">
                      Último Treino
                    </div>
                    <div className="text-lg font-extrabold text-[#111111]">
                      {lastCompleted.avgForceN} N
                    </div>
                    <div className="text-[10.5px] text-neutral-500">
                      {lastCompleted.totalStrikes} golpes
                    </div>
                  </div>
                  <div className="bg-neutral-50 border border-[#dc2626] rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-neutral-500">
                      Precisão Final
                    </div>
                    <div className="text-lg font-extrabold text-[#dc2626]">
                      {lastCompleted.precisionPct}%
                    </div>
                    <div className="text-[10.5px] text-neutral-500">
                      {lastCompleted.avgResponseMs} ms resp.
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4">
                <div className="text-[10px] font-bold uppercase text-neutral-500 mb-3">
                  Precisão (%)
                </div>
                <div className="flex items-end gap-2.5 h-32 pt-4 border-b border-neutral-300">
                  {history.map((val, idx) => {
                    const isLast = idx === history.length - 1;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <span
                          className={`text-[10px] font-bold ${
                            isLast ? "text-[#dc2626]" : "text-neutral-600"
                          }`}
                        >
                          {val}%
                        </span>
                        <div
                          className={`w-full rounded-t-md ${
                            isLast ? "bg-[#dc2626]" : "bg-[#111111]"
                          }`}
                          style={{ height: `${Math.max(20, val * 0.9)}px` }}
                        />
                        <span className="text-[10px] text-neutral-500 pb-1">
                          {isLast ? "Hoje" : `S${idx + 1}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 border-l-4 border-l-[#dc2626] rounded-2xl p-4">
                <div className="text-[10px] font-bold uppercase text-neutral-500">
                  Próxima Progressão
                </div>
                <div className="text-sm font-extrabold text-[#111111] mt-1">
                  Combo 05 Liberado
                </div>
                <p className="text-xs text-neutral-600 mt-1">
                  Com precisão acima de 90%, o sistema liberou ritmo 85% + cotovelada.
                </p>
              </div>

              <button
                type="button"
                onClick={applyCombo05}
                className="mt-auto w-full py-3.5 rounded-xl bg-[#dc2626] text-white font-bold text-xs hover:bg-red-700 transition cursor-pointer"
              >
                Aplicar Combo 05 na Próxima Aula
              </button>
            </div>
          )}
        </div>

        {/* Bottom Nav */}
        <nav className="border-t border-neutral-200 bg-white grid grid-cols-4 text-[11px] font-bold">
          {(
            [
              ["login", "Conta"],
              ["agendar", "Agendar"],
              ["configurar", "Treino"],
              ["evolucao", "Evolução"],
            ] as [Step, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setFeedback(null);
                setError(null);
                setStep(id);
                if (id === "evolucao" || id === "agendar") loadState();
              }}
              className={`py-3.5 text-center transition cursor-pointer ${
                step === id ? "text-[#dc2626] border-t-2 border-[#dc2626]" : "text-neutral-500"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* QR Code Modal */}
        {qrOpen && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-5 z-20">
            <div className="bg-white rounded-2xl p-5 w-full shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-extrabold text-[#111111]">
                  Leitura Rápida (Totem)
                </h3>
                <button
                  type="button"
                  onClick={() => setQrOpen(false)}
                  className="text-neutral-400 hover:text-[#111111] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-neutral-500 mb-3">
                Selecione o perfil simulado para autenticar instantaneamente:
              </p>
              <div className="space-y-2">
                {allStudents.map((stu) => (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => loginWithEmail(stu.email)}
                    className="w-full text-left p-3 rounded-xl border border-neutral-200 hover:border-[#dc2626] transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#111111]">{stu.name}</div>
                    <div className="text-[11px] text-neutral-500">
                      {stu.modality} • {stu.level}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

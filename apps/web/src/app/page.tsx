import Link from "next/link";
import { Smartphone, Monitor, LayoutDashboard } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f5f5f5] flex flex-col items-center justify-center p-6">
      <div className="max-w-3xl w-full">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-[#dc2626] text-white font-black text-lg flex items-center justify-center">
            RS
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
              Robo<span className="text-[#dc2626]">Sensei</span> CT
            </h1>
            <p className="text-sm text-neutral-500">
              Selecione o módulo que deseja acessar
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-8">
          <Link
            href="/aluno"
            className="bg-white border border-neutral-200 hover:border-[#dc2626] rounded-2xl p-6 transition shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-neutral-100 text-[#111111] flex items-center justify-center mb-4">
                <Smartphone className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-lg text-[#111111]">App do Aluno</h2>
              <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                PWA mobile-first para login, agendamento de turma, parametrização e evolução.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center text-xs font-bold text-[#dc2626]">
              Abrir /aluno →
            </span>
          </Link>

          <Link
            href="/totem"
            className="bg-[#0b0b0c] border border-neutral-800 hover:border-[#dc2626] rounded-2xl p-6 transition shadow-sm flex flex-col justify-between text-white"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-neutral-900 text-[#dc2626] flex items-center justify-center mb-4">
                <Monitor className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-lg">Totem da Estação</h2>
              <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
                Tela Dark Mode em tempo real via WebSocket com alvos, cronômetro e parada de emergência.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center text-xs font-bold text-[#dc2626]">
              Abrir /totem →
            </span>
          </Link>

          <Link
            href="/professor"
            className="bg-white border border-neutral-200 hover:border-[#dc2626] rounded-2xl p-6 transition shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-neutral-100 text-[#111111] flex items-center justify-center mb-4">
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-lg text-[#111111]">Painel do Professor</h2>
              <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                Monitoramento ao vivo das estações, alunos no tatame, manutenção e alertas.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center text-xs font-bold text-[#dc2626]">
              Abrir /professor →
            </span>
          </Link>
        </div>
      </div>
    </main>
  );
}

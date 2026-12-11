# RoboSensei

Plataforma de treinamento assistido de artes marciais com manoplas robóticas, composta por:

- **App do Aluno (`/aluno`)**: PWA mobile-first para login, agendamento com controle de lotação (limite de 12 alunos), parametrização de treino e acompanhamento de evolução.
- **Totem da Estação (`/totem`)**: Interface Dark Mode em tempo real via WebSocket para execução de rounds, leitura de alvos, telemetria e parada de emergência.
- **Painel do Professor (`/professor`)**: Dashboard web para monitoramento das estações, ciclos de manutenção, acompanhamento de alunos e central de alertas.
- **Backend API & WebSocket (`apps/api`)**: Servidor Node.js + TypeScript + Express + `ws` com persistência local em JSON (`data/db.json`) e schema Prisma pronto para PostgreSQL/SQLite.

## Pré-requisitos

- **Node.js 20+ (LTS)** e **npm 10+**

## Como rodar localmente

```bash
# 1. Instalar dependências do monorepo
npm install

# 2. Subir API + WebSocket (porta 3001) e Frontend Next.js (porta 3000)
npm run dev
```

Acesse no navegador:
- Hub Principal: `http://localhost:3000`
- App do Aluno (PWA): `http://localhost:3000/aluno`
- Totem da Estação: `http://localhost:3000/totem`
- Painel do Professor: `http://localhost:3000/professor`
- Healthcheck da API: `http://localhost:3001/health`

## Estrutura

```text
robosensei/
├── apps/
│   ├── api/          # Backend REST + WebSocket + Prisma schema
│   └── web/          # Next.js (App Router) + Tailwind + PWA
└── package.json      # Workspaces npm
```

# RoboSensei CT

Plataforma de treinamento assistido de artes marciais com manoplas robóticas, composta por:

- **App do Aluno (`/aluno`)**: PWA mobile-first para login (e-mail ou QR Code), agendamento com controle de lotação e alocação de estação, parametrização de treino e acompanhamento de evolução.
- **Totem da Estação (`/totem`)**: Interface Dark Mode em tempo real via WebSocket para execução de rounds, leitura/simulação automática de golpes, telemetria e parada de emergência.
- **Painel do Professor (`/professor`)**: Dashboard web com monitoramento das estações, manutenção preventiva, desempenho dos alunos, central de alertas, gestão de turmas/vagas e certificação de seguradores manuais.
- **Backend API & WebSocket (`apps/api`)**: Servidor Node.js + TypeScript + Express + `ws` com persistência local em JSON (`apps/api/data/db.json`) e schema Prisma pronto para PostgreSQL/TimescaleDB.

---

## Como rodar em outra máquina (Passo a passo)

### 1. Pré-requisitos
Instale na nova máquina:
- **Git** — https://git-scm.com/downloads
- **Node.js 20+ (LTS)** (já inclui o `npm`) — https://nodejs.org

> **Atenção no Windows:** depois de instalar o Node.js, **feche e abra um novo terminal** (PowerShell, CMD ou VS Code) para que o sistema reconheça os comandos `node` e `npm`.

Para confirmar que está tudo pronto:
```bash
node -v
npm -v
```

### 2. Clonar o repositório
```bash
git clone https://github.com/andrefsa16/robosensei.git
cd robosensei
```

### 3. Instalar as dependências
```bash
npm install
```

### 4. Iniciar a aplicação (API + Frontend juntos)
```bash
npm run dev
```

Isso sobe automaticamente:
- **Frontend (Next.js):** `http://localhost:3000`
- **Backend API + WebSocket:** `http://localhost:3001`

---

## Rotas disponíveis

| Módulo | Endereço |
|---|---|
| Hub Inicial | http://localhost:3000 |
| App do Aluno (PWA) | http://localhost:3000/aluno |
| Totem da Estação | http://localhost:3000/totem |
| Painel do Professor | http://localhost:3000/professor |
| Healthcheck da API | http://localhost:3001/health |

### Testando no celular (mesma rede Wi-Fi)
1. Ao rodar `npm run dev`, o Next.js exibe no terminal um endereço `Network`, por exemplo: `http://192.168.x.x:3000`.
2. Abra `http://192.168.x.x:3000/aluno` no navegador do celular.
3. No menu do navegador, toque em **"Adicionar à tela inicial"** para abrir em modo aplicativo (PWA).

---

## Comandos úteis e solução de problemas

- **Validar build de produção (TypeScript + Next.js):**
  ```bash
  npm run build
  ```
- **Resetar os dados de teste para o estado inicial:**
  Apague o arquivo `apps/api/data/db.json` e reinicie o `npm run dev` (o servidor recria os dados iniciais automaticamente).
- **Erro `"node/npm não é reconhecido"` no Windows:**
  Feche completamente o terminal/VS Code e abra novamente após instalar o Node.js.
- **Erro de porta ocupada (`EADDRINUSE` nas portas 3000 ou 3001):**
  Feche outros servidores que estejam usando as portas `3000` ou `3001` antes de rodar `npm run dev`.

---

## Estrutura do projeto

```text
robosensei/
├── apps/
│   ├── api/          # Backend REST + WebSocket + Prisma schema
│   └── web/          # Next.js 15 (App Router) + Tailwind + PWA (fonte Sora)
└── package.json      # Workspaces npm
```

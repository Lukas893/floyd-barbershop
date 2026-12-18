# Floyd Barbershop

Sistema web de agendamento e gestão para barbearia, com API em Node.js/Express, banco MongoDB e automações de mensagens via WhatsApp.

**Aplicação publicada:** https://floyd-barbershop.onrender.com
*(hospedagem gratuita no Render — o primeiro acesso pode levar alguns segundos enquanto o serviço acorda)*

## O que o sistema faz

- Agendamento online de horários, com controle de serviços, clientes e bloqueios de agenda
- Painel administrativo para gestão de agendamentos, pessoas, pausas, taxas e relatórios
- Tarifação dinâmica de serviços
- Automações via WhatsApp (Baileys): lembretes de agendamento, mensagens pós-atendimento e recuperação de clientes, agendadas com cron
- Notificações por e-mail
- Interface web instalável (PWA), feita em HTML, CSS e JavaScript puro

## Stack

**Backend** (`backend/`)
- Node.js + Express 5
- MongoDB + Mongoose
- Baileys (integração com WhatsApp)
- node-cron (tarefas agendadas)
- express-rate-limit, compression, CORS, dotenv, Pino (logs)

**Frontend** (`frontend/`)
- HTML, CSS e JavaScript puro (sem framework)
- PWA com service worker e manifest

## Estrutura

```
floyd-barbershop/
├── backend/
│   ├── server.js          # entrada do servidor
│   ├── seed.js            # dados iniciais
│   └── src/
│       ├── controllers/   # agendamentos e serviços
│       ├── models/        # Agendamentos, Clientes, Servicos, Configuracao, Bloqueio
│       ├── routes/        # rotas da API
│       ├── services/      # WhatsApp e e-mail
│       ├── cron/          # lembretes, pós-atendimento, recuperação de clientes
│       └── middlewares/
└── frontend/              # páginas e scripts da interface (PWA)
```

## Como rodar localmente

Pré-requisitos: Node.js e uma instância do MongoDB (local ou Atlas).

```bash
cd backend
npm install
```

Crie um arquivo `.env` em `backend/` com as variáveis de conexão do MongoDB e demais configurações do seu ambiente, e então:

```bash
npm run dev
```

O servidor sobe em `http://localhost:3000` (ou na porta definida em `PORT`).

## Autor

**Lukas Fonseca Figueiredo Macedo** — dev back-end/full-stack em início de carreira, estudante de Engenharia de Software (UniEVANGÉLICA), Anápolis-GO.

- GitHub: https://github.com/Lukas893
- Portfólio: https://lukasmacedo.vercel.app
- LinkedIn: https://www.linkedin.com/in/lukasmacedo

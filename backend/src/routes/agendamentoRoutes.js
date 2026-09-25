import express from "express";
import rateLimit from "express-rate-limit";
import agendamentoController from "../controllers/agendamentoController.js";
import Bloqueio from "../models/bloqueio.js";

const routes = express.Router();

// 1. Listar pausas ativas
routes.get("/bloqueios", async (req, res) => {
  try {
    const bloqueios = await Bloqueio.find().sort({ dataInicio: 1 });
    res.json(bloqueios);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// 2. Criar pausa
routes.post("/bloqueios", async (req, res) => {
  try {
    const { dataInicio, dataFim, motivo, dataRetorno } = req.body;
    const novo = await Bloqueio.create({ dataInicio, dataFim, motivo, dataRetorno });
    res.status(201).json(novo);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// 3. Remover pausa
routes.delete("/bloqueios/:id", async (req, res) => {
  try {
    await Bloqueio.findByIdAndDelete(req.params.id);
    res.json({ sucesso: true });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

// Bloqueia tentativas de adivinhação de senha: máx 5 tentativas a cada 15 min
const limitadorLoginAdmin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { mensagem: "Muitas tentativas com senha incorreta. Tente novamente após 15 minutos." }
});

// MIDDLEWARE DE BLINDAGEM: só entrega dados se o header tiver a senha/token do admin
function protegerAdmin(req, res, next) {
  const token = req.headers["x-admin-token"];
  const senhaCorreta = (process.env.ADMIN_PASSWORD || "lucky2520880").trim();

  if (token && token.trim() === senhaCorreta) {
    return next();
  }

  return res.status(401).json({ erro: "Acesso negado. Autentique-se no painel administrativo." });
}

// Rotas protegidas (só o seu painel logado acessa):
routes.get("/agendamentos", protegerAdmin, agendamentoController.listarAgendamentos);
routes.put("/agendamentos/:id", protegerAdmin, agendamentoController.atualizarStatus);

// Rotas públicas do cliente (agendar, ver horários ocupados e link de cancelamento):
routes.post("/agendamentos", agendamentoController.cadastrarAgendamento);
routes.get("/agendamentos/ocupado/:data", agendamentoController.agendamentosDoDia);
routes.get("/agendamentos/:id", agendamentoController.listarAgendamentoPorId);
routes.get("/agendamentos/cancelar/:id", agendamentoController.cancelarPorLink);

// ROTA CAMUFLADA COM RATE LIMITER ATIVADO:
routes.post("/floyd-api/login", limitadorLoginAdmin, agendamentoController.loginAdmin);

export default routes;
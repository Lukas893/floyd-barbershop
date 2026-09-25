import express from "express";
import rateLimit from "express-rate-limit";
import agendamentoController from "../controllers/agendamentoController.js";

const routes = express.Router();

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
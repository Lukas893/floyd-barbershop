import express from "express";
import rateLimit from "express-rate-limit";
import agendamentoController from "../controllers/agendamentoController.js";

const routes = express.Router();

// Bloqueia tentativas de invasão: máximo 5 tentativas a cada 15 minutos por IP
const limitadorLoginAdmin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { mensagem: "Muitas tentativas com senha incorreta. Tente novamente após 15 minutos." }
});

routes.get("/agendamentos", agendamentoController.listarAgendamentos);
routes.post("/agendamentos", agendamentoController.cadastrarAgendamento);
routes.put("/agendamentos/:id", agendamentoController.atualizarStatus);
routes.get("/agendamentos/ocupado/:data", agendamentoController.agendamentosDoDia);
routes.get("/agendamentos/:id", agendamentoController.listarAgendamentoPorId);

// ROTA CAMUFLADA COM RATE LIMITER ATIVADO:
routes.post("/floyd-api/login", limitadorLoginAdmin, agendamentoController.loginAdmin);

routes.get("/agendamentos/cancelar/:id", agendamentoController.cancelarPorLink);

export default routes;
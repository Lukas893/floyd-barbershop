import express from "express";
import agendamentoController from "../controllers/agendamentoController.js";

const routes = express.Router();

routes.get("/agendamentos", agendamentoController.listarAgendamentos);
routes.post("/agendamentos", agendamentoController.cadastrarAgendamento);
routes.put("/agendamentos/:id", agendamentoController.atualizarStatus);
routes.get("/agendamentos/ocupado/:data", agendamentoController.agendamentosDoDia);
routes.get("/agendamentos/:id", agendamentoController.listarAgendamentoPorId);
routes.post("/admin/login", agendamentoController.loginAdmin);
routes.get("/agendamentos/cancelar/:id", agendamentoController.cancelarPorLink);

export default routes;
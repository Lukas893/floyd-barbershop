import express from "express";
import servicoController from "../controllers/servicoController.js";

const routes = express.Router();

routes.get("/servicos", servicoController.listarServicos);
routes.get("/servicos/categoria/:nomeCategoria", servicoController.listarServicoPorCategoria);
routes.get("/servicos/:id", servicoController.listaServicosPorId);

routes.post("/servicos", servicoController.cadastrarServico);

routes.put("/servicos/:id", servicoController.atualizarServico);

routes.delete("/servicos/:id", servicoController.excluirServico);

export default routes;
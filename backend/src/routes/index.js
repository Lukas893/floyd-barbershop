import express from "express";
import servicos from "./servicoRoutes.js";
import agendamentos from "./agendamentoRoutes.js";

const routes = (app) => {
    // Rota raiz (status da API)
    app.route("/").get((req, res) => {
        res.status(200).send("Floyd Barbershop Online");
    });

    // Habilitar leitura de JSON
    app.use(express.json());

    // Conectar as rotas do serviços
    app.use(servicos);
    app.use(agendamentos)
};

export default routes;
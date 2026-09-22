import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { obterQrCodeAtual } from "./services/whatsappClient.js";
import agendamentoRoutes from "./routes/agendamentoRoutes.js";
import servicoRoutes from "./routes/servicoRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());

app.use(express.static(path.resolve(__dirname, "../../frontend")));

// Rota para exibir o QR Code em imagem nítida na web
app.get("/admin/whatsapp-status", (req, res) => {
  const qr = obterQrCodeAtual();

  if (!qr) {
    return res.json({ conectado: true, qr: null });
  }

  res.json({ conectado: false, qr: qr });
});

app.use(agendamentoRoutes);
app.use(servicoRoutes);

export default app;
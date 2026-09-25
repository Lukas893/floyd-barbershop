import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import compression from "compression"; // 1. Import padrão ES Modules
import { obterQrCodeAtual } from "./services/whatsappClient.js";
import agendamentoRoutes from "./routes/agendamentoRoutes.js";
import servicoRoutes from "./routes/servicoRoutes.js";
import rateLimit from "express-rate-limit"

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Cria o limitador: máximo de 100 requisições a cada 15 minutos por IP
const limitador = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { erro: "Muitas requisições vindas deste dispositivo. Tente novamente em alguns minutos." }
});

app.use(limitador);

// Ativa compressão Gzip para todas as respostas
app.use(compression());
app.use(cors());
app.use(express.json());

// Servindo a pasta frontend com Cache de 1 dia para 4G/5G
app.use(express.static(path.resolve(__dirname, "../../frontend"), {
  maxAge: "1d",
  etag: true
}));

// Rota para exibir o QR Code em imagem nítida na web
app.get("/admin/whatsapp-status", (req, res) => {
  const qr = obterQrCodeAtual();

  if (!qr) {
    return res.json({ conectado: true, qr: null });
  }

  res.json({ conectado: false, qr: qr });
});

// Rota privada do Floyd:
app.get("/floyd-gestao", (req, res) => {
  res.sendFile(path.resolve(__dirname, "../../frontend/floyd-gestao.html"));
});

app.use(agendamentoRoutes);
app.use(servicoRoutes);

export default app;
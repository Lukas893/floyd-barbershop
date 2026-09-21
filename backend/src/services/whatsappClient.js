import makeWASocket, { useMultiFileAuthState, DisconnectReason } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import pino from "pino";
import path from "path";
import { fileURLToPath } from "url";

let sock = null;
let qrCodeAtual = null; // Guarda o QR Code na memória para a página /qr

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const authPath = path.resolve(__dirname, "../../auth_whatsapp");

export async function iniciarWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(authPath);

  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.end();
    } catch (_) {}
  }

  sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false
  });

  sock.ev.on("creds.update", saveCreds);

  // Evento de conexão do WhatsApp
  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    // 1. Quando o WhatsApp gera o QR Code:
    if (qr) {
      qrCodeAtual = qr; // Salva o QR Code na memória!
      console.log("\n📱 ESCANEIE O QR CODE ABAIXO OU ACESSE A PÁGINA /qr:\n");
      qrcode.generate(qr, { small: true });
    }

    // 2. Conexão aberta com sucesso:
    if (connection === "open") {
      qrCodeAtual = null; // Limpa da memória porque já conectou
      console.log("\n✅ [WhatsApp] Conectado com sucesso e pronto para disparar!\n");
    }

    // 3. Se desconectar, tenta reconectar sem loop infinito:
    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const deveReconectar = statusCode !== DisconnectReason.loggedOut;

      console.log(`⚠️ [WhatsApp] Conexão encerrada (código: ${statusCode}). Reconectar: ${deveReconectar}`);

      if (deveReconectar) {
        console.log("Tentando reconectar em 5 segundos...");
        setTimeout(() => {
          iniciarWhatsApp();
        }, 5000);
      } else {
        console.log("❌ [WhatsApp] Sessão desconectada no celular.");
      }
    }
  });
}

// Exporta o QR Code para a rota /qr do app.js
export function obterQrCodeAtual() {
  return qrCodeAtual;
}

// Envio de mensagem individual com detecção automática do 9º dígito
export async function enviarMensagemWhatsApp(numero, texto) {
  if (!sock) {
    console.error("❌ [WhatsApp] Cliente ainda não inicializado.");
    return false;
  }

  try {
    let numLimpo = String(numero).replace(/\D/g, "");

    if (!numLimpo.startsWith("55") && (numLimpo.length === 10 || numLimpo.length === 11)) {
      numLimpo = "55" + numLimpo;
    }

    let jidFinal = null;
    try {
      const checagem = await sock.onWhatsApp(numLimpo);
      if (checagem && checagem[0]?.exists) {
        jidFinal = checagem[0].jid;
      } else if (numLimpo.length === 13 && numLimpo.startsWith("55")) {
        const semNono = numLimpo.slice(0, 4) + numLimpo.slice(5);
        const checagemSem9 = await sock.onWhatsApp(semNono);
        if (checagemSem9 && checagemSem9[0]?.exists) {
          jidFinal = checagemSem9[0].jid;
        }
      }
    } catch (_) {}

    if (!jidFinal) {
      jidFinal = `${numLimpo}@s.whatsapp.net`;
    }

    await sock.sendMessage(jidFinal, { text: texto });
    console.log(`✅ [WhatsApp] Mensagem entregue para ${jidFinal}`);
    return true;
  } catch (erro) {
    console.error(`❌ [WhatsApp] Falha ao enviar para ${numero}:`, erro.message);
    return false;
  }
}
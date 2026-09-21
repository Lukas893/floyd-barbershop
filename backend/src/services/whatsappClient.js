import makeWASocket, { useMultiFileAuthState, DisconnectReason } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import pino from "pino";
import path from "path";
import { fileURLToPath } from "url";

let sock = null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Pasta onde a sessão conectada vai ficar salva
const authPath = path.resolve(__dirname, "../../auth_whatsapp");

export async function iniciarWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(authPath);

  // fecha qualquer conexão antiga que tenha ficado aberta
  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.end();
    } catch (_) {}
  }

  sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }), // Deixa o terminal limpo sem logs desnecessários
    printQRInTerminal: false
  });

  // Salve as credenciais para não precisar escanear novamente
  sock.ev.on("creds.update", saveCreds);

  // Evento de atualização de conexão
  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    // 1. Se gerar o QR Code, apenas se precisar autenticar
    if (qr) {
      console.log("\n📱 ESCANEIE O QR CODE ABAIXO COM O SEU WHATSAPP:\n");
      qrcode.generate(qr, { small: true });
    }

    // 2. Se a conexão abrir com sucesso
    if (connection === "open") {
      console.log("\n✅ [WhatsApp] Conectado e pronto para disparar mensagens!\n");
    }

    // 3. Se desconectar, tenta reconectar automaticamente
    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const deveReconectar = statusCode !== DisconnectReason.loggedOut;

      console.log(`⚠️ [WhatsApp] Conexão encerrada (código: ${statusCode}). Reconectar: ${deveReconectar}`);

      if (deveReconectar) {
        console.log("Tentando reconectar em 5 segundos...");
        setTimeout(() => {
          iniciarWhatsApp();
        }, 5000)
      } else {
        console.log("❌ [WhatsApp] Sessão desconectada permanentemente no celular.");      
      }
    }
  });
}

// Envio de mensagem individual
export async function enviarMensagemWhatsApp(numero, texto) {
  if (!sock) {
    console.error("❌ [WhatsApp] Cliente ainda não inicializado.");
    return false;
  }

  try {
    let numLimpo = String(numero).replace(/\D/g, "");

    // Garante DDI 55 do Brasil
    if (!numLimpo.startsWith("55") && (numLimpo.length === 10 || numLimpo.length === 11)) {
      numLimpo = "55" + numLimpo;
    }

    // 1. Consulta o WhatsApp para descobrir o JID real registrado no servidor
    let jidFinal = null;
    try {
      const checagem = await sock.onWhatsApp(numLimpo);
      if (checagem && checagem[0]?.exists) {
        jidFinal = checagem[0].jid;
      } else if (numLimpo.length === 13 && numLimpo.startsWith("55")) {
        // Se tem 9 dígitos, tenta no formato de 8 dígitos (sem o 9 depois do DDD)
        const semNono = numLimpo.slice(0, 4) + numLimpo.slice(5);
        const checagemSem9 = await sock.onWhatsApp(semNono);
        if (checagemSem9 && checagemSem9[0]?.exists) {
          jidFinal = checagemSem9[0].jid;
        }
      }
    } catch (_) {}

    // Se a consulta não retornar, usa o fallback padrão
    if (!jidFinal) {
      jidFinal = `${numLimpo}@s.whatsapp.net`;
    }

    console.log(`📤 Enviando para o WhatsApp real: ${jidFinal}`);
    await sock.sendMessage(jidFinal, { text: texto });
    console.log(`✅ [WhatsApp] Mensagem entregue com sucesso para ${jidFinal}!`);
    return true;
  } catch (erro) {
    console.error(`❌ [WhatsApp] Falha ao enviar para ${numero}:`, erro.message);
    return false;
  }
}
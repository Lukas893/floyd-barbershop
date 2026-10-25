import makeWASocket, { 
  DisconnectReason, 
  initAuthCreds, 
  BufferJSON, 
  proto 
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import pino from "pino";
import mongoose from "mongoose";

let sock = null;
let qrCodeAtual = null; // Guarda o QR Code na memória para o painel /qr
let whatsappConectado = false;

// =========================================================================
// ADAPTADOR: Salva e Lê as credenciais do WhatsApp direto no MongoDB Atlas
// =========================================================================
async function useMongoDBAuthState() {
  // Pega a coleção 'whatsapp_auth' direto da conexão ativa do Mongoose
  const colecao = mongoose.connection.collection("whatsapp_auth");

  const writeData = async (data, id) => {
    try {
      const informacao = JSON.stringify(data, BufferJSON.replacer);
      await colecao.updateOne(
        { _id: id },
        { $set: { data: informacao } },
        { upsert: true }
      );
    } catch (erro) {
      console.error("Erro ao gravar chave do WhatsApp no MongoDB:", erro.message);
    }
  };

  const readData = async (id) => {
    try {
      const doc = await colecao.findOne({ _id: id });
      if (doc && doc.data) {
        return JSON.parse(doc.data, BufferJSON.reviver);
      }
      return null;
    } catch (erro) {
      return null;
    }
  };

  const removeData = async (id) => {
    try {
      await colecao.deleteOne({ _id: id });
    } catch (erro) {}
  };

  // Carrega as credenciais salvas no MongoDB ou cria uma nova se for a 1ª vez
  const creds = (await readData("creds")) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === "app-state-sync-key" && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            })
          );
          return data;
        },
        set: async (data) => {
          const tasks = [];
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category][id];
              const key = `${category}-${id}`;
              tasks.push(value ? writeData(value, key) : removeData(key));
            }
          }
          await Promise.all(tasks);
        }
      }
    },
    saveCreds: () => writeData(creds, "creds")
  };
}

// =========================================================================
// INICIALIZAÇÃO DO WHATSAPP CONECTADO AO BANCO
// =========================================================================
export async function iniciarWhatsApp() {
  // Agora usa o MongoDB Atlas em vez da pasta local no disco!
  const { state, saveCreds } = await useMongoDBAuthState();

  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.end();
    } catch (_) {}
  }

  sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }), // Terminal limpo sem spam
    printQRInTerminal: false
  });

  // Salva automaticamente no MongoDB Atlas quando houver novas chaves
  sock.ev.on("creds.update", saveCreds);

  // Evento de atualização de conexão
  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // 1. Gera o QR Code e guarda na memória para o painel do Floyd
    if (qr) {
      whatsappConectado = false;
      qrCodeAtual = qr;
      console.log("\n📱 ESCANEIE O QR CODE NO PAINEL DO ADMIN:\n");
      qrcode.generate(qr, { small: true });
    }

    // 2. Conectou com sucesso:
    if (connection === "open") {
      whatsappConectado = true;
      qrCodeAtual = null; // Limpa o QR Code da memória
      console.log("\n✅ [WhatsApp] Sessão permanente ativa e conectada ao MongoDB Atlas!\n");
    }

    // 3. Se a conexão oscilar, aguarda 5 segundos e reconecta usando as chaves do banco:
    if (connection === "close") {
      whatsappConectado = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const deveReconectar = statusCode !== DisconnectReason.loggedOut;

      console.log(`⚠️ [WhatsApp] Conexão fechada (código: ${statusCode}). Reconectar: ${deveReconectar}`);

      if (deveReconectar) {
        console.log("Reconectando com a sessão salva no MongoDB Atlas em 5 segundos...");
        setTimeout(() => {
          iniciarWhatsApp();
        }, 5000);
      } else {
        console.log("❌ [WhatsApp] Desconectado no celular (Logged out). Limpando sessão antiga e gerando novo QR Code...");
        try {
          await mongoose.connection.collection("whatsapp_auth").deleteMany({});
        } catch (_) {}
        setTimeout(() => {
          iniciarWhatsApp();
        }, 3000);
      }
    }
  });
}

// Exporta o QR Code atual para a rota da tela do admin
export function obterQrCodeAtual() {
  return qrCodeAtual;
}

export function obterStatusWhatsApp() {
  return {
    conectado: whatsappConectado,
    qr: qrCodeAtual
  };
}

// Função de envio individual com resolução automática de 9º dígito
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
    console.log(`✅ [WhatsApp] Mensagem entregue com sucesso para ${jidFinal}`);
    return true;
  } catch (erro) {
    console.error(`❌ [WhatsApp] Falha ao enviar para ${numero}:`, erro.message);
    return false;
  }
}

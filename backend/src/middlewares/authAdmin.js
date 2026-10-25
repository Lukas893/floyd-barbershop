import crypto from "crypto";

const DURACAO_TOKEN_MS = 24 * 60 * 60 * 1000; // 24 horas

export function obterSenhaAdmin() {
  return (process.env.ADMIN_PASSWORD || "lucky2520880").trim();
}

function obterSegredoHmac() {
  return crypto
    .createHash("sha256")
    .update(`floyd-admin-secret:${obterSenhaAdmin()}`)
    .digest();
}

function comparacaoSegura(strA, strB) {
  const bufA = Buffer.from(String(strA || ""), "utf8");
  const bufB = Buffer.from(String(strB || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function gerarTokenAdmin() {
  const expiraEm = Date.now() + DURACAO_TOKEN_MS;
  const payload = String(expiraEm);
  const assinatura = crypto
    .createHmac("sha256", obterSegredoHmac())
    .update(payload)
    .digest("hex");
  return `${payload}.${assinatura}`;
}

export function validarTokenAdmin(tokenRecebido) {
  if (!tokenRecebido || typeof tokenRecebido !== "string") return false;
  const token = tokenRecebido.trim();
  if (!token) return false;

  // 1. Verifica se é um token assinado (expiraEm.assinatura)
  if (token.includes(".")) {
    const partes = token.split(".");
    if (partes.length === 2) {
      const [expiraStr, assinaturaRecebida] = partes;
      const expiraEm = Number(expiraStr);
      if (!Number.isNaN(expiraEm) && Date.now() <= expiraEm) {
        const assinaturaEsperada = crypto
          .createHmac("sha256", obterSegredoHmac())
          .update(expiraStr)
          .digest("hex");
        if (comparacaoSegura(assinaturaRecebida, assinaturaEsperada)) {
          return true;
        }
      }
    }
  }

  // 2. Fallback compatível: comparação em tempo constante com a senha configurada
  return comparacaoSegura(token, obterSenhaAdmin());
}

export function protegerAdmin(req, res, next) {
  const token = req.headers["x-admin-token"];
  if (validarTokenAdmin(token)) {
    return next();
  }
  return res.status(401).json({
    erro: "Acesso negado. Autentique-se novamente no painel administrativo."
  });
}

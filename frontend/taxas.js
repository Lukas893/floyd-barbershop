// Feriados Fixos (Nacionais e Municipais de Anápolis)
const FERIADOS_FIXOS_ANAPOLIS = {
  "01/01": "Confraternização Universal (Ano Novo)",
  "21/04": "Tiradentes",
  "01/05": "Dia do Trabalhador",
  "26/07": "Padroeira de Anápolis (Sant'Ana)",
  "31/07": "Aniversário de Anápolis",
  "07/09": "Independência do Brasil",
  "12/10": "Nossa Senhora Aparecida",
  "02/11": "Finados",
  "15/11": "Proclamação da República",
  "20/11": "Dia da Consciência Negra",
  "25/12": "Natal"
};

// Calcula feriados móveis daquele ano (Carnaval, Sexta-Feira Santa e Corpus Christi)
function obterFeriadosMoveis(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const L = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * L) / 451);
  const mesPascoa = Math.floor((h + L - 7 * m + 114) / 31);
  const diaPascoa = ((h + L - 7 * m + 114) % 31) + 1;
  const pascoa = new Date(ano, mesPascoa - 1, diaPascoa);

  const carnaval = new Date(pascoa.getTime() - 47 * 86400000);
  const sextaSanta = new Date(pascoa.getTime() - 2 * 86400000);
  const corpusChristi = new Date(pascoa.getTime() + 60 * 86400000);

  const fmt = (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

  return {
    [fmt(carnaval)]: "Carnaval",
    [fmt(sextaSanta)]: "Sexta-feira Santa",
    [fmt(corpusChristi)]: "Corpus Christi"
  };
}

// Verifica se a data é Domingo ou Feriado
function verificarDomingoOuFeriado(dataStr) {
  if (!dataStr) return { temTaxa: false, motivo: "" };

  let ano, mes, dia;
  if (dataStr.includes("/")) {
    [dia, mes, ano] = dataStr.split("/").map(Number);
  } else {
    [ano, mes, dia] = dataStr.split("-").map(Number);
  }

  const dataObj = new Date(ano, mes - 1, dia, 12, 0, 0);

  // 1. Domingo
  if (dataObj.getDay() === 0) {
    return { temTaxa: true, motivo: "Domingo" };
  }

  // 2. Feriados
  const diaMes = `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
  if (FERIADOS_FIXOS_ANAPOLIS[diaMes]) {
    return { temTaxa: true, motivo: `Feriado (${FERIADOS_FIXOS_ANAPOLIS[diaMes]})` };
  }

  const feriadosMoveis = obterFeriadosMoveis(ano);
  if (feriadosMoveis[diaMes]) {
    return { temTaxa: true, motivo: `Feriado (${feriadosMoveis[diaMes]})` };
  }

  return { temTaxa: false, motivo: "" };
}

// Atualiza o aviso visual na tela
function atualizarAvisoDomingo(dataInput) {
  const dataEscolhida = dataInput.value;
  const resultado = verificarDomingoOuFeriado(dataEscolhida);
  const aviso = document.getElementById("avisoTaxaEspecial");
  const motivoTexto = document.getElementById("motivoTaxaTexto");

  if (aviso) {
    if (resultado.temTaxa) {
      if (motivoTexto) motivoTexto.innerText = resultado.motivo;
      aviso.style.display = "flex";
    } else {
      aviso.style.display = "none";
    }
  }

  return resultado.temTaxa ? 1.20 : 1.0;
}

// CALCULA O PREÇO FINAL APLICANDO OS 20% DE DOMINGOS E FERIADOS
function calcularPrecoFinal(valorBase, dataStr) {
  let valor = Number(valorBase) || 0;
  let dataAlvo = dataStr;

  // Se não passou data como argumento, busca no campo da tela
  if (!dataAlvo) {
    const campo = document.getElementById("data-agendamento");
    if (campo) dataAlvo = campo.value;
  }

  // Verifica se é domingo ou feriado oficial de Anápolis
  const info = verificarDomingoOuFeriado(dataAlvo);
  const temTaxa = info.temTaxa;
  const taxa = temTaxa ? 1.20 : 1.0;
  const total = Number((valor * taxa).toFixed(2));

  return {
    ehDomingo: temTaxa,
    motivo: info.motivo,
    valorOriginal: valor,
    valorTotal: total
  };
}
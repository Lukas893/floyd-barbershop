const PERCENTUAL_DOMINGO = 0.20; 

// 1. Verifica com segurança se a data é um Domingo (0 = Domingo)
function verificarSeEhDomingo(dataStr) {
  if (!dataStr) return false;
  // Divide a data para não sofrer com fuso horário do navegador
  const partes = dataStr.includes("/") ? dataStr.split("/").reverse() : dataStr.split("-");
  const dataObj = new Date(partes[0], partes - 1, partes, 12, 0, 0);
  return dataObj.getDay() === 0;
}

// 2. Calcula o valor final aplicando a taxa se for domingo
function calcularPrecoFinal(valorBase, dataStr) {
  const ehDomingo = verificarSeEhDomingo(dataStr);
  const taxa = ehDomingo ? valorBase * PERCENTUAL_DOMINGO : 0;
  const valorTotal = valorBase + taxa;

  return {
    ehDomingo,
    taxa,
    valorTotal
  };
}

// 3. Exibe ou remove o aviso amarelo na tela do cliente
function atualizarAvisoDomingo(dataInput) {
  if (!dataInput) return;

  const avisoExistente = document.getElementById("aviso-domingo");
  const ehDomingo = verificarSeEhDomingo(dataInput.value);

  if (ehDomingo) {
    if (!avisoExistente) {
      const p = document.createElement("p");
      p.id = "aviso-domingo";
      p.style.color = "#f1c40f"; // Dourado
      p.style.fontSize = "0.85rem";
      p.style.fontWeight = "600";
      p.style.marginTop = "8px";
      p.innerHTML = "⚡ <em>Atendimento especial de Domingo (+20% sobre o valor dos serviços).</em>";
      dataInput.parentNode.appendChild(p);
    }
  } else if (avisoExistente) {
    avisoExistente.remove();
  }
}
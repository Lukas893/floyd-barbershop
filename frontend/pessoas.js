// Controle de Multiplas Pessoas
let qtdePessoas = 1;
const MAX_PESSOAS = 5;

let dadosPessoas = [
    {id: 1, nome: "Você", servicos: []}
];

let indicePessoaAtiva = 0;

const btnDiminuir = document.getElementById("btnDiminuirPessoas");
const btnAumentar = document.getElementById("btnAumentarPessoas");
const qtdTexto = document.getElementById("qtdPessoasTexto");
const rotuloPessoas = document.getElementById("rotuloPessoas");
const containerAbas = document.getElementById("container-abas-pessoas");
const containerNome = document.getElementById("container-nome-pessoa");
const inputNomePessoaAtual = document.getElementById("nome-pessoa-atual");

function sicronizarListaPessoas(){
    while (dadosPessoas.length < qtdePessoas){
        const num = dadosPessoas.length + 1;
        dadosPessoas.push({
            id: num,
            nome: `Cliente ${num}`,
            servicos: []
        });
    }

    while (dadosPessoas.length > qtdePessoas) {
        dadosPessoas.pop();
    }

    if (indicePessoaAtiva >= qtdePessoas) {
        indicePessoaAtiva = qtdePessoas - 1;
    }
}

function renderizarAbasPessoas(){
    if (!containerAbas || !containerNome) return;

    if (qtdePessoas <= 1) {
        containerAbas.style.display = "none";
        containerNome.style.display = "none";
        return;
    }

    containerAbas.style.display = "flex";
    containerNome.style.display = "block";
    containerAbas.innerHTML = "";

    dadosPessoas.forEach((pessoa, index) => {
        const btnAba = document.createElement("button");
        btnAba.type = "button";
        btnAba.className = `btn-aba-pessoa ${index === indicePessoaAtiva ? "ativa" : ""}`;
        btnAba.innerHTML = `<span>${pessoa.nome || `Cliente ${index + 1}`}</span>`;

        btnAba.addEventListener("click", () => {
            trocarPessoaAtiva(index);
        });

        containerAbas.appendChild(btnAba);
    });

    inputNomePessoaAtual.value = dadosPessoas[indicePessoaAtiva].nome === "Você" ? "" : dadosPessoas[indicePessoaAtiva].nome;
}

function trocarPessoaAtiva(novoIndex) {
    indicePessoaAtiva = novoIndex;

    const inputAcompanhante = document.getElementById("nome-pessoa-atual");
    const spanErro = document.getElementById("erro-nome-pessoa");
    if (inputAcompanhante) inputAcompanhante.classList.remove("campo-invalido");
    if (spanErro) spanErro.textContent = "";

    renderizarAbasPessoas();
    atualizarSelecaoVisualServicos();
}

function atualizarSelecaoVisualServicos() {
    const servicosDaPessoa = dadosPessoas[indicePessoaAtiva].servicos;

    document.querySelectorAll(".card-servico").forEach(card => {
        const id = card.dataset.id;
        if (id && servicosDaPessoa.includes(id)) {
            card.classList.add("selecionado");
        } else {
            card.classList.remove("selecionado");
        }
    });

    if (typeof atualizarTextosBotoesServico === "function") {
        atualizarTextosBotoesServico();
    }
}

if (inputNomePessoaAtual) {
    inputNomePessoaAtual.addEventListener("input", (e) => {
        const novoNome = e.target.value.trim();
        dadosPessoas[indicePessoaAtiva].nome = novoNome || (indicePessoaAtiva === 0 ? "Você" : `Cliente ${indicePessoaAtiva + 1}`);

        const abas = containerAbas.querySelectorAll(".btn-aba-pessoa span");
        if (abas[indicePessoaAtiva]) {
          abas[indicePessoaAtiva].textContent = dadosPessoas[indicePessoaAtiva].nome;
        }
    });
}

function atualizarInterfaceContador(){
    if (!qtdTexto || !rotuloPessoas) return;

    qtdTexto.textContent = qtdePessoas;
    rotuloPessoas.textContent = qtdePessoas === 1 ? "Pessoa" : "Pessoas";

    btnDiminuir.disabled = (qtdePessoas <= 1);
    btnAumentar.disabled = (qtdePessoas >= MAX_PESSOAS);
}

if (btnAumentar) {
  btnAumentar.addEventListener("click", () => {
    if (qtdePessoas < MAX_PESSOAS) {
      qtdePessoas++;
      sicronizarListaPessoas();
      atualizarInterfaceContador();
      renderizarAbasPessoas();
      if (typeof atualizarBarraResumoSelecao === "function") atualizarBarraResumoSelecao();
    }
  });
}

if (btnDiminuir) {
  btnDiminuir.addEventListener("click", () => {
    if (qtdePessoas > 1) {
      qtdePessoas--;
      sicronizarListaPessoas();       
      atualizarInterfaceContador();
      renderizarAbasPessoas();
      atualizarSelecaoVisualServicos();
      if (typeof atualizarBarraResumoSelecao === "function") atualizarBarraResumoSelecao();
    }
  });
}

function obterDadosPessoas(){
    return dadosPessoas;
}

function alternarServicoPessoaAtiva(idServico) {
    const pessoa = dadosPessoas[indicePessoaAtiva];
    if (!pessoa) return;

    if (pessoa.servicos.includes(idServico)) {
        pessoa.servicos = pessoa.servicos.filter(id => id !== idServico);
    } else {
        pessoa.servicos.push(idServico);
    }
}

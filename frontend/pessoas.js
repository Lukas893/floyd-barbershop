// Controle de Multiplas Pessoas
let qtdePessoas = 1;
const MAX_PESSOAS = 5;

// Estrutura em memoria de cada pessoa
let dadosPessoas = [
    {id: 1, nome: "Você", servicos: []}
];

let indicePessoaAtiva = 0;

// Elementos do HTML
const btnDiminuir = document.getElementById("btnDiminuirPessoas");
const btnAumentar = document.getElementById("btnAumentarPessoas");
const qtdTexto = document.getElementById("qtdPessoasTexto");
const rotuloPessoas = document.getElementById("rotuloPessoas");
const containerAbas = document.getElementById("container-abas-pessoas");
const containerNome = document.getElementById("container-nome-pessoa");
const inputNomePessoaAtual = document.getElementById("nome-pessoa-atual");

// SINCRONIZAÇÃO BLINDADA: Garante que existam exatamente 'qtdePessoas' na lista
function sicronizarListaPessoas(){
    // Se faltam pessoas na lista, adiciona em ordem sequencial
    while (dadosPessoas.length < qtdePessoas){
        const num = dadosPessoas.length + 1;
        dadosPessoas.push({
            id: num,
            nome: `Pessoa ${num}`,
            servicos: []
        });
    }

    // Se tem mais pessoas do que o contador, remove os que sobraram
    while (dadosPessoas.length > qtdePessoas) {
        dadosPessoas.pop();
    }

    // Se a pessoa ativa que estava aberta foi removida, volta para a última válida
    if (indicePessoaAtiva >= qtdePessoas) {
        indicePessoaAtiva = qtdePessoas - 1;
    }
}

// Atualiza as abas e os botões na tela
function renderizarAbasPessoas(){
    if (!containerAbas || !containerNome) return;

    // Se for apenas 1 pessoa, esconde as abas e o campo de nome
    if (qtdePessoas <= 1) {
        containerAbas.style.display = "none";
        containerNome.style.display = "none";
        return;
    }

    // Se for 2 ou mais pessoas, exibe as abas e o campo
    containerAbas.style.display = "flex";
    containerNome.style.display = "block";
    containerAbas.innerHTML = "";

    // Cria um botão de aba para cada pessoa
    dadosPessoas.forEach((pessoa, index) => {
        const btnAba = document.createElement("button");
        btnAba.type = "button";
        btnAba.className = `btn-aba-pessoa ${index === indicePessoaAtiva ? "ativa" : ""}`;
        btnAba.innerHTML = `👤 <span>${pessoa.nome || `Pessoa ${index + 1}`}</span>`;

        // Ao clicar na aba, troca para essa pessoa
        btnAba.addEventListener("click", () => {
            trocarPessoaAtiva(index);
        });

        containerAbas.appendChild(btnAba);
    });

    // Atualiza o input com o nome de pessoa atualmente selecionada
    inputNomePessoaAtual.value = dadosPessoas[indicePessoaAtiva].nome === "Você" ? "" : dadosPessoas[indicePessoaAtiva].nome;
}

function trocarPessoaAtiva(novoIndex) {
    indicePessoaAtiva = novoIndex;

    // limpa o aviso de erro na aba anterior
    const inputAcompanhante = document.getElementById("nome-pessoa-atual");
    const spanErro = document.getElementById("erro-nome-pessoa");
    if (inputAcompanhante) inputAcompanhante.classList.remove("campo-invalido");
    if (spanErro) spanErro.textContent = "";

    renderizarAbasPessoas();
    atualizarSelecaoVisualServicos();
}

function atualizarSelecaoVisualServicos() {
    const servicosDaPessoa = dadosPessoas[indicePessoaAtiva].servicos;

    // Percorra todos os cards da tela e so marca os que essa pessoa escolheu
    document.querySelectorAll(".card-servico").forEach(card => {
        // buscar o ID do card
        const id = card.dataset.id;
        if (id && servicosDaPessoa.includes(id)) {
            card.classList.add("selecionado");
        } else {
            card.classList.remove("selecionado");
        }
    });
}

if (inputNomePessoaAtual) {
    inputNomePessoaAtual.addEventListener("input", (e) => {
        const novoNome = e.target.value.trim();
        dadosPessoas[indicePessoaAtiva].nome = novoNome || (indicePessoaAtiva === 0 ? "Você" : `Pessoa ${indicePessoaAtiva + 1}`);

        // Atualiza o texto na aba correspondente
    const abas = containerAbas.querySelectorAll(".btn-aba-pessoa span");
    if (abas[indicePessoaAtiva]) {
      abas[indicePessoaAtiva].textContent = dadosPessoas[indicePessoaAtiva].nome;
    }
  });
}

// Atualiza os numeros e o texto (Pessoas / Pessoas) na tela
function atualizarInterfaceContador(){
    if (!qtdTexto || !rotuloPessoas) return;

    qtdTexto.textContent = qtdePessoas;
    rotuloPessoas.textContent = qtdePessoas === 1 ? "Pessoa" : "Pessoas";

    btnDiminuir.disabled = (qtdePessoas <= 1);
    btnAumentar.disabled = (qtdePessoas >= MAX_PESSOAS);
}


// Contador: Botão [+]
if (btnAumentar) {
  btnAumentar.addEventListener("click", () => {
    if (qtdePessoas < MAX_PESSOAS) {
      qtdePessoas++;
      sicronizarListaPessoas();
      atualizarInterfaceContador();
      renderizarAbasPessoas();
        }
    });
}

// Contador: Botão [-]
if (btnDiminuir) {
  btnDiminuir.addEventListener("click", () => {
    if (qtdePessoas > 1) {
      qtdePessoas--;
      sicronizarListaPessoas();       
      atualizarInterfaceContador();
      renderizarAbasPessoas();
      atualizarSelecaoVisualServicos();
    }
    })
}

// Função auxiliar para outros scripts consultores quantas pessoas foram escolhidas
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
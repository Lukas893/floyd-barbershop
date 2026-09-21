// =========================================================
// GERENCIADOR DE DADOS LOCAIS DO CLIENTE (Floyd barbershop)
// =========================================================

const CHAVE_STORAGE = "Floyd_cliente";

function salvarDadosCliente({ nome, telefone, email }) {
    try {
        const dados = {
            nome: nome || "",
            telefone: telefone || "",
            email: email || ""
        };

        localStorage.setItem(CHAVE_STORAGE, JSON.stringify(dados));
    } catch (erro) {
        console.error("Falha ao salvar dados no localStorage:", erro);
    }
}

// Lê os dados salvos e preenche os campos automaticamente
function carregarDadosCliente (){
    try {
        const salvo = localStorage.getItem(CHAVE_STORAGE);
        if (!salvo) return null;

        const cliente = JSON.parse(salvo);
        const inputNome = document.getElementById("nome");
        const inputTelefone = document.getElementById("telefone");
        const inputEmail = document.getElementById("email");

        // Preencha os campos na tela se eles existirem

        if (inputNome && cliente.nome) inputNome.value = cliente.nome;
        if (inputTelefone && cliente.telefone) {
            inputTelefone.value = cliente.telefone;
            inputTelefone.dispatchEvent(new Event("input"));
        }
        if (inputEmail && cliente.email) inputEmail.value = cliente.email;

        return cliente;
    } catch (erro) {
        console.error("Falha ao ler dados do localStorage:", erro);
        return null;
    }
}

// Caso o cliente queira limpar os dados salvos
function limparDadosCliente() {
    localStorage.removeItem(CHAVE_STORAGE);
}
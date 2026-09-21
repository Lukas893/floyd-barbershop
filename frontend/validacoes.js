function validarNome(nome) {
    const nomeLimpo = nome.trim();
    const apenasLetrasEAcentos = /^[a-zA-ZáàâãéèêíïóôõöúçñÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ\s]+$/;

    // Contem números ou numeros proibidos
    if (!apenasLetrasEAcentos.test(nomeLimpo)) {
        return{ valido: false, motivo: "O nome não pode conter números ou símbolos (@, $, %, etc.)." };      
    }

    // O cliente digitou ao menos nome e sobrenome?
    const partes = nomeLimpo.split(" ").filter(p => p.length > 0);
    if (partes.length < 2) {
        return { valido: false, motivo: "Por favor, digite seu nome completo (nome e sobrenome)." };        
    }

    return { valido: true }
}

function validarTelefone(telefone) {
    const numeros = telefone.replace(/\D/g, "");

    // verificar se tem 11 ou 10 numeros no whatsApp
    if(numeros.length !== 10 && numeros.length !== 11) {
        return { valido: false, motivo: "O telefone deve conter DDD e o número completo." }
    }

    // pega os dois primeiros digitos DDD
    const ddd = parseInt(numeros.substring(0, 2), 10);
    // verificar se o ddd e e valido
    if (ddd < 11 || ddd > 99) {
        return { valido: false, motivo: "O DDD informado não é válido." };
    }

    return{ valido: true }
}

function validarEmail(email) {
    const emailLimpo = email.trim();

    if (!emailLimpo) {
        return { valido: true };
    }

    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!regexEmail.test(emailLimpo)) {
        return { valido: false, motivo: "Por favor, informe um endereço de e-mail válido (ex: nome@gmail.com)." }
    }

    return { valido: true }
}

function aplicarMascaraTelefone(inputElement) {
    if (!inputElement) return;
    inputElement.addEventListener("input", (e) => {
        let v = e.target.value.replace(/\D/g, "");
        if (v.length > 11) v = v.substring(0, 11);

        if (v.length > 10) {
            e.target.value = `(${v.substring(0, 2)}) ${v.substring(2,7)}-${v.substring(7)}`;
        } else if (v.length > 6) {
            e.target.value = `(${v.substring(0, 2)}) ${v.substring(2,6)}-${v.substring(6)}`;         
        } else if (v.length > 2) {
            e.target.value = `(${v.substring(0, 2)}) ${v.substring(2)}`;
        } else if (v.length > 0) {
            e.target.value = `(${v})`
        }
    })
}

function aplicarValidacaoEmTempoReal(){
    const inputResponsavel = document.getElementById("nome");
    const inputAcompanhante = document.getElementById("nome-pessoa-atual")
    const inputTelefone = document.getElementById("telefone");
    const inputEmail = document.getElementById("email");

    // Validação do nome do responsavel
    if (inputResponsavel){
        inputResponsavel.addEventListener("blur", () => {
            const spanErro = document.getElementById("erro-nome");
            if (!inputResponsavel.value.trim()) return;

            const res = validarNome(inputResponsavel.value);
            if (!res.valido) {
                inputResponsavel.classList.add("campo-invalido");
                if (spanErro) spanErro.textContent = "❌ " + res.motivo;
            } else {
                inputResponsavel.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });

        inputResponsavel.addEventListener("input", () => {
            const spanErro = document.getElementById("erro-nome");
            const res = validarNome(inputResponsavel.value);
            if (res.valido) {
                inputResponsavel.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });
    } 

    // Validação do Nome ao sair do campo
    if (inputAcompanhante){
        inputAcompanhante.addEventListener("blur", () => {
            const spanErro = document.getElementById("erro-nome-pessoa");
            if (!inputAcompanhante.value.trim()) return;

            const res = validarNome(inputAcompanhante.value);
            if (!res.valido) {
                inputAcompanhante.classList.add("campo-invalido");
                if (spanErro) spanErro.textContent = "❌ " + res.motivo;
            } else {
                inputAcompanhante.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });

        inputAcompanhante.addEventListener("input", () => {
            const spanErro = document.getElementById("erro-nome-pessoa");
            const res = validarNome(inputAcompanhante.value);
            if (res.valido) {
                inputAcompanhante.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });
    }
    
    // Validação do WhatsApp / Telefone 
    if (inputTelefone) {
        inputTelefone.addEventListener("blur", () => {
            const spanErro = document.getElementById("erro-telefone");
            if (!inputTelefone.value.trim()) return;
            
            const res = validarTelefone(inputTelefone.value);
            if (!res.valido) {
                inputTelefone.classList.add("campo-invalido");
                if (spanErro) spanErro.textContent = "❌ " + res.motivo;
            } else {
                inputTelefone.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });

        inputTelefone.addEventListener("input", () => {
            const spanErro = document.getElementById("erro-telefone");
            const res = validarTelefone(inputTelefone.value);
            if (res.valido) {
                inputTelefone.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });
    }
    
    // Validação do E-mail 
    if (inputEmail) {
        inputEmail.addEventListener("blur", () => {
            const spanErro = document.getElementById("erro-email");
            if (!inputEmail.value.trim()) return;
            
            const res = validarEmail(inputEmail.value);
            if (!res.valido) {
                inputEmail.classList.add("campo-invalido");
                if (spanErro) spanErro.textContent = "❌ " + res.motivo;
            } else {
                inputEmail.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });

        inputEmail.addEventListener("input", () => {
            const spanErro = document.getElementById("erro-email");
            const res = validarEmail(inputEmail.value);
            if (res.valido) {
                inputEmail.classList.remove("campo-invalido");
                if (spanErro) spanErro.textContent = "";
            }
        });
    }  
}

function formatarDataBr(dataISO){
    if (!dataISO) return "";
    const [ano, mes, dia] = dataISO.split("-");
    return `${dia}/${mes}/${ano}`;
}

aplicarValidacaoEmTempoReal();
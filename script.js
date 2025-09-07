import { signIn, signUp, signOut, signInWithGoogle, salvarConversao, obterHistoricoConversoes, obterTaxas } from './supabase.js';
import { supabase } from './supabase.js';

// Estado da Aplicação
let currentUser = null;
let isLoginMode = true;
let isLoading = false;

// Seletores de Elementos do DOM
const elements = {
    body: document.body,
    bancoSelect: document.getElementById('banco'),
    valorDolarInput: document.getElementById('valorDolar'),
    titulo: document.getElementById('titulo-calculadora'),
    calcularBtn: document.getElementById('calcularBtn'),
    valorKwanzaOutput: document.getElementById('valorKwanza'),
    valorDescontadoOutput: document.getElementById('valorDescontado'),
    // Elementos de autenticação
    authContainer: document.getElementById('authContainer'),
    mainContainer: document.getElementById('mainContainer'),
    authTabs: document.querySelectorAll('.auth-tab'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),
    logoutBtn: document.getElementById('logoutBtn'),
    emailInput: document.getElementById('email'),
    passwordInput: document.getElementById('password'),
    authError: document.getElementById('authError'),
    historicoContainer: document.getElementById('historicoContainer'),
    historicoLista: document.getElementById('historicoLista'),
    userEmail: document.getElementById('userEmail'),
    googleLoginBtn: document.getElementById('googleLoginBtn')
};

// Configurações da Aplicação (Taxas e Custos)
const config = {
    taxaAcrescimo: 0.0228,
    custosPorBanco: {
        BFA: 1100.00,
        BCI: 1090.50,
        BAI: 1073.09
    }
};

// --- FUNÇÕES AUXILIARES ---

/**
 * Formata um número para o padrão de moeda (ex: 1234.56 -> "1.234,56").
 * @param {number} numero O número a ser formatado.
 * @returns {string} O número formatado como string.
 */
const formatarMoeda = (numero) => {
    let n = numero.toFixed(2);
    let partes = n.split('.');
    let inteiro = partes[0];
    let decimal = partes[1];
    inteiro = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return inteiro + "," + decimal;
}
/**
 * Formata o valor de um campo de input em tempo real para o formato de moeda.
 * @param {HTMLInputElement} input O elemento de input.
 */
const formatarInput = (input) => {
    let valor = input.value.replace(/\D/g, ''); // Remove tudo que não for dígito
    
    if (valor === '') {
        input.value = '';
        return;
    }
    valor = (parseInt(valor, 10) / 100).toFixed(2).toString(); // Trata como centavos
    
    let partes = valor.split('.');
    let inteiro = partes[0];
    let decimal = partes.length > 1 ? ',' + partes[1] : '';
    
    inteiro = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    
    input.value = inteiro + decimal;
}

/**
 * Valida o input e habilita/desabilita o botão de calcular.
 */
const validarInput = () => {
    const valor = elements.valorDolarInput.value;
    // Converte o valor formatado de volta para um número para verificação
    const valorNumerico = parseFloat(valor.replace(/\./g, '').replace(',', '.'));

    // Habilita o botão apenas se o valor for um número maior que zero
    elements.calcularBtn.disabled = isNaN(valorNumerico) || valorNumerico <= 0;
}


// --- LÓGICA PRINCIPAL DA APLICAÇÃO ---

/**
 * Altera o tema da aplicação com base no banco selecionado, com animações.
 */
const mudarTema = () => {
    const bancoSelecionado = elements.bancoSelect.value;

    // 1. Adiciona a classe para iniciar a animação de "fade out"
    elements.titulo.classList.add('titulo-animando');

    // 2. Espera a animação de saída terminar para trocar o tema e iniciar a de "fade in"
    setTimeout(() => {
        elements.body.className = ''; // Limpa temas antigos
        elements.body.classList.add(`theme-${bancoSelecionado.toLowerCase()}`);
        // 3. Remove a classe para o título reaparecer suavemente
        elements.titulo.classList.remove('titulo-animando');
    }, 200); // Metade do tempo da transição de opacidade (0.4s -> 400ms)
}

function calcularValorTotalBanco(valorUSD, banco) {
    // Custos reais por dólar para cada banco
    const custosPorBanco = {
        BAI: 1073.09,
        BFA: 1100.00,
        BCI: 1090.50
    };
    const taxaCambio = custosPorBanco[banco] || custosPorBanco.BAI;
    // Valor bruto em Kwanzas
    const valorBrutoAOA = valorUSD * taxaCambio;
    // Taxa extra (2,28%)
    const taxaExtra = 0.0228;
    const valorTotalDescontado = valorBrutoAOA * (1 + taxaExtra);
    return {
        valorBrutoAOA,
        valorTotalDescontado
    };
}

function calcular() {
    let valorDolarString = elements.valorDolarInput.value;
    valorDolarString = valorDolarString.replace(/\./g, '').replace(',', '.');
    const valorUSD = parseFloat(valorDolarString);
    const bancoSelecionado = elements.bancoSelect.value;
    if (isNaN(valorUSD) || valorUSD <= 0) {
        elements.valorKwanzaOutput.textContent = "Por favor, insira um valor válido.";
        elements.valorDescontadoOutput.textContent = "0,00 AOA";
        return;
    }
    const resultado = calcularValorTotalBanco(valorUSD, bancoSelecionado);
    elements.valorKwanzaOutput.textContent = formatarMoeda(resultado.valorBrutoAOA) + " AOA";
    elements.valorDescontadoOutput.textContent = formatarMoeda(resultado.valorTotalDescontado) + " AOA";
}

// --- FUNÇÕES DE AUTENTICAÇÃO ---

async function handleGoogleLogin(event) {
    event.preventDefault();
    if (isLoading) return;

    try {
        isLoading = true;
        elements.googleLoginBtn.disabled = true;
        elements.authError.textContent = '';
        
        const { data, error } = await signInWithGoogle();
        
        if (error) {
            throw error;
        }

        if (data.user) {
            currentUser = data.user;
            elements.userEmail.textContent = currentUser.email;
            showMainContainer();
            await carregarHistorico();
        }
    } catch (error) {
        console.error('Erro no login com Google:', error);
        elements.authError.textContent = 'Erro ao fazer login com Google: ' + error.message;
    } finally {
        isLoading = false;
        elements.googleLoginBtn.disabled = false;
    }
}

async function handleAuth(event) {
    event.preventDefault();
    const email = elements.emailInput.value;
    const password = elements.passwordInput.value;

    try {
        elements.authError.textContent = '';
        elements.authSubmitBtn.disabled = true;

        let result;
        if (isLoginMode) {
            result = await signIn(email, password);
        } else {
            result = await signUp(email, password);
        }

        if (result.error) {
            throw result.error;
        }

        if (!isLoginMode) {
            // Criar perfil do usuário após registro
            const { error: profileError } = await supabase
                .from('profiles')
                .insert([
                    {
                        id: result.data.user.id,
                        email: email,
                        role: 'user'
                    }
                ]);

            if (profileError) throw profileError;
            alert('Conta criada com sucesso! Por favor, faça login.');
            toggleAuthMode();
            return;
        }

        currentUser = result.data.user;
        elements.userEmail.textContent = currentUser.email;
        showMainContainer();
        await carregarHistorico();
    } catch (error) {
        elements.authError.textContent = error.message;
    } finally {
        elements.authSubmitBtn.disabled = false;
    }
}

async function handleLogout() {
    const { error } = await signOut();
    if (error) {
        alert('Erro ao fazer logout: ' + error.message);
        return;
    }
    currentUser = null;
    showAuthContainer();
}

function toggleAuthMode() {
    isLoginMode = !isLoginMode;
    elements.authSubmitBtn.textContent = isLoginMode ? 'Entrar' : 'Registrar';
    elements.authError.textContent = '';
    elements.authTabs.forEach(tab => {
        tab.classList.toggle('active', 
            (tab.dataset.tab === 'login' && isLoginMode) || 
            (tab.dataset.tab === 'register' && !isLoginMode)
        );
    });
}

// --- FUNÇÕES DE INTERFACE ---

function showMainContainer() {
    elements.authContainer.style.display = 'none';
    elements.mainContainer.style.display = 'block'; // ou 'flex', 'grid', etc.
}

function showAuthContainer() {
    elements.authContainer.style.display = 'block';
    elements.mainContainer.style.display = 'none';
}

async function carregarHistorico() {
    const { data: conversoes, error } = await obterHistoricoConversoes();
    
    if (error) {
        console.error('Erro ao carregar histórico:', error);
        return;
    }

    elements.historicoLista.innerHTML = conversoes
        .map(conv => `
            <div class="historico-item">
                <p>Data: ${new Date(conv.data_conversao).toLocaleString()}</p>
                <p>Banco: ${conv.banco}</p>
                <p>USD: ${formatarMoeda(conv.valor_usd)}</p>
                <p>AOA: ${formatarMoeda(conv.valor_aoa)}</p>
                <p>Total: ${formatarMoeda(conv.valor_total)}</p>
            </div>
        `)
        .join('');
}

// --- INICIALIZAÇÃO ---
document.addEventListener('DOMContentLoaded', () => {
    mudarTema(); // Aplica o tema inicial
    validarInput();

    elements.bancoSelect.addEventListener('change', mudarTema);
    elements.valorDolarInput.addEventListener('input', (e) => {
        formatarInput(e.target);
        validarInput();
    });
    elements.calcularBtn.addEventListener('click', calcular);
});

document.addEventListener('DOMContentLoaded', async () => {
    // Verifica se há usuário logado
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        currentUser = user;
        elements.userEmail.textContent = user.email;
        showMainContainer();
        await carregarHistorico();
    } else {
        showAuthContainer();
    }

    // Aplica o tema inicial e validações
    mudarTema();
    validarInput();

    // Event listeners
    elements.bancoSelect.addEventListener('change', mudarTema);
    elements.valorDolarInput.addEventListener('input', (e) => {
        formatarInput(e.target);
        validarInput();
    });
    elements.calcularBtn.addEventListener('click', calcular);
    elements.logoutBtn.addEventListener('click', handleLogout);
    document.querySelector('.auth-form').addEventListener('submit', handleAuth);
    elements.googleLoginBtn.addEventListener('click', handleGoogleLogin);
    elements.authTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            toggleAuthMode();
        });
    });
});
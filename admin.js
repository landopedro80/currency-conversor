import { supabase } from './supabase.js';

// Elementos do DOM
const elements = {
    logoutBtn: document.getElementById('logoutBtn'),
    bancoSelect: document.getElementById('bancoSelect'),
    taxaCompra: document.getElementById('taxaCompra'),
    taxaAcrescimo: document.getElementById('taxaAcrescimo'),
    atualizarTaxasBtn: document.getElementById('atualizarTaxasBtn'),
    dataInicio: document.getElementById('dataInicio'),
    dataFim: document.getElementById('dataFim'),
    filtroBanco: document.getElementById('filtroBanco'),
    filtrarBtn: document.getElementById('filtrarBtn'),
    historicoAdmin: document.getElementById('historicoAdmin'),
    listaUsuarios: document.getElementById('listaUsuarios')
};

// Verificar se o usuário é admin
async function verificarAdmin() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

    if (!profile || profile.role !== 'admin') {
        window.location.href = 'index.html';
    }
}

// Carregar taxas atuais
async function carregarTaxas() {
    const { data: taxas, error } = await supabase
        .from('taxas_bancos')
        .select('*')
        .eq('banco', elements.bancoSelect.value)
        .single();

    if (!error && taxas) {
        elements.taxaCompra.value = taxas.taxa_compra;
        elements.taxaAcrescimo.value = taxas.taxa_acrescimo;
    }
}

// Atualizar taxas
async function atualizarTaxas() {
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase
        .from('taxas_bancos')
        .upsert({
            banco: elements.bancoSelect.value,
            taxa_compra: parseFloat(elements.taxaCompra.value),
            taxa_acrescimo: parseFloat(elements.taxaAcrescimo.value),
            atualizado_por: user.id
        });

    if (error) {
        alert('Erro ao atualizar taxas: ' + error.message);
    } else {
        alert('Taxas atualizadas com sucesso!');
    }
}

// Carregar histórico de conversões
async function carregarHistorico() {
    let query = supabase
        .from('conversoes')
        .select(`
            *,
            profiles(email)
        `)
        .order('data_conversao', { ascending: false });

    if (elements.dataInicio.value) {
        query = query.gte('data_conversao', elements.dataInicio.value);
    }
    if (elements.dataFim.value) {
        query = query.lte('data_conversao', elements.dataFim.value);
    }
    if (elements.filtroBanco.value) {
        query = query.eq('banco', elements.filtroBanco.value);
    }

    const { data: conversoes, error } = await query;

    if (error) {
        alert('Erro ao carregar histórico: ' + error.message);
        return;
    }

    elements.historicoAdmin.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Usuário</th>
                    <th>Banco</th>
                    <th>USD</th>
                    <th>AOA</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                ${conversoes.map(conv => `
                    <tr>
                        <td>${new Date(conv.data_conversao).toLocaleString()}</td>
                        <td>${conv.profiles?.email || 'N/A'}</td>
                        <td>${conv.banco}</td>
                        <td>${conv.valor_usd.toFixed(2)}</td>
                        <td>${conv.valor_aoa.toFixed(2)}</td>
                        <td>${conv.valor_total.toFixed(2)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Carregar lista de usuários
async function carregarUsuarios() {
    const { data: usuarios, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        alert('Erro ao carregar usuários: ' + error.message);
        return;
    }

    elements.listaUsuarios.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Email</th>
                    <th>Função</th>
                    <th>Criado em</th>
                    <th>Ações</th>
                </tr>
            </thead>
            <tbody>
                ${usuarios.map(user => `
                    <tr>
                        <td>${user.email}</td>
                        <td>${user.role}</td>
                        <td>${new Date(user.created_at).toLocaleString()}</td>
                        <td>
                            <button class="admin-btn" onclick="alterarRole('${user.id}', '${user.role === 'admin' ? 'user' : 'admin'}')">
                                ${user.role === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Alterar role do usuário
async function alterarRole(userId, novaRole) {
    const { error } = await supabase
        .from('profiles')
        .update({ role: novaRole })
        .eq('id', userId);

    if (error) {
        alert('Erro ao alterar função do usuário: ' + error.message);
    } else {
        carregarUsuarios();
    }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', async () => {
    await verificarAdmin();
    
    elements.logoutBtn.addEventListener('click', async () => {
        await supabase.auth.signOut();
        window.location.href = 'index.html';
    });

    elements.bancoSelect.addEventListener('change', carregarTaxas);
    elements.atualizarTaxasBtn.addEventListener('click', atualizarTaxas);
    elements.filtrarBtn.addEventListener('click', carregarHistorico);

    // Carregar dados iniciais
    await Promise.all([
        carregarTaxas(),
        carregarHistorico(),
        carregarUsuarios()
    ]);
});

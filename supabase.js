import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://quxbjwlixbznufjpcurc.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF1eGJqd2xpeGJ6bnVmanBjdXJjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTcxODg1MzUsImV4cCI6MjA3Mjc2NDUzNX0.GjdDld3GX71leXsXi7ipKB_80ArLU99C1_eNlX84FC8'

export const supabase = createClient(supabaseUrl, supabaseKey)

// Funções de autenticação
export async function signUp(email, password) {
    const { data, error } = await supabase.auth.signUp({
        email,
        password
    })
    return { data, error }
}

export async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    })
    return { data, error }
}

export async function signInWithGoogle() {
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
            queryParams: {
                client_id: '256956888928-hhrm4n4i9t5f8tt99d7pif1iiqvp25sd.apps.googleusercontent.com'
            }
        }
    })
    return { data, error }
}

export async function signOut() {
    const { error } = await supabase.auth.signOut()
    return { error }
}

// Funções para operações com conversões
export async function salvarConversao(valorUSD, valorAOA, banco, valorTotal) {
    const { data, error } = await supabase
        .from('conversoes')
        .insert([{
            valor_usd: valorUSD,
            valor_aoa: valorAOA,
            banco: banco,
            valor_total: valorTotal,
            data_conversao: new Date().toISOString()
        }])
    return { data, error }
}

export async function obterHistoricoConversoes() {
    const { data, error } = await supabase
        .from('conversoes')
        .select('*')
        .order('data_conversao', { ascending: false })
    return { data, error }
}

// Função para obter taxas atualizadas
// Função para salvar/atualizar taxa de câmbio BAI
export async function salvarTaxaCambioBAI(novaTaxa) {
    // Tenta atualizar se já existe, senão insere
    const { data, error } = await supabase
        .from('taxas_cambio')
        .upsert([
            {
                banco: 'BAI',
                taxa: novaTaxa,
                atualizado_em: new Date().toISOString()
            }
        ], { onConflict: ['banco'] })
    return { data, error }
}
export async function obterTaxas() {
    const { data, error } = await supabase
        .from('taxas_bancos')
        .select('*')
    return { data, error }
}

// Função para verificar conexão
export async function testConnection() {
    try {
        const { data, error } = await supabase.from('conversoes').select('count').single()
        if (error) throw error
        console.log('Conexão com Supabase estabelecida com sucesso!')
        return true
    } catch (error) {
        console.error('Erro ao conectar com Supabase:', error.message)
        return false
    }
}

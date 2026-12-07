import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

// Acesso padrão de coordenadores e gestores.
const MODULOS_PADRAO = { resultados: 'visualizar', acoes: 'alterar' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Não autorizado.' }, 401)

  const url = Deno.env.get('SUPABASE_URL')!
  const chamador = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: claims, error: claimsErr } = await chamador.auth.getClaims(authHeader.replace('Bearer ', ''))
  const uid = claims?.claims?.sub
  if (claimsErr || !uid) return json({ error: 'Não autorizado.' }, 401)

  const servico = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: papel } = await servico.from('user_roles').select('role').eq('user_id', uid).eq('role', 'admin').maybeSingle()
  if (!papel) return json({ error: 'Somente administradores podem criar acessos.' }, 403)

  let senha = ''
  try {
    const body = await req.json()
    senha = typeof body?.senha === 'string' ? body.senha : ''
  } catch { /* corpo inválido */ }
  if (senha.length < 8 || senha.length > 72) return json({ error: 'A senha padrão deve ter de 8 a 72 caracteres.' }, 400)

  const [{ data: pessoas, error: pessoasErr }, { data: perfis, error: perfisErr }] = await Promise.all([
    servico.from('usuarios_cpa').select('nome,email,tipo_usuario').eq('ativo', true).in('tipo_usuario', ['coordenador', 'gestor']).order('nome'),
    servico.from('profiles').select('email'),
  ])
  if (pessoasErr || perfisErr) return json({ error: 'Não foi possível ler o cadastro.' }, 500)

  const comConta = new Set((perfis ?? []).map((p) => (p.email ?? '').trim().toLowerCase()))
  const criados: string[] = []
  const existentes: string[] = []
  const falhas: { email: string; motivo: string }[] = []

  for (const pessoa of pessoas ?? []) {
    const email = (pessoa.email ?? '').trim().toLowerCase()
    if (!email) continue
    if (comConta.has(email)) { existentes.push(email); continue }
    comConta.add(email)

    const { data: novo, error } = await servico.auth.admin.createUser({
      email, password: senha, email_confirm: true, user_metadata: { nome: pessoa.nome },
    })
    if (error || !novo?.user) { falhas.push({ email, motivo: error?.message ?? 'Erro desconhecido' }); continue }

    // Restringe antes de liberar: se a liberação falhar, a conta fica pendente e nunca com acesso completo.
    const { error: acessoErr } = await chamador.from('acessos_usuarios').upsert({
      user_id: novo.user.id, restrito: true, modulos: MODULOS_PADRAO, trocar_senha: true,
    })
    if (acessoErr) {
      await servico.auth.admin.deleteUser(novo.user.id)
      falhas.push({ email, motivo: acessoErr.message }); continue
    }
    // A liberação usa a sessão do administrador, pois o banco só aceita essa mudança vinda de um admin.
    const { error: perfilErr } = await chamador.from('profiles').update({ aprovado: true, nome: pessoa.nome }).eq('id', novo.user.id)
    if (perfilErr) { falhas.push({ email, motivo: `Conta criada, mas não liberada: ${perfilErr.message}` }); continue }
    criados.push(email)
  }

  return json({ criados, existentes, falhas })
})

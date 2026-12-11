#!/usr/bin/env node
// Auditoria contínua: descobre → mede só o que o escopo autoriza → compara com a rodada anterior.
// Responde as quatro perguntas: o que tenho, o que está vulnerável, o que não consegui verificar
// e o que mudou desde a última auditoria.
//
// Uso: node kit/auditoria.mjs --pasta saida/<data> [--escopo escopo.txt] [--codigo DIR]... [--ssh-dir DIR]
//        [--web DIR]... [--sem-sistema] [--sites a.com,b.com] [--ssh h1,h2]
//
// Escopo, em três situações:
//   dentro    (regra dentro, linha site/ssh do escopo.txt, ou --sites/--ssh) → medido
//   pendente  (nenhuma regra casa)                        → listado, NÃO medido, pede autorização
//   fora      (regra 'fora')                              → listado, nunca medido
// Saída: descoberta.json, tls.json, ssh.json, auditoria.json, auditoria.md e, se algo piorou, ALERTA.md.
// Código de saída 3 = regressão criptográfica (um endpoint que estava protegido voltou a ficar exposto).
// Aviso local sempre (arquivo + tela + saida/historico.jsonl). Telegram só se PQC_TELEGRAM_TOKEN e
// PQC_TELEGRAM_CHAT estiverem definidos: desligado por padrão.

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { descobre } from './descobre.mjs';
import { classifica } from './lib/classifica.mjs';
import { leEscopo, noEscopo, endpointInformado } from './lib/escopo.mjs';

const K = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = { codigo: [], web: [], sistema: true }; let pasta = null; const sites = [], hosts = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--pasta') pasta = args[++i];
  else if (a === '--escopo') opt.escopo = args[++i];
  else if (a === '--codigo') opt.codigo.push(args[++i]);
  else if (a === '--ssh-dir') opt.sshDir = args[++i];
  else if (a === '--web') opt.web.push(args[++i]);
  else if (a === '--sem-sistema') opt.sistema = false;
  else if (a === '--sites') sites.push(...args[++i].split(',').filter(Boolean));
  else if (a === '--ssh') hosts.push(...args[++i].split(',').filter(Boolean));
  else { console.error(`opção desconhecida: ${a}`); process.exit(2); }
}
if (!pasta) { console.error('uso: node kit/auditoria.mjs --pasta saida/<data> [--escopo escopo.txt] ...'); process.exit(2); }
fs.mkdirSync(pasta, { recursive: true });
const raiz = path.dirname(path.resolve(pasta));

// ---------- 1. descobrir ----------
let desc, regrasEscopo;
try { desc = descobre(opt); regrasEscopo = opt.escopo ? leEscopo(fs.readFileSync(opt.escopo, 'utf8')) : null; }
catch (e) { console.error(`auditoria: ${e.message}`); process.exit(2); } // escopo.txt com linha inválida = erro de uso
const porEp = new Map(desc.endpoints.map(e => [`${e.protocolo}|${e.endpoint}`, e]));
// --sites/--ssh valem como autorização, mas uma regra 'fora' do escopo.txt continua vencendo
const informa = (alvo, ssh) => {
  const { endpoint: ep, protocolo } = endpointInformado(alvo, ssh);
  const k = `${protocolo}|${ep}`; const e = porEp.get(k) || { endpoint: ep, protocolo, origens: [] };
  e.origens.push({ fonte: 'informado', onde: 'linha de comando' }); e.escopo = noEscopo(ep, regrasEscopo) === 'fora' ? 'fora' : 'dentro'; porEp.set(k, e);
};
for (const s of sites) informa(s, false);
for (const h of hosts) informa(h, true);
desc.endpoints = [...porEp.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
fs.writeFileSync(path.join(pasta, 'descoberta.json'), JSON.stringify(desc, null, 2));

// ---------- 2. medir só o que está dentro do escopo ----------
const MEDE_TLS = new Set(['tls', 'smtp', 'imap', 'pop3', 'postgres']);
const dentro = desc.endpoints.filter(e => e.escopo === 'dentro');
const alvoTls = (e) => e.protocolo === 'tls' ? e.endpoint : `${e.protocolo}://${e.endpoint}`;
const tlsAlvos = dentro.filter(e => MEDE_TLS.has(e.protocolo)).map(alvoTls);
const sshAlvos = dentro.filter(e => e.protocolo === 'ssh').map(e => e.endpoint);
const roda = (cmd, a) => new Promise((ok) => { const p = spawn(cmd, a, { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PQC_SSH_SEM_CONFIG: '1' } }); let o = ''; p.stdout.on('data', d => o += d); p.on('close', () => ok(o)); });
// até 8 checagens ao mesmo tempo, cada uma num processo
async function mede(script, alvos, tipo) {
  const lotes = Array.from({ length: Math.min(8, alvos.length) }, (_, i) => alvos.filter((_, j) => j % 8 === i));
  const saidas = await Promise.all(lotes.map(l => roda(script.endsWith('.sh') ? script : process.execPath, script.endsWith('.sh') ? l : [script, ...l])));
  const itens = saidas.flatMap(o => { try { return JSON.parse(o).itens; } catch { return []; } });
  fs.writeFileSync(path.join(pasta, `${tipo}.json`), JSON.stringify({ kit: 'pos-quantico', tipo, gerado_em: new Date().toISOString(), itens }, null, 2));
  return itens;
}
const tlsItens = tlsAlvos.length ? await mede(path.join(K, 'checa-tls.mjs'), tlsAlvos, 'tls') : [];
const sshItens = sshAlvos.length ? await mede(path.join(K, 'checa-ssh.sh'), sshAlvos, 'ssh') : [];
const medido = new Map([...tlsItens.map(i => [`tls|${i.local}`, i]), ...sshItens.map(i => [`ssh|${i.local}`, i])]);

// ---------- 3. três eixos por endpoint: escopo, cobertura, resultado por uso ----------
const resumo = (i) => i && { estado: i.estado, algoritmo: i.algoritmo, prioridade: i.prioridade, motivo: i.motivo, ...(i.fraco_hoje ? { fraco_hoje: true } : {}) };
const endpoints = desc.endpoints.map(e => {
  const r = { endpoint: e.endpoint, protocolo: e.protocolo, origens: e.origens, escopo: e.escopo };
  if (e.escopo !== 'dentro') return { ...r, cobertura: 'descoberto' };
  if (!MEDE_TLS.has(e.protocolo) && e.protocolo !== 'ssh') return { ...r, cobertura: 'nao-mensuravel' };
  const m = medido.get(`${e.protocolo === 'ssh' ? 'ssh' : 'tls'}|${e.endpoint}`);
  if (!m || m.estado === 'nao-testado') return { ...r, cobertura: 'indisponivel', motivo: m?.motivo || 'sem resposta' };
  let aut = null;
  if (m.cert) aut = resumo({ algoritmo: `${m.cert.chave}${m.cert.bits ? ' ' + m.cert.bits : ''}`, ...classifica({ algoritmo: m.cert.chave, uso: 'assinatura', bits: m.cert.bits }) });
  const hk = (m.detalhe || '').match(/host key (\S+)/);
  if (hk && hk[1] !== '?') aut = resumo({ algoritmo: hk[1], ...classifica({ algoritmo: hk[1], uso: 'autenticacao' }) });
  const chrome = m.chrome_2027 && { estado: m.chrome_2027.estado, prioridade: m.chrome_2027.prioridade, motivo: m.chrome_2027.motivo, algoritmo: (m.cadeia || []).slice(1).map(c => c.chave).join(' > ') || '—', ...(m.chrome_2027.cas_p256 ? { cas_p256: m.chrome_2027.cas_p256 } : {}) };
  return { ...r, cobertura: 'medido', troca_de_chave: resumo(m), autenticacao: aut, ...(chrome ? { chrome_2027: chrome } : {}), detalhe: m.detalhe };
});

// ---------- 4. comparar com a rodada anterior ----------
const anteriores = fs.readdirSync(raiz).filter(d => d !== path.basename(pasta) && fs.existsSync(path.join(raiz, d, 'auditoria.json'))).sort();
const antPasta = anteriores.length ? anteriores[anteriores.length - 1] : null;
const ant = antPasta ? JSON.parse(fs.readFileSync(path.join(raiz, antPasta, 'auditoria.json'), 'utf8')) : null;
// chrome_2027 entra na mesma escala: compatível = 3, autoridade P-256 na cadeia = 1
const nivel = (d) => !d ? null : (['pos-quantico', 'pq-hibrido', 'ok', 'compativel'].includes(d.estado) ? 3 : d.estado === 'incompativel' ? 1 : d.estado === 'vulneravel' ? (d.fraco_hoje ? 1 : 2) : null);
// memória: o último estado MEDIDO de cada endpoint, mesmo que tenha ficado fora do ar no meio.
// Assim híbrido → indisponível → clássico ainda é regressão.
const chave = (e) => `${e.protocolo}|${e.endpoint}`;
const memAnt = ant?.memoria || {};
const memoria = { ...memAnt };
// chrome_2027: guarda o último resultado CONHECIDO (compatível ou não), para que compatível → não avaliado → P-256 seja regressão
const chromeConhecido = (c) => c && ['compativel', 'incompativel'].includes(c.estado);
for (const e of endpoints) if (e.cobertura === 'medido') {
  const ch = chromeConhecido(e.chrome_2027) ? { ...e.chrome_2027, pasta: path.basename(pasta) } : memAnt[chave(e)]?.chrome_2027;
  memoria[chave(e)] = { pasta: path.basename(pasta), troca_de_chave: e.troca_de_chave, autenticacao: e.autenticacao, ...(ch ? { chrome_2027: ch } : {}) };
}
const mud = { regressoes: [], perda_cobertura: [], novos: [], melhoras: [], sumiram: [] };
if (ant) {
  const antes = new Map(ant.endpoints.map(e => [chave(e), e]));
  const agora = new Map(endpoints.map(e => [chave(e), e]));
  for (const e of endpoints) {
    const a = antes.get(chave(e));
    if (!a && !memAnt[chave(e)]) { mud.novos.push({ endpoint: e.endpoint, protocolo: e.protocolo, escopo: e.escopo }); continue; }
    if (a && a.cobertura === 'medido' && e.cobertura !== 'medido') mud.perda_cobertura.push({ endpoint: e.endpoint, protocolo: e.protocolo, antes: 'medido', agora: e.cobertura, motivo: e.motivo || (e.escopo !== 'dentro' ? `escopo ${e.escopo}` : '') });
    const m = memAnt[chave(e)];
    if (!m || e.cobertura !== 'medido') continue;
    for (const uso of ['troca_de_chave', 'autenticacao', 'chrome_2027']) {
      const pm = uso === 'chrome_2027' && m[uso]?.pasta ? m[uso].pasta : m.pasta;
      const desde = a && a.cobertura === 'medido' && pm === m.pasta ? '' : ` (última medida: ${pm})`;
      const n0 = nivel(m[uso]), n1 = nivel(e[uso]);
      // CHROME-2027 que era conhecido e deixou de ser (cadeia passou a vir incompleta): perda de cobertura, não silêncio
      if (uso === 'chrome_2027' && n0 !== null && (!e[uso] || e[uso].estado === 'nao-testado')) { mud.perda_cobertura.push({ endpoint: e.endpoint, protocolo: e.protocolo, antes: `chrome 2027 ${m[uso].estado}${desde}`, agora: 'chrome 2027 nao-testado', motivo: e[uso]?.motivo || 'certificado não lido' }); continue; }
      if (n0 === null || n1 === null || n0 === n1) continue;
      (n1 < n0 ? mud.regressoes : mud.melhoras).push({ endpoint: e.endpoint, protocolo: e.protocolo, uso, antes: `${m[uso].estado} (${m[uso].algoritmo})${desde}`, agora: `${e[uso].estado} (${e[uso].algoritmo})` });
    }
  }
  for (const [k, a] of antes) if (!agora.has(k)) (a.cobertura === 'medido' || memAnt[k] ? mud.perda_cobertura : mud.sumiram).push({ endpoint: a.endpoint, protocolo: a.protocolo, antes: a.cobertura === 'medido' ? 'medido' : `medido em ${memAnt[k]?.pasta}`, agora: 'não apareceu na descoberta' });
  // o que já foi medido e sumiu continua cobrado em toda rodada (a memória guarda), até voltar ou virar 'fora'
  for (const [k, m] of Object.entries(memAnt)) {
    if (agora.has(k) || antes.has(k)) continue;
    const i = k.indexOf('|'), protocolo = k.slice(0, i), endpoint = k.slice(i + 1);
    if (noEscopo(endpoint, regrasEscopo) === 'fora') { delete memoria[k]; continue; }
    mud.perda_cobertura.push({ endpoint, protocolo, antes: `medido em ${m.pasta}`, agora: 'não apareceu na descoberta', motivo: 'ponha uma linha site ou ssh no escopo.txt (ou passe com --sites/--ssh), ou uma regra fora para parar de cobrar' });
  }
}

const cont = (f) => endpoints.filter(f).length;
const totais = {
  endpoints: endpoints.length, medidos: cont(e => e.cobertura === 'medido'),
  vulneraveis_troca: cont(e => e.troca_de_chave?.estado === 'vulneravel'), vulneraveis_autenticacao: cont(e => e.autenticacao?.estado === 'vulneravel'),
  protegidos_troca: cont(e => nivel(e.troca_de_chave) === 3),
  chrome_2027_incompativeis: cont(e => e.chrome_2027?.estado === 'incompativel'),
  pendentes: cont(e => e.escopo === 'pendente'), fora: cont(e => e.escopo === 'fora'),
  nao_mensuraveis: cont(e => e.cobertura === 'nao-mensuravel'), indisponiveis: cont(e => e.cobertura === 'indisponivel'),
  portas_sem_protocolo: desc.sem_protocolo.length,
};
const auditoria = { kit: 'pos-quantico', tipo: 'auditoria', gerado_em: new Date().toISOString(), maquina: desc.maquina, escopo: desc.escopo, anterior: antPasta, totais, mudancas: ant ? mud : null, avisos: desc.avisos, endpoints, memoria };
fs.writeFileSync(path.join(pasta, 'auditoria.json'), JSON.stringify(auditoria, null, 2));

// ---------- 5. as quatro perguntas, em Markdown ----------
const ep = (e) => `\`${e.endpoint}\` (${e.protocolo})`;
const fontes = (e) => [...new Set(e.origens.map(o => o.fonte))].join(', ');
const L = [];
L.push('# Auditoria pós-quântica', '', `Gerada em ${auditoria.gerado_em.slice(0, 16).replace('T', ' ')} UTC · máquina \`${desc.maquina}\` · escopo: ${desc.escopo ? `\`${desc.escopo}\`` : '**nenhum** (só o que foi informado na linha de comando é medido)'}${antPasta ? ` · comparada com \`${antPasta}\`` : ''}.`, '');
L.push(`> **Nenhuma exposição detectada não quer dizer ambiente protegido.** Esta rodada mediu **${totais.medidos} de ${totais.endpoints}** endpoint(s) encontrados. O resto está abaixo, em "O que não consegui verificar", e o kit não enxerga o que nenhuma fonte local mostra (aparelho desligado, rede isolada, VPN, sistema de terceiro).`, '');

L.push('## 1. O que tenho?', '');
const porFonte = {}; for (const e of endpoints) for (const f of new Set(e.origens.map(o => o.fonte))) porFonte[f] = (porFonte[f] || 0) + 1;
L.push(`**${totais.endpoints}** endpoint(s) encontrados. Por fonte: ${Object.entries(porFonte).map(([f, n]) => `${f} ${n}`).join(' · ') || 'nenhuma'}. As chaves, certificados e o código desta máquina estão em \`relatorio.md\`.`, '');
if (endpoints.length) {
  L.push('| Endpoint | Protocolo | Escopo | Cobertura | Troca de chave | Autenticação | Chrome 15/03/2027 | De onde veio |', '|---|---|---|---|---|---|---|---|');
  for (const e of endpoints) L.push(`| \`${e.endpoint}\` | ${e.protocolo} | ${e.escopo} | ${e.cobertura} | ${e.troca_de_chave ? `${e.troca_de_chave.estado} · ${e.troca_de_chave.algoritmo}` : '—'} | ${e.autenticacao ? `${e.autenticacao.estado} · ${e.autenticacao.algoritmo}` : '—'} | ${e.chrome_2027 ? e.chrome_2027.estado : '—'} | ${fontes(e)} |`);
  L.push('');
}

L.push('## 2. O que está vulnerável?', '');
const semCifra = endpoints.filter(e => e.troca_de_chave?.algoritmo === 'sem TLS');
const vt = endpoints.filter(e => e.troca_de_chave?.estado === 'vulneravel' && e.troca_de_chave.algoritmo !== 'sem TLS');
const va = endpoints.filter(e => e.autenticacao?.estado === 'vulneravel');
if (semCifra.length) { L.push(`**🔴 Sem cifra nenhuma (${semCifra.length})**: o dado passa aberto já hoje, sem precisar de computador quântico.`, ''); for (const e of semCifra) L.push(`- ${ep(e)}: ${e.troca_de_chave.motivo}`); L.push(''); }
const vc = endpoints.filter(e => e.chrome_2027?.estado === 'incompativel');
if (!semCifra.length && !vt.length && !va.length && !vc.length) L.push(totais.medidos ? 'Nada, **entre os endpoints medidos**. Veja a seção 3 antes de concluir qualquer coisa.' : 'Nada foi medido nesta rodada, então não há como dizer.', '');
if (vt.length) { L.push(`**🔴 Troca de chave clássica (${vt.length})**: o tráfego de hoje pode ser gravado e aberto depois.`, ''); for (const e of vt) L.push(`- ${ep(e)}: ${e.troca_de_chave.algoritmo}. ${e.troca_de_chave.motivo}`); L.push(''); }
if (vc.length) {
  L.push(`**${vc.some(e => e.chrome_2027.prioridade === 'alta') ? '🔴' : '🟡'} CHROME-2027: autoridade P-256 na cadeia de certificados (${vc.length})**: a partir de 15/03/2027 o Chrome deixa de confiar nas cadeias com autoridade P-256 entre as raízes que ele traz (🔴 = o site vai mostrar erro se nada mudar; 🟡 = raiz própria, conferir). É compatibilidade, não proteção pós-quântica: um endpoint pode estar híbrido e cair aqui.`, '');
  for (const e of vc) L.push(`- ${e.chrome_2027.prioridade === 'alta' ? '🔴' : '🟡'} ${ep(e)}: ${e.chrome_2027.motivo}`); L.push('');
}
if (va.length) { L.push(`**🟡 Autenticação clássica (${va.length})**: entra no ciclo normal de troca. Um endpoint pode ter troca de chave híbrida e continuar com certificado ou chave de host RSA/ECDSA.`, ''); for (const e of va) L.push(`- ${ep(e)}: ${e.autenticacao.algoritmo}`); L.push(''); }

L.push('## 3. O que não consegui verificar?', '');
const grupo = (titulo, lista, fmt) => { if (!lista.length) return; L.push(`**${titulo} (${lista.length})**`, ''); for (const e of lista) L.push(`- ${fmt(e)}`); L.push(''); };
grupo('Pendentes: achados, mas ninguém autorizou medir. Para medir, acrescente uma linha `dentro` no escopo.txt', endpoints.filter(e => e.escopo === 'pendente'), e => `${ep(e)} · veio de ${fontes(e)}`);
grupo('Fora do escopo: nunca medidos', endpoints.filter(e => e.escopo === 'fora'), e => ep(e));
grupo('Protocolo que o kit não mede: perguntar a quem cuida do serviço (modelos/perguntas-fornecedor.md)', endpoints.filter(e => e.cobertura === 'nao-mensuravel'), e => `${ep(e)} · ${e.protocolo.replace('nao-suportado:', '')}`);
grupo('Cadeia de certificados sem avaliação do Chrome 15/03/2027 (incompleta, autoassinada ou ilegível)', endpoints.filter(e => e.cobertura === 'medido' && e.chrome_2027?.estado === 'nao-testado'), e => `${ep(e)} · ${e.chrome_2027.motivo}`);
grupo('Indisponíveis: não responderam. Não quer dizer que estão seguros', endpoints.filter(e => e.cobertura === 'indisponivel'), e => `${ep(e)} · ${e.motivo}`);
if (desc.sem_protocolo.length) L.push(`**Portas abertas sem protocolo conhecido (${desc.sem_protocolo.length})**, não medidas: ${desc.sem_protocolo.map(e => e.endpoint.split(':').pop()).sort((a, b) => a - b).join(', ')}.`, '');
for (const a of desc.avisos) L.push(`- ⚠️ ${a}`);
if (desc.avisos.length) L.push('');
L.push('O kit também não vê: VPN IPsec, WireGuard e OpenVPN, aparelhos fechados (firewall, HSM, firmware), e nada além desta máquina e das pastas de código indicadas.', '');

L.push('## 4. O que mudou desde a última auditoria?', '');
if (!ant) L.push('Primeira auditoria nesta pasta de saída: esta rodada vira a base. A próxima já compara.', '');
else {
  const sec = (titulo, lista, fmt) => { L.push(`**${titulo}: ${lista.length}**`, ''); for (const x of lista) L.push(`- ${fmt(x)}`); if (lista.length) L.push(''); };
  sec('🚨 Regressões (estava protegido e voltou a ficar exposto)', mud.regressoes, x => `${ep(x)} · ${x.uso.replace(/_/g, ' ')}: ${x.antes} → **${x.agora}**`);
  sec('⚠️ Perda de cobertura (era medido e agora não é: não é regressão, mas o resultado deixou de ser conhecido)', mud.perda_cobertura, x => `${ep(x)} · ${x.antes} → ${x.agora}${x.motivo ? ` (${x.motivo})` : ''}`);
  sec('🆕 Endpoints novos', mud.novos, x => `${ep(x)} · escopo ${x.escopo}${x.escopo === 'pendente' ? ': pede autorização' : ''}`);
  sec('✅ Melhoras', mud.melhoras, x => `${ep(x)} · ${x.uso.replace(/_/g, ' ')}: ${x.antes} → ${x.agora}`);
  if (mud.sumiram.length) sec('Não apareceram desta vez (nunca tinham sido medidos)', mud.sumiram, x => ep(x));
}
fs.writeFileSync(path.join(pasta, 'auditoria.md'), L.join('\n') + '\n');

// ---------- 6. histórico e avisos ----------
fs.appendFileSync(path.join(raiz, 'historico.jsonl'), JSON.stringify({ data: auditoria.gerado_em, pasta: path.basename(pasta), anterior: antPasta, ...totais, regressoes: mud.regressoes.length, perda_cobertura: mud.perda_cobertura.length, novos: mud.novos.length }) + '\n');
const avisos = [
  ...mud.regressoes.map(x => `REGRESSÃO ${x.endpoint} (${x.protocolo}) ${x.uso.replace(/_/g, ' ')}: ${x.antes} → ${x.agora}`),
  ...mud.perda_cobertura.map(x => `PERDA DE COBERTURA ${x.endpoint} (${x.protocolo}): ${x.antes} → ${x.agora}`),
  ...mud.novos.filter(x => x.escopo === 'pendente').map(x => `PENDENTE NOVO ${x.endpoint} (${x.protocolo}): autorize no escopo.txt para medir`),
];
if (mud.regressoes.length) fs.writeFileSync(path.join(pasta, 'ALERTA.md'), `# 🚨 Regressão criptográfica\n\n${mud.regressoes.map(x => `- \`${x.endpoint}\` (${x.protocolo}) · ${x.uso.replace(/_/g, ' ')}: ${x.antes} → **${x.agora}**`).join('\n')}\n\nDetalhes em auditoria.md (seção 4).\n`);
console.error(`auditoria: ${totais.endpoints} endpoint(s) · medidos ${totais.medidos} · troca de chave vulnerável ${totais.vulneraveis_troca} · autenticação clássica ${totais.vulneraveis_autenticacao} · CHROME-2027 ${totais.chrome_2027_incompativeis} · pendentes ${totais.pendentes} · não mensuráveis ${totais.nao_mensuraveis} · indisponíveis ${totais.indisponiveis}`);
for (const a of avisos) console.error(a);
const tok = process.env.PQC_TELEGRAM_TOKEN, chat = process.env.PQC_TELEGRAM_CHAT;
if (tok && chat && avisos.length) {
  const texto = `pos-quantico · ${desc.maquina}\n${avisos.slice(0, 20).join('\n')}${avisos.length > 20 ? `\n… +${avisos.length - 20}` : ''}`;
  try {
    const r = await fetch(`${process.env.PQC_TELEGRAM_API || 'https://api.telegram.org'}/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: texto }), signal: AbortSignal.timeout(15000) });
    console.error(r.ok ? 'aviso enviado ao Telegram' : `Telegram recusou o aviso (HTTP ${r.status}); o aviso local continua valendo`);
  } catch (e) { console.error(`Telegram indisponível (${e.message}); o aviso local continua valendo`); }
}
process.exit(mud.regressoes.length ? 3 : 0);

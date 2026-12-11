#!/usr/bin/env node
// Junta os JSONs do inventário e das checagens num relatório de migração em Markdown.
// Uso: node kit/relatorio.mjs saida/*.json [--saida relatorio.md]
//        [--segredo prazos.txt] [--migracao 2] [--quebra 2030]
// --segredo liga a regra de Mosca: quanto tempo o dado de cada alvo precisa ficar secreto.

import fs from 'node:fs';
import { ORDEM_PRIORIDADE, lePrazos, aplicaMosca, casa } from './lib/classifica.mjs';

const args = process.argv.slice(2);
let saida = null, segredo = null, migracao = 2, quebra = 2030; const arqs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--saida') saida = args[++i];
  else if (args[i] === '--segredo') segredo = args[++i];
  else if (args[i] === '--migracao') migracao = Number(args[++i]);
  else if (args[i] === '--quebra') quebra = Number(args[++i]);
  else arqs.push(args[i]);
}
if (!arqs.length) { console.error('uso: node kit/relatorio.mjs arq1.json [arq2.json ...] [--saida relatorio.md] [--segredo prazos.txt] [--migracao 2] [--quebra 2030]'); process.exit(2); }
if (!(migracao >= 0) || !(quebra > 2000)) { console.error('--migracao precisa ser anos (ex.: 2) e --quebra um ano (ex.: 2030)'); process.exit(2); }
const regras = segredo ? lePrazos(fs.readFileSync(segredo, 'utf8')) : null;

const itens = []; let capacidade = null; let maquina = null;
for (const a of arqs) {
  const j = JSON.parse(fs.readFileSync(a, 'utf8'));
  if (j.kit !== 'pos-quantico') continue;
  if (j.capacidade && Object.keys(j.capacidade).length) capacidade = j.capacidade;
  if (j.maquina) maquina = j.maquina;
  itens.push(...j.itens);
}
// CHROME-2027 vira um item próprio: é compatibilidade com o Chrome, separada do resultado pós-quântico
for (const i of [...itens]) if (i.chrome_2027?.estado === 'nao-testado') itens.push({ tipo: 'chrome-2027', local: i.local, uso: 'compatibilidade', algoritmo: 'cadeia não avaliada', estado: 'nao-testado', prioridade: 'info', motivo: i.chrome_2027.motivo });
for (const i of [...itens]) if (i.chrome_2027?.estado === 'incompativel') itens.push({ tipo: 'chrome-2027', local: i.local, uso: 'compatibilidade', algoritmo: `cadeia ${(i.cadeia || []).slice(1).map(c => c.chave).join(' > ')}`, estado: 'incompativel', prioridade: i.chrome_2027.prioridade, motivo: i.chrome_2027.motivo, prazo_fixo: true });
if (regras) for (let k = 0; k < itens.length; k++) itens[k] = aplicaMosca(itens[k], regras, { migracao, quebra });
// dentro da prioridade alta, vêm primeiro o que já é fraco hoje e o que a regra de Mosca marcou como atrasado
const topo = i => (i.fraco_hoje || i.mosca === 'atrasado' || i.prazo_fixo) ? 1 : 0;
itens.sort((a, b) => ORDEM_PRIORIDADE[a.prioridade] - ORDEM_PRIORIDADE[b.prioridade] || topo(b) - topo(a));

// O que fazer com cada tipo de achado. Curto, acionável.
const ACAO = {
  'ferramenta': 'Atualizar a ferramenta (OpenSSL ≥ 3.5, OpenSSH ≥ 10.0). A maior parte da migração vem de graça com a atualização.',
  'tls': 'Servidor com OpenSSL ≥ 3.5 (ou Caddy/Go ≥ 1.24) já oferece X25519MLKEM768. Ver configs/nginx-pqc.conf. Atrás da Cloudflare: o lado visitante já é PQ; confira a origem.',
  'ssh': 'Atualizar o servidor para OpenSSH ≥ 9.9 e aplicar configs/ssh/sshd-pqc.conf.',
  'sshd-kex': 'A linha KexAlgorithms está fixando algoritmos clássicos. Usar configs/ssh/sshd-pqc.conf.',
  'ssh-host-key': 'Ainda não existe chave de host SSH pós-quântica padronizada. Manter Ed25519, remover DSA/RSA < 3072 e acompanhar.',
  'ssh-chave-usuario': 'Assinatura não sofre "colher agora": trocar RSA por Ed25519 hoje para higiene, e por ML-DSA quando o OpenSSH suportar.',
  'ssh-authorized-keys': 'Revisar quem tem acesso; remover chaves RSA < 3072 e DSA.',
  'certificado': 'Certificados PQ ainda não existem na Web pública. Manter RSA-2048+/ECDSA, encurtar validade e automatizar renovação (ACME) para trocar rápido quando ML-DSA chegar.',
  'gpg': 'Chave GPG de CIFRA: o que foi cifrado com ela pode ser aberto no futuro. Não usar para dados de vida longa; avaliar GnuPG 2.5+ com Kyber.',
  'chrome-2027': 'A partir de 15/03/2027 o Chrome recusa cadeias com autoridade (raiz ou intermediária) de chave P-256. Pedir à CA ou ao provedor um certificado emitido por cadeia RSA ou P-384 e instalar antes do prazo; o certificado P-256 do próprio site continua valendo. Isso não deixa o site pós-quântico: a troca de chave é outro item. Se a raiz é da própria empresa (PKI interna), reemita a intermediária pela CA interna. O Google também recomenda tirar a chave do próprio site de P-256 e preferir CA no padrão CNSA 1.0 (P-384, ou RSA de 3072 bits ou mais: RSA-2048 passa no Chrome, mas não é CNSA).',
  'codigo': 'Ver kit/demo-pqc.mjs: substituir RSA-OAEP/ECDH por KEM híbrido (X25519 + ML-KEM-768). Assinaturas: planejar ML-DSA-65.',
};

const cont = itens.reduce((r, i) => (r[i.estado] = (r[i.estado] || 0) + 1, r), {});
const prio = itens.reduce((r, i) => (r[i.prioridade] = (r[i.prioridade] || 0) + 1, r), {});
const L = [];
L.push(`# Relatório de migração pós-quântica`);
L.push('');
L.push(`Gerado em ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC${maquina ? ` · máquina \`${maquina}\`` : ''} · ${itens.length} itens de ${arqs.length} arquivo(s).`);
L.push('');
L.push(`| Prioridade alta | Média | Já pós-quântico/híbrido | Não testado |`);
L.push(`|---:|---:|---:|---:|`);
L.push(`| **${prio.alta || 0}** | ${prio.media || 0} | ${(cont['pos-quantico'] || 0) + (cont['pq-hibrido'] || 0)} | ${cont['nao-testado'] || 0} |`);
L.push('');
if (regras) {
  const atrasado = itens.filter(i => i.mosca === 'atrasado').length, noPrazo = itens.filter(i => i.mosca === 'no-prazo').length;
  const semX = itens.filter(i => i.estado === 'vulneravel' && !i.fraco_hoje && ['troca-de-chave', 'cifra', 'assinatura', 'autenticacao'].includes(i.uso) && !i.mosca && !regras.some(r => r.tipo === (['assinatura', 'autenticacao'].includes(i.uso) ? 'assinatura' : 'dado') && casa(i, r))).length;
  const semAlvo = regras.filter(r => !itens.some(i => casa(i, r)));
  L.push(`**Regra de Mosca** (X + Y > Z = já atrasado) com Y = ${migracao} ano(s) de migração e quebra em ${quebra} (Z = ${quebra - new Date().getFullYear()} anos; ninguém sabe a data, o NIST planeja com 2030–2035): **${atrasado}** já atrasado(s), ${noPrazo} cabe(m) no ciclo normal porque o dado é de vida curta, ${semX} sem prazo informado (ficam na prioridade pelo tipo). Prazos em \`${segredo}\`.`);
  L.push('');
  if (semAlvo.length) {
    L.push(`> ⚠️ **${semAlvo.length} linha(s) do arquivo de prazos não casaram com nenhum alvo** (erro de digitação, ou o alvo não foi medido): ${semAlvo.map(r => '`' + r.linha + '`').join(', ')}`);
    L.push('');
  }
}
L.push('> **Como ler:** *alta* = troca de chave ou cifra clássica. O dado que passa por ali hoje pode ser guardado e aberto no futuro ("colher agora, decifrar depois"). *média* = assinatura/autenticação clássica: só cai quando o atacante tiver a máquina no momento do ataque, então entra no ciclo normal de troca até 2030. *não testado* nunca conta como bom nem como ruim.' + (regras ? ' Com a regra de Mosca ligada, a troca de chave cujo dado é de vida curta (X + Y ≤ Z) desce para *média*, e a que já está atrasada (X + Y > Z) vem no topo da *alta*. Chave de assinatura com linha `assinatura` que precisa valer além da quebra também sobe para *alta*; assinatura nunca desce.' : ''));
L.push('');
if (capacidade) {
  L.push('## Ferramentas desta máquina');
  L.push('');
  if (capacidade.openssl) L.push(`- **OpenSSL:** ${capacidade.openssl.versao} ${capacidade.openssl.ml_kem ? '✅ ML-KEM' : '❌ sem ML-KEM (precisa 3.5+)'}`);
  if (capacidade.openssh) L.push(`- **OpenSSH:** ${capacidade.openssh.versao} · mlkem768x25519 ${capacidade.openssh.mlkem768x25519 ? '✅' : '❌'} · sntrup761x25519 ${capacidade.openssh.sntrup761x25519 ? '✅' : '❌'}`);
  if (capacidade.node) L.push(`- **Node:** ${capacidade.node.versao} (OpenSSL ${capacidade.node.openssl}) ${capacidade.node.ml_kem ? '✅ ML-KEM/ML-DSA' : '❌'}`);
  L.push('');
}
for (const p of ['alta', 'media', 'baixa', 'info']) {
  const grupo = itens.filter(i => i.prioridade === p);
  if (!grupo.length) continue;
  const titulo = { alta: '🔴 Prioridade alta: fazer primeiro', media: '🟡 Prioridade média: ciclo normal até 2030', baixa: '🔵 Baixa', info: '⚪ Informativo (já protegido ou não testado)' }[p];
  L.push(`## ${titulo}`);
  L.push('');
  L.push('| Tipo | Onde | Algoritmo | Estado | Por quê |');
  L.push('|---|---|---|---|---|');
  for (const i of grupo) {
    const alg = `${i.algoritmo}${i.bits ? ` ${i.bits}` : ''}`;
    const extra = i.detalhe ? `<br><small>${i.detalhe}</small>` : '';
    L.push(`| ${i.tipo} | \`${String(i.local).replace(/\|/g, '\\|')}\`${extra} | ${alg} | ${i.estado} | ${i.motivo} |`);
  }
  L.push('');
}
const tiposComProblema = [...new Set(itens.filter(i => i.prioridade === 'alta' || i.prioridade === 'media').map(i => i.tipo))];
if (tiposComProblema.length) {
  L.push('## O que fazer');
  L.push('');
  for (const t of tiposComProblema) L.push(`- **${t}:** ${ACAO[t] || 'Ver modelos/plano-migracao.md.'}`);
  L.push('');
}
L.push('---');
L.push('Próximo passo: copiar os itens de prioridade alta para `modelos/plano-migracao.md` (fase 2) e mandar `modelos/perguntas-fornecedor.md` para quem cuida de cada serviço de terceiros.');
const md = L.join('\n') + '\n';
if (saida) { fs.writeFileSync(saida, md); console.error(`relatório: ${itens.length} itens · alta ${prio.alta || 0} · média ${prio.media || 0} → ${saida}`); }
else process.stdout.write(md);

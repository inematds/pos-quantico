#!/usr/bin/env node
// Junta os JSONs do inventário e das checagens num relatório de migração em Markdown.
// Uso: node kit/relatorio.mjs saida/*.json [--saida relatorio.md]

import fs from 'node:fs';
import { ORDEM_PRIORIDADE } from './lib/classifica.mjs';

const args = process.argv.slice(2);
let saida = null; const arqs = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--saida') saida = args[++i]; else arqs.push(args[i]); }
if (!arqs.length) { console.error('uso: node kit/relatorio.mjs arq1.json [arq2.json ...] [--saida relatorio.md]'); process.exit(2); }

const itens = []; let capacidade = null; let maquina = null;
for (const a of arqs) {
  const j = JSON.parse(fs.readFileSync(a, 'utf8'));
  if (j.kit !== 'pos-quantico') continue;
  if (j.capacidade && Object.keys(j.capacidade).length) capacidade = j.capacidade;
  if (j.maquina) maquina = j.maquina;
  itens.push(...j.itens);
}
itens.sort((a, b) => ORDEM_PRIORIDADE[a.prioridade] - ORDEM_PRIORIDADE[b.prioridade]);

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
  'gpg': 'Chave GPG de CIFRA é prioridade: o que foi cifrado com ela pode ser aberto no futuro. Não usar para dados de vida longa; avaliar GnuPG 2.5+ com Kyber.',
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
L.push('> **Como ler:** *alta* = troca de chave ou cifra clássica. O dado que passa por ali hoje pode ser guardado e aberto no futuro ("colher agora, decifrar depois"). *média* = assinatura/autenticação clássica: só cai quando o atacante tiver a máquina no momento do ataque, então entra no ciclo normal de troca até 2030. *não testado* nunca conta como bom nem como ruim.');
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

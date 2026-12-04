#!/usr/bin/env node
// Verifica se um site negocia TLS pós-quântico (híbrido X25519MLKEM768).
//
// Uso: node kit/checa-tls.mjs host[:porta] [host2 ...] [--saida arq.json]
//
// Três respostas possíveis, nunca duas:
//   pq-hibrido   o servidor aceitou X25519MLKEM768
//   vulneravel   o servidor só fechou com troca de chave clássica
//   nao-testado  não deu para medir (rede, timeout, ou este Node não tem ML-KEM)
// Só faz o aperto de mão TLS; não envia nenhuma requisição HTTP.

import tls from 'node:tls';
import net from 'node:net';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { classifica } from './lib/classifica.mjs';

const args = process.argv.slice(2);
let saida = null; const alvos = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--saida') saida = args[++i]; else alvos.push(args[i]); }
if (!alvos.length) { console.error('uso: node kit/checa-tls.mjs host[:porta] ... [--saida arq.json]'); process.exit(2); }

let clientePq = true;
try { crypto.generateKeyPairSync('ml-kem-768'); } catch { clientePq = false; }

function aperto(host, porta, grupos) {
  return new Promise((ok) => {
    let fim = false;
    const s = tls.connect({ host, port: porta, servername: net.isIP(host) ? undefined : host, ecdhCurve: grupos, timeout: 8000, rejectUnauthorized: false }, () => {
      const ek = s.getEphemeralKeyInfo() || {}; const cifra = s.getCipher()?.name || '';
      // TLS 1.2 sem grupo nomeado: DHE = Diffie-Hellman; sem efêmera nenhuma = RSA transportando a chave (o pior caso)
      const grupo = ek.name || (ek.type === 'DH' || /^DHE-/.test(cifra) ? `dh-${ek.size || '?'}` : /^ECDHE-/.test(cifra) ? 'ecdh' : 'rsa (transporte de chave)');
      const r = { protocolo: s.getProtocol(), grupo, cifra };
      const c = s.getPeerX509Certificate?.();
      if (c) { const d = c.publicKey.asymmetricKeyDetails || {}; r.cert = { chave: c.publicKey.asymmetricKeyType === 'ec' ? `ecdsa-${d.namedCurve}` : c.publicKey.asymmetricKeyType, bits: d.modulusLength || null, vence: new Date(c.validTo).toISOString().slice(0, 10) }; }
      fim = true; s.end(); ok({ ok: true, ...r });
    });
    s.on('timeout', () => { if (!fim) { fim = true; s.destroy(); ok({ ok: false, erro: 'timeout' }); } });
    s.on('error', (e) => { if (!fim) { fim = true; ok({ ok: false, erro: e.code || e.message }); } });
  });
}

const itens = [];
for (const alvo of alvos) {
  const [host, p] = alvo.replace(/^https?:\/\//, '').replace(/\/.*$/, '').split(':');
  const porta = Number(p || 443);
  const base = { tipo: 'tls', local: `${host}:${porta}`, uso: 'troca-de-chave' };
  if (!clientePq) { itens.push({ ...base, algoritmo: '?', estado: 'nao-testado', prioridade: 'info', motivo: `este Node (${process.version}, OpenSSL ${process.versions.openssl}) não tem ML-KEM; use Node 24.7+` }); continue; }
  // 1) oferece SÓ os híbridos (X25519 e curvas NIST): se fechar, o servidor suporta PQ.
  const pq = await aperto(host, porta, 'X25519MLKEM768:SecP256r1MLKEM768:SecP384r1MLKEM1024');
  if (pq.ok) { itens.push({ ...base, algoritmo: pq.grupo, ...classifica({ algoritmo: pq.grupo, uso: 'troca-de-chave' }), detalhe: `${pq.protocolo} ${pq.cifra}`, cert: pq.cert }); continue; }
  // 2) não fechou: tenta clássico para separar "servidor clássico" de "não consegui conectar".
  const cl = await aperto(host, porta, 'X25519:P-256:P-384:P-521:ffdhe2048:ffdhe3072');
  if (cl.ok) itens.push({ ...base, algoritmo: cl.grupo, ...classifica({ algoritmo: cl.grupo, uso: 'troca-de-chave' }), detalhe: `${cl.protocolo} ${cl.cifra} · recusou os grupos híbridos (${pq.erro})`, cert: cl.cert });
  else itens.push({ ...base, algoritmo: '?', estado: 'nao-testado', prioridade: 'info', motivo: `sem conexão: ${cl.erro}` });
}

for (const i of itens) console.error(`${i.estado.padEnd(12)} ${i.local.padEnd(32)} ${i.algoritmo}${i.cert ? `  · cert ${i.cert.chave}${i.cert.bits ? ' ' + i.cert.bits : ''}` : ''}`);
const json = JSON.stringify({ kit: 'pos-quantico', tipo: 'tls', gerado_em: new Date().toISOString(), itens }, null, 2);
if (saida) fs.writeFileSync(saida, json); else console.log(json);

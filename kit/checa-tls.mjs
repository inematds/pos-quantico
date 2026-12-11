#!/usr/bin/env node
// Verifica se um site negocia TLS pós-quântico (híbrido X25519MLKEM768).
//
// Uso: node kit/checa-tls.mjs host[:porta] [host2 ...] [--saida arq.json]
//      também smtp://host:587, imap://host:143, pop3://host:110 e postgres://host:5432 (STARTTLS);
//      sem esquema, as portas 25/587, 143, 110 e 5432 já usam o STARTTLS do protocolo certo.
//
// Três respostas possíveis, nunca duas:
//   pq-hibrido   o servidor aceitou X25519MLKEM768
//   vulneravel   o servidor só fechou com troca de chave clássica
//   nao-testado  não deu para medir (rede, timeout, ou este Node não tem ML-KEM)
// À parte, CHROME-2027: lê a cadeia inteira e marca 'incompativel' quando alguma autoridade (raiz ou
// intermediária) tem chave P-256, que o Chrome deixa de aceitar em 15/03/2027. Não é resultado pós-quântico.
// Só faz o aperto de mão TLS; não envia nenhuma requisição HTTP. No STARTTLS, só a saudação
// e o pedido de TLS do protocolo (EHLO/STARTTLS, STARTTLS, STLS, SSLRequest): nenhum login.

import tls from 'node:tls';
import net from 'node:net';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { classifica, chrome2027 } from './lib/classifica.mjs';

const args = process.argv.slice(2);
let saida = null; const alvos = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--saida') saida = args[++i]; else alvos.push(args[i]); }
if (!alvos.length) { console.error('uso: node kit/checa-tls.mjs host[:porta] ... [--saida arq.json]'); process.exit(2); }

// PQC_HOJE=AAAA-MM-DD fixa a data da regra CHROME-2027 (para os testes não dependerem do relógio)
const HOJE = process.env.PQC_HOJE ? new Date(`${process.env.PQC_HOJE}T00:00:00Z`) : new Date();
let clientePq = true;
try { crypto.generateKeyPairSync('ml-kem-768'); } catch { clientePq = false; }

// TLS direto em portas de serviço que o navegador não abre: a regra do Chrome não vale
const NAO_WEB = new Set([465, 993, 995, 636, 853, 989, 990, 5671, 8883, 6697, 5061, 3269]);
const STARTTLS = { 25: 'smtp', 587: 'smtp', 143: 'imap', 110: 'pop3', 5432: 'postgres' };
const PADRAO = { smtp: 587, imap: 143, pop3: 110, postgres: 5432 };

// Conversa o mínimo de cada protocolo até ele aceitar TLS. Devolve o socket pronto,
// ou { semTls: motivo } se o servidor não oferece TLS (dado trafega aberto).
function preambulo(host, porta, proto) {
  return new Promise((ok, falha) => {
    const s = net.connect({ host, port: porta, timeout: 8000 });
    let buf = Buffer.alloc(0), passo = 0;
    const fim = (v, e) => { s.removeAllListeners('data'); s.setTimeout(0); if (e) { s.destroy(); falha(e); } else ok(v); };
    s.on('timeout', () => fim(null, new Error('timeout')));
    s.on('error', (e) => fim(null, e));
    s.on('close', () => fim(null, new Error(`conexão fechada no ${proto}`)));
    if (proto === 'postgres') s.on('connect', () => s.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47])));
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (proto === 'postgres') { s.removeAllListeners('close'); return buf[0] === 0x53 ? fim(s) : (s.destroy(), fim({ semTls: 'o Postgres respondeu que não tem TLS (ssl = off)' })); }
      const txt = buf.toString('latin1');
      if (!/\r?\n$/.test(txt)) return;
      const linhas = txt.trim().split(/\r?\n/); const ult = linhas[linhas.length - 1];
      const passa = () => { buf = Buffer.alloc(0); }; // só limpa quando a resposta inteira chegou
      if (proto === 'smtp') {
        if (passo === 0) { if (!/^220 /.test(ult)) return; passa(); passo = 1; s.write('EHLO pqc-kit\r\n'); }
        else if (passo === 1) { if (!/^250 /.test(ult)) return; passa(); if (!/STARTTLS/i.test(txt)) { s.end(); s.removeAllListeners('close'); return fim({ semTls: 'o servidor SMTP não oferece STARTTLS' }); } passo = 2; s.write('STARTTLS\r\n'); }
        else { s.removeAllListeners('close'); return /^220/.test(ult) ? fim(s) : fim(null, new Error(`STARTTLS recusado: ${ult.slice(0, 60)}`)); }
      } else if (proto === 'imap') {
        if (passo === 0) { if (!/^\* (OK|PREAUTH)/i.test(ult)) return; passa(); passo = 1; s.write('a1 STARTTLS\r\n'); }
        else { if (!/^a1 /i.test(ult)) return; s.removeAllListeners('close'); return /^a1 OK/i.test(ult) ? fim(s) : (s.end(), fim({ semTls: 'o servidor IMAP não aceita STARTTLS' })); }
      } else if (proto === 'pop3') {
        if (passo === 0) { if (!/^\+OK/.test(ult)) return; passa(); passo = 1; s.write('STLS\r\n'); }
        else { s.removeAllListeners('close'); return /^\+OK/.test(ult) ? fim(s) : (s.end(), fim({ semTls: 'o servidor POP3 não aceita STLS' })); }
      }
    });
  });
}

const descreve = (x, autoassinado) => { const d = x.publicKey.asymmetricKeyDetails || {}; return { assunto: (x.subject.match(/CN=([^\n]+)/) || [])[1] || x.subject.split('\n')[0], chave: x.publicKey.asymmetricKeyType === 'ec' ? `ecdsa-${d.namedCurve}` : x.publicKey.asymmetricKeyType, bits: d.modulusLength || null, ca: x.ca, autoassinado, vence: new Date(x.validTo).toISOString().slice(0, 10) }; };
// Repositório público de raízes = o do Node (Mozilla). PQC_RAIZES_EXTRA=<arquivo.pem> soma raízes tratadas
// como públicas (os testes usam, para simular uma CA pública com cadeias montadas na hora).
let raizes = null;
function repositorio() {
  if (raizes) return raizes;
  let pems = [...tls.rootCertificates];
  if (process.env.PQC_RAIZES_EXTRA) pems.push(...(fs.readFileSync(process.env.PQC_RAIZES_EXTRA, 'utf8').match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || []));
  return raizes = pems.flatMap(pem => { try { return [new crypto.X509Certificate(pem)]; } catch { return []; } });
}
const spki = (k) => k.export({ type: 'spki', format: 'der' });
// a peça já é uma raiz pública: mesmo nome e mesma chave (vale também para a versão cruzada dela)
const ehRaizPublica = (x) => repositorio().some(r => { try { return r.subject === x.subject && spki(r.publicKey).equals(spki(x.publicKey)); } catch { return false; } });
function emissorPublico(x) {
  for (const r of repositorio()) { try { if (x.checkIssued(r) && x.verify(r.publicKey)) return { ...descreve(r, true), do_repositorio: true }; } catch {} }
  return null;
}

async function aperto(host, porta, grupos, proto = null) {
  let socket = null;
  if (proto) {
    try { socket = await preambulo(host, porta, proto); } catch (e) { return { ok: false, erro: e.code || e.message }; }
    if (socket.semTls) return { ok: false, semTls: socket.semTls };
  }
  return new Promise((ok) => {
    let fim = false;
    const s = tls.connect({ ...(socket ? { socket } : { host, port: porta }), servername: net.isIP(host) ? undefined : host, ecdhCurve: grupos, timeout: 8000, rejectUnauthorized: false }, () => {
      const ek = s.getEphemeralKeyInfo() || {}; const cifra = s.getCipher()?.name || '';
      // TLS 1.2 sem grupo nomeado: DHE = Diffie-Hellman; sem efêmera nenhuma = RSA transportando a chave (o pior caso)
      const grupo = ek.name || (ek.type === 'DH' || /^DHE-/.test(cifra) ? `dh-${ek.size || '?'}` : /^ECDHE-/.test(cifra) ? 'ecdh' : 'rsa (transporte de chave)');
      const r = { protocolo: s.getProtocol(), grupo, cifra };
      // a cadeia que o servidor mandou (o Node completa a raiz quando ela está no repositório dele),
      // o certificado do site primeiro; para na raiz autoassinada
      // para na primeira raiz pública (o que vier depois dela o navegador não usa) ou na raiz autoassinada
      const cadeia = []; const vistos = new Set(); let completa = false, publica = null, ultimo = null;
      for (let p = s.getPeerCertificate(true); p && p.raw && !vistos.has(p.fingerprint256); p = p.issuerCertificate) {
        vistos.add(p.fingerprint256);
        let x; try { x = new crypto.X509Certificate(p.raw); } catch { break; } // erro de leitura: cadeia fica incompleta
        let autoassinado = false; try { autoassinado = x.subject === x.issuer && x.verify(x.publicKey); } catch {}
        let item; try { item = descreve(x, autoassinado); } catch { break; } // chave que o Node não entende: cadeia fica incompleta
        cadeia.push(item); ultimo = x;
        if (cadeia.length > 1 && ehRaizPublica(x)) { completa = true; publica = true; break; }
        if (autoassinado) { completa = true; publica = cadeia.length > 1 ? false : null; break; } // raiz própria (PKI interna?)
      }
      // a última peça não é raiz (a raiz não veio): procura quem a emitiu no repositório público
      if (!completa && ultimo) { const r = emissorPublico(ultimo); if (r) { cadeia.push(r); completa = true; publica = true; } }
      if (cadeia.length) { const { assunto, ca, autoassinado, ...cert } = cadeia[0]; r.cert = cert; r.cadeia = cadeia; r.cadeia_completa = completa; r.raiz_publica = publica; r.chrome_2027 = chrome2027(cadeia, HOJE, { completa, publica }); } else r.chrome_2027 = chrome2027([], HOJE);
      fim = true; s.end(); ok({ ok: true, ...r });
    });
    s.on('timeout', () => { if (!fim) { fim = true; s.destroy(); ok({ ok: false, erro: 'timeout' }); } });
    s.on('error', (e) => { if (!fim) { fim = true; ok({ ok: false, erro: e.code || e.message }); } });
  });
}

const itens = [];
for (const alvo of alvos) {
  const esq = (alvo.match(/^([a-z0-9]+):\/\//i) || [])[1]?.toLowerCase();
  const [host, p] = alvo.replace(/^[a-z0-9]+:\/\//i, '').replace(/\/.*$/, '').split(':');
  const proto = PADRAO[esq] ? esq : (!esq || esq === 'tls' || esq === 'https') ? (STARTTLS[Number(p)] || null) : null;
  const porta = Number(p || PADRAO[proto] || 443);
  const base = { tipo: 'tls', local: `${host}:${porta}`, uso: 'troca-de-chave', ...(proto ? { starttls: proto } : {}) };
  if (!clientePq) { itens.push({ ...base, algoritmo: '?', estado: 'nao-testado', prioridade: 'info', motivo: `este Node (${process.version}, OpenSSL ${process.versions.openssl}) não tem ML-KEM; use Node 24.7+` }); continue; }
  const via = proto ? ` (STARTTLS ${proto})` : '';
  const web = !proto && !NAO_WEB.has(porta);
  const chrome = (m) => !m.chrome_2027 || web ? m.chrome_2027 : { estado: 'nao-se-aplica', prioridade: 'info', motivo: `${proto ? proto.toUpperCase() : `porta ${porta}`}: serviço que o navegador não acessa, a regra do Chrome não vale aqui` };
  // 1) oferece SÓ os híbridos (X25519 e curvas NIST): se fechar, o servidor suporta PQ.
  const pq = await aperto(host, porta, 'X25519MLKEM768:SecP256r1MLKEM768:SecP384r1MLKEM1024', proto);
  if (pq.semTls) { itens.push({ ...base, algoritmo: 'sem TLS', estado: 'vulneravel', prioridade: 'alta', fraco_hoje: true, motivo: `${pq.semTls}: o dado passa sem cifra nenhuma, já hoje` }); continue; }
  if (pq.ok) { itens.push({ ...base, algoritmo: pq.grupo, ...classifica({ algoritmo: pq.grupo, uso: 'troca-de-chave' }), detalhe: `${pq.protocolo} ${pq.cifra}${via}`, cert: pq.cert, cadeia: pq.cadeia, cadeia_completa: pq.cadeia_completa, raiz_publica: pq.raiz_publica, chrome_2027: chrome(pq) }); continue; }
  // 2) não fechou: tenta clássico para separar "servidor clássico" de "não consegui conectar".
  const cl = await aperto(host, porta, 'X25519:P-256:P-384:P-521:ffdhe2048:ffdhe3072', proto);
  if (cl.ok) itens.push({ ...base, algoritmo: cl.grupo, ...classifica({ algoritmo: cl.grupo, uso: 'troca-de-chave' }), detalhe: `${cl.protocolo} ${cl.cifra}${via} · recusou os grupos híbridos (${pq.erro})`, cert: cl.cert, cadeia: cl.cadeia, cadeia_completa: cl.cadeia_completa, raiz_publica: cl.raiz_publica, chrome_2027: chrome(cl) });
  else itens.push({ ...base, algoritmo: '?', estado: 'nao-testado', prioridade: 'info', motivo: `sem conexão${via}: ${cl.erro}` });
}

for (const i of itens) console.error(`${i.estado.padEnd(12)} ${i.local.padEnd(32)} ${i.algoritmo}${i.cert ? `  · cert ${i.cert.chave}${i.cert.bits ? ' ' + i.cert.bits : ''}` : ''}${i.chrome_2027?.estado === 'incompativel' ? '  · CHROME-2027: CA P-256 na cadeia' : ''}`);
const json = JSON.stringify({ kit: 'pos-quantico', tipo: 'tls', gerado_em: new Date().toISOString(), itens }, null, 2);
if (saida) fs.writeFileSync(saida, json); else console.log(json);

#!/usr/bin/env node
// Servidores de teste, só em loopback, para medir STARTTLS e provar que o escopo é respeitado.
// Uso: node testes/servidor-starttls.mjs <cert.pem> <key.pem> <porta-inicial> <arquivo-de-conexões> [classico]
//   127.0.0.1: porta+0 SMTP (EHLO/STARTTLS; a resposta do EHLO chega em dois pedaços) · +1 IMAP · +2 POP3 (STLS) · +3 Postgres com TLS ('S')
//              +4 Postgres sem TLS ('N') · +5 SMTP sem STARTTLS · +6 TLS direto
//   127.0.0.2 e 127.0.0.3, porta+7: só contam conexões (cada uma vira uma linha no arquivo)
// Com 'classico' no fim, todos os TLS fecham só com X25519; sem, com X25519MLKEM768.
import tls from 'node:tls';
import net from 'node:net';
import fs from 'node:fs';

const [cert, key, p0, log, modo] = process.argv.slice(2);
const P = Number(p0);
const ctx = { cert: fs.readFileSync(cert), key: fs.readFileSync(key), ecdhCurve: modo === 'classico' ? 'X25519' : 'X25519MLKEM768' };
const sobe = (s) => { const t = new tls.TLSSocket(s, { isServer: true, secureContext: tls.createSecureContext(ctx) }); t.on('error', () => {}); t.on('secure', () => t.end()); };
const linhas = (s, fn) => { let b = ''; s.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i).trim(); b = b.slice(i + 1); fn(l); } }); };

const servidores = [
  ['127.0.0.1', P, (s) => { s.write('220 teste ESMTP\r\n'); linhas(s, (l) => { if (/^EHLO/i.test(l)) { s.write('250-teste\r\n250-STARTTLS\r\n'); setTimeout(() => s.write('250 SIZE 1000\r\n'), 60); } else if (/^STARTTLS/i.test(l)) { s.removeAllListeners('data'); s.write('220 pronto\r\n', () => sobe(s)); } }); }],
  ['127.0.0.1', P + 1, (s) => { s.write('* OK IMAP pronto\r\n'); linhas(s, (l) => { if (/^a1 STARTTLS/i.test(l)) { s.removeAllListeners('data'); s.write('a1 OK comece\r\n', () => sobe(s)); } }); }],
  ['127.0.0.1', P + 2, (s) => { s.write('+OK POP3 pronto\r\n'); linhas(s, (l) => { if (/^STLS/i.test(l)) { s.removeAllListeners('data'); s.write('+OK comece\r\n', () => sobe(s)); } }); }],
  ['127.0.0.1', P + 3, (s) => { s.once('data', () => s.write('S', () => sobe(s))); }],
  ['127.0.0.1', P + 4, (s) => { s.once('data', () => s.end('N')); }],
  ['127.0.0.1', P + 5, (s) => { s.write('220 teste ESMTP\r\n'); linhas(s, (l) => { if (/^EHLO/i.test(l)) s.write('250-teste\r\n250 SIZE 1000\r\n'); }); }],
  ['127.0.0.1', P + 6, (s) => sobe(s)],
  ['127.0.0.2', P + 7, (s) => { fs.appendFileSync(log, '127.0.0.2\n'); s.destroy(); }],
  ['127.0.0.3', P + 7, (s) => { fs.appendFileSync(log, '127.0.0.3\n'); s.destroy(); }],
];
let prontos = 0;
for (const [h, p, fn] of servidores) net.createServer((s) => { s.on('error', () => {}); fn(s); }).listen(p, h, () => { if (++prontos === servidores.length) console.log('pronto'); });
setTimeout(() => process.exit(0), 90000); // nunca fica esquecido rodando

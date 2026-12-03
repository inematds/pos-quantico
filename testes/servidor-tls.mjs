#!/usr/bin/env node
// Servidor TLS de teste, só em localhost. Sobe um servidor por modo para o checa-tls medir sem internet.
// Uso: node testes/servidor-tls.mjs <cert.pem> <key.pem> <porta-inicial>
//   porta+0 X25519MLKEM768 · +1 SecP256r1MLKEM768 · +2 X25519 (clássico) · +3 TLS 1.2 com RSA transportando a chave · +4 TLS 1.2 DHE
import tls from 'node:tls';
import fs from 'node:fs';

const [cert, key, p0] = process.argv.slice(2);
const base = { cert: fs.readFileSync(cert), key: fs.readFileSync(key) };
const modos = [
  { ecdhCurve: 'X25519MLKEM768' },
  { ecdhCurve: 'SecP256r1MLKEM768' },
  { ecdhCurve: 'X25519' },
  { maxVersion: 'TLSv1.2', ciphers: 'AES256-GCM-SHA384' },
  { maxVersion: 'TLSv1.2', ciphers: 'DHE-RSA-AES256-GCM-SHA384', dhparam: 'auto' },
];
let prontos = 0;
modos.forEach((m, i) => tls.createServer({ ...base, ...m }, (s) => s.end())
  .listen(Number(p0) + i, '127.0.0.1', () => { if (++prontos === modos.length) console.log('pronto'); }));
setTimeout(() => process.exit(0), 60000); // nunca fica esquecido rodando

#!/usr/bin/env node
// Demo prática: como trocar RSA no SEU código por pós-quântico, sem biblioteca extra.
// Precisa de Node 24.7+ (OpenSSL 3.5): ML-KEM-768 e ML-DSA-65 nativos em node:crypto.
//
//   node kit/demo-pqc.mjs gerar     <pasta-chaves>
//   node kit/demo-pqc.mjs cifrar    <pasta-chaves> <arquivo> <saida.pqc>
//   node kit/demo-pqc.mjs decifrar  <pasta-chaves> <entrada.pqc> <saida>
//   node kit/demo-pqc.mjs assinar   <pasta-chaves> <arquivo> <saida.sig>
//   node kit/demo-pqc.mjs verificar <pasta-chaves> <arquivo> <arquivo.sig>
//   node kit/demo-pqc.mjs comparar          (RSA × pós-quântico: tamanhos e tempos)
//
// Cifra HÍBRIDA = X25519 + ML-KEM-768. As duas chaves secretas entram juntas no HKDF:
// para abrir, o atacante precisa quebrar AS DUAS. É o mesmo desenho do TLS (X25519MLKEM768)
// e do OpenSSH (mlkem768x25519). Assinatura = ML-DSA-65 (FIPS 204).
// Formato do .pqc é didático (JSON); em produção use HPKE (RFC 9180) quando a sua lib tiver.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const [cmd, ...a] = process.argv.slice(2);
const b64 = (b) => Buffer.from(b).toString('base64');
const deB64 = (s) => Buffer.from(s, 'base64');
const pem = (k, priv) => k.export(priv ? { type: 'pkcs8', format: 'pem' } : { type: 'spki', format: 'pem' });
const le = (dir, nome) => fs.readFileSync(path.join(dir, nome), 'utf8');

try { crypto.generateKeyPairSync('ml-kem-768'); } catch {
  console.error(`Este Node (${process.version}, OpenSSL ${process.versions.openssl}) não tem ML-KEM. Use Node 24.7+.`); process.exit(3);
}

function chaveSessao(ssX, ssK, ctK, ephPub) {
  // HKDF com as duas chaves secretas; salt amarra o resultado aos valores públicos trocados.
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.concat([ssX, ssK]), Buffer.concat([ctK, ephPub]), 'inema-pqc-demo-v1', 32));
}

const cmds = {
  gerar([dir]) {
    fs.mkdirSync(dir, { recursive: true });
    const kem = crypto.generateKeyPairSync('ml-kem-768');
    const x = crypto.generateKeyPairSync('x25519');
    const sig = crypto.generateKeyPairSync('ml-dsa-65');
    const arqs = { 'mlkem768.pub.pem': pem(kem.publicKey), 'mlkem768.key.pem': pem(kem.privateKey, 1),
      'x25519.pub.pem': pem(x.publicKey), 'x25519.key.pem': pem(x.privateKey, 1),
      'mldsa65.pub.pem': pem(sig.publicKey), 'mldsa65.key.pem': pem(sig.privateKey, 1) };
    for (const [n, c] of Object.entries(arqs)) fs.writeFileSync(path.join(dir, n), c, { mode: n.includes('.key.') ? 0o600 : 0o644 });
    console.log(`chaves em ${dir}: ${Object.keys(arqs).join(', ')}`);
  },
  cifrar([dir, entrada, saida]) {
    const pubK = crypto.createPublicKey(le(dir, 'mlkem768.pub.pem'));
    const pubX = crypto.createPublicKey(le(dir, 'x25519.pub.pem'));
    const { sharedKey: ssK, ciphertext: ctK } = crypto.encapsulate(pubK);
    const eph = crypto.generateKeyPairSync('x25519');
    const ssX = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: pubX });
    const ephPub = eph.publicKey.export({ type: 'spki', format: 'der' });
    const k = chaveSessao(ssX, ssK, ctK, ephPub);
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', k, iv);
    const dados = Buffer.concat([c.update(fs.readFileSync(entrada)), c.final()]);
    fs.writeFileSync(saida, JSON.stringify({ v: 'inema-pqc-demo-v1', kem: 'X25519+ML-KEM-768', cifra: 'AES-256-GCM',
      eph: b64(ephPub), ct_kem: b64(ctK), iv: b64(iv), tag: b64(c.getAuthTag()), dados: b64(dados) }));
    console.log(`cifrado: ${entrada} → ${saida} (X25519 + ML-KEM-768 → AES-256-GCM)`);
  },
  decifrar([dir, entrada, saida]) {
    const e = JSON.parse(fs.readFileSync(entrada, 'utf8'));
    const ssK = crypto.decapsulate(crypto.createPrivateKey(le(dir, 'mlkem768.key.pem')), deB64(e.ct_kem));
    const ephPub = deB64(e.eph);
    const ssX = crypto.diffieHellman({ privateKey: crypto.createPrivateKey(le(dir, 'x25519.key.pem')), publicKey: crypto.createPublicKey({ key: ephPub, format: 'der', type: 'spki' }) });
    const d = crypto.createDecipheriv('aes-256-gcm', chaveSessao(ssX, ssK, deB64(e.ct_kem), ephPub), deB64(e.iv));
    d.setAuthTag(deB64(e.tag));
    fs.writeFileSync(saida, Buffer.concat([d.update(deB64(e.dados)), d.final()]));
    console.log(`decifrado: ${entrada} → ${saida}`);
  },
  assinar([dir, arq, sig]) {
    fs.writeFileSync(sig, crypto.sign(null, fs.readFileSync(arq), crypto.createPrivateKey(le(dir, 'mldsa65.key.pem'))));
    console.log(`assinado com ML-DSA-65: ${sig}`);
  },
  verificar([dir, arq, sig]) {
    const ok = crypto.verify(null, fs.readFileSync(arq), crypto.createPublicKey(le(dir, 'mldsa65.pub.pem')), fs.readFileSync(sig));
    console.log(ok ? 'assinatura VÁLIDA (ML-DSA-65)' : 'assinatura INVÁLIDA'); process.exit(ok ? 0 : 1);
  },
  comparar() {
    const t = (f, n = 20) => { const i = process.hrtime.bigint(); for (let j = 0; j < n; j++) f(); return Number(process.hrtime.bigint() - i) / 1e6 / n; };
    const msg = crypto.randomBytes(32);
    const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
    const kem = crypto.generateKeyPairSync('ml-kem-768');
    const ed = crypto.generateKeyPairSync('ed25519');
    const dsa = crypto.generateKeyPairSync('ml-dsa-65');
    const der = (k) => k.export({ type: 'spki', format: 'der' }).length;
    const linhas = [
      ['Cifra/troca de chave', 'RSA-3072 OAEP', der(rsa.publicKey), crypto.publicEncrypt(rsa.publicKey, msg).length, t(() => crypto.generateKeyPairSync('rsa', { modulusLength: 3072 }), 3), t(() => crypto.privateDecrypt(rsa.privateKey, crypto.publicEncrypt(rsa.publicKey, msg)))],
      ['', 'ML-KEM-768', der(kem.publicKey), crypto.encapsulate(kem.publicKey).ciphertext.length, t(() => crypto.generateKeyPairSync('ml-kem-768')), t(() => crypto.decapsulate(kem.privateKey, crypto.encapsulate(kem.publicKey).ciphertext))],
      ['Assinatura', 'Ed25519', der(ed.publicKey), crypto.sign(null, msg, ed.privateKey).length, t(() => crypto.generateKeyPairSync('ed25519')), t(() => crypto.verify(null, msg, ed.publicKey, crypto.sign(null, msg, ed.privateKey)))],
      ['', 'ML-DSA-65', der(dsa.publicKey), crypto.sign(null, msg, dsa.privateKey).length, t(() => crypto.generateKeyPairSync('ml-dsa-65')), t(() => crypto.verify(null, msg, dsa.publicKey, crypto.sign(null, msg, dsa.privateKey)))],
    ];
    console.log('| Uso | Algoritmo | Chave pública (bytes) | Cifrado/assinatura (bytes) | Gerar chave (ms) | Operação ida+volta (ms) |');
    console.log('|---|---|---:|---:|---:|---:|');
    for (const l of linhas) console.log(`| ${l[0]} | ${l[1]} | ${l[2]} | ${l[3]} | ${l[4].toFixed(2)} | ${l[5].toFixed(3)} |`);
    console.log('\nLeitura: o pós-quântico é mais RÁPIDO que RSA, mas as chaves e assinaturas são MAIORES. O custo real da migração está no tamanho (pacotes, certificados, campos de banco), não na CPU.');
  },
};

if (!cmds[cmd]) { console.error(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n')); process.exit(2); }
cmds[cmd](a);

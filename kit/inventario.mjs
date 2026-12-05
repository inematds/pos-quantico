#!/usr/bin/env node
// Inventário criptográfico (só leitura). Procura onde a máquina e o código dependem de
// RSA e de outras chaves clássicas, e o que já está pronto para pós-quântico.
//
// Uso:
//   node kit/inventario.mjs [--ssh-dir DIR] [--certs DIR]... [--codigo DIR]... [--escopo escopo.txt] [--sem-sistema] [--saida arq.json]
//   --escopo: as linhas "codigo <pasta>" do escopo.txt entram como --codigo
//
// --sem-sistema  pula versões, sshd, host keys e GPG (útil em teste e em CI)
// Nada é alterado: o script só lê arquivos e roda comandos de consulta.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { classifica, ORDEM_PRIORIDADE } from './lib/classifica.mjs';
import { leEscopo, leAlvos } from './lib/escopo.mjs';

const args = process.argv.slice(2);
const opt = { certs: [], codigo: [], sshDir: path.join(os.homedir(), '.ssh'), sistema: true, saida: null };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--ssh-dir') opt.sshDir = args[++i];
  else if (a === '--certs') opt.certs.push(args[++i]);
  else if (a === '--codigo') opt.codigo.push(args[++i]);
  else if (a === '--escopo') { // as linhas 'codigo <pasta>' do escopo.txt entram como --codigo
    const f = args[++i];
    try { const t = fs.readFileSync(f, 'utf8'); leEscopo(t); opt.codigo.push(...leAlvos(t, path.dirname(path.resolve(f))).codigo.map(c => c.alvo).filter(p => fs.existsSync(p))); }
    catch (e) { console.error(`inventario: ${e.message}`); process.exit(2); }
  }
  else if (a === '--sem-sistema') opt.sistema = false;
  else if (a === '--saida') opt.saida = args[++i];
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1, 10).join('\n')); process.exit(0); }
  else { console.error(`opção desconhecida: ${a}`); process.exit(2); }
}

const itens = [];
const add = (o) => itens.push({ ...o, ...classifica(o) });
// devolve stdout+stderr (o `ssh -V` escreve no stderr); null se o comando não existe
const roda = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', timeout: 15000 }); if (r.error) return null; return ((r.stdout || '') + (r.stderr || '')) || null; };
const existe = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };

// ---------- 1. Capacidade das ferramentas instaladas ----------
const capacidade = {};
function versoes() {
  const ossl = roda('openssl', ['version']);
  if (ossl) {
    const m = ossl.match(/OpenSSL (\d+)\.(\d+)\.(\d+)/);
    const v = m ? m.slice(1).map(Number) : null;
    const pq = v && (v[0] > 3 || (v[0] === 3 && v[1] >= 5));
    capacidade.openssl = { versao: ossl.trim(), ml_kem: !!pq };
    itens.push({ tipo: 'ferramenta', local: 'openssl (sistema)', algoritmo: ossl.trim(), uso: 'capacidade',
      estado: pq ? 'pos-quantico' : 'vulneravel', prioridade: pq ? 'info' : 'alta',
      motivo: pq ? 'OpenSSL 3.5+: ML-KEM, ML-DSA e TLS híbrido nativos' : 'OpenSSL < 3.5: sem ML-KEM. nginx/apache/curl ligados a ele não negociam TLS pós-quântico' });
  }
  const ssh = roda('ssh', ['-V']);
  if (ssh) {
    const kex = roda('ssh', ['-Q', 'kex']) || '';
    const temMlkem = /mlkem768x25519/.test(kex), temSntrup = /sntrup761x25519/.test(kex);
    capacidade.openssh = { versao: ssh.trim().split(',')[0], mlkem768x25519: temMlkem, sntrup761x25519: temSntrup };
    itens.push({ tipo: 'ferramenta', local: 'ssh (cliente)', algoritmo: ssh.trim().split(',')[0], uso: 'capacidade',
      estado: temMlkem || temSntrup ? 'pq-hibrido' : 'vulneravel',
      prioridade: temMlkem ? 'info' : temSntrup ? 'baixa' : 'alta',
      motivo: temMlkem ? 'OpenSSH 9.9+: mlkem768x25519 disponível (padrão no 10.0)'
        : temSntrup ? 'OpenSSH 9.0–9.8: só sntrup761x25519 (híbrido, ok). Atualizar para 10.x traz o padrão NIST mlkem768x25519'
          : 'OpenSSH < 9.0: sem troca de chave pós-quântica' });
  }
  const node = process.versions.openssl;
  let nodePq = false;
  try { crypto.generateKeyPairSync('ml-kem-768'); nodePq = true; } catch { /* sem suporte */ }
  capacidade.node = { versao: process.version, openssl: node, ml_kem: nodePq };
  itens.push({ tipo: 'ferramenta', local: 'node', algoritmo: `${process.version} (OpenSSL ${node})`, uso: 'capacidade',
    estado: nodePq ? 'pos-quantico' : 'vulneravel', prioridade: nodePq ? 'info' : 'baixa',
    motivo: nodePq ? 'Node com ML-KEM/ML-DSA: as checagens TLS do kit medem PQ de verdade' : 'Node sem ML-KEM: checa-tls vai responder nao-testado' });
}

// ---------- 2. Servidor SSH desta máquina ----------
function sshd() {
  for (const f of fs.existsSync('/etc/ssh') ? fs.readdirSync('/etc/ssh') : []) {
    if (!/^ssh_host_.*_key\.pub$/.test(f)) continue;
    const p = path.join('/etc/ssh', f);
    const l = roda('ssh-keygen', ['-lf', p]);
    const m = l && l.match(/^(\d+)\s+\S+\s+.*\((\w+)\)/);
    if (m) add({ tipo: 'ssh-host-key', local: p, algoritmo: m[2], bits: Number(m[1]), uso: 'autenticacao' });
  }
  const conf = ['/etc/ssh/sshd_config', ...(existe('/etc/ssh/sshd_config.d') ? fs.readdirSync('/etc/ssh/sshd_config.d').map(f => `/etc/ssh/sshd_config.d/${f}`) : [])];
  for (const c of conf) {
    let txt; try { txt = fs.readFileSync(c, 'utf8'); } catch { continue; }
    const m = txt.match(/^\s*KexAlgorithms\s+(\S+)/mi);
    if (m) {
      const primeiro = m[1].replace(/^[+^-]/, '').split(',')[0];
      add({ tipo: 'sshd-kex', local: c, algoritmo: primeiro, uso: 'troca-de-chave', detalhe: `KexAlgorithms ${m[1]}` });
    }
  }
}

// ---------- 3. Chaves SSH do usuário ----------
function chavesSsh(dir) {
  if (!existe(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f.endsWith('.pub')) {
      const l = roda('ssh-keygen', ['-lf', p]);
      const m = l && l.match(/^(\d+)\s+\S+\s+.*\((\w+[-\w]*)\)/);
      if (m) add({ tipo: 'ssh-chave-usuario', local: p, algoritmo: m[2], bits: Number(m[1]), uso: 'autenticacao' });
    }
    if (f === 'authorized_keys') {
      const linhas = fs.readFileSync(p, 'utf8').split('\n').filter(x => x.trim() && !x.startsWith('#'));
      const cont = {};
      for (const ln of linhas) { const t = (ln.match(/(ssh-rsa|ssh-dss|ecdsa-sha2-\S+|ssh-ed25519|sk-\S+)/) || [])[1] || 'desconhecido'; cont[t] = (cont[t] || 0) + 1; }
      for (const [t, n] of Object.entries(cont)) add({ tipo: 'ssh-authorized-keys', local: p, algoritmo: t, uso: 'autenticacao', detalhe: `${n} chave(s)` });
    }
  }
}

// ---------- 4. Certificados ----------
function certificados(dir) {
  const ver = (p, prof = 0) => {
    if (prof > 6) return;
    let st; try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) { for (const f of fs.readdirSync(p)) ver(path.join(p, f), prof + 1); return; }
    if (!/\.(pem|crt|cer)$/i.test(p) || st.size > 200000) return;
    let txt; try { txt = fs.readFileSync(p, 'utf8'); } catch { return; }
    const bloco = txt.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/);
    if (!bloco) return;
    try {
      const x = new crypto.X509Certificate(bloco[0]);
      const k = x.publicKey; const d = k.asymmetricKeyDetails || {};
      const bits = d.modulusLength || null;
      const alg = k.asymmetricKeyType === 'ec' ? `ecdsa-${d.namedCurve}` : k.asymmetricKeyType;
      add({ tipo: 'certificado', local: p, algoritmo: alg, bits, uso: 'assinatura',
        detalhe: `${x.subject.split('\n').find(s => s.startsWith('CN=')) || x.subject.split('\n')[0]} · vence ${new Date(x.validTo).toISOString().slice(0, 10)}` });
    } catch (e) { itens.push({ tipo: 'certificado', local: p, algoritmo: '?', estado: 'nao-testado', prioridade: 'info', motivo: `não consegui ler: ${e.message}` }); }
  };
  ver(dir);
}

// ---------- 5. GPG ----------
function gpg() {
  const out = roda('gpg', ['--list-keys', '--with-colons']);
  if (!out) return;
  const nomes = { 1: 'rsa', 2: 'rsa', 3: 'rsa', 16: 'elgamal', 17: 'dsa', 18: 'ecdh', 19: 'ecdsa', 22: 'eddsa' };
  for (const ln of out.split('\n')) {
    const c = ln.split(':');
    if (c[0] !== 'pub' && c[0] !== 'sub') continue;
    const alg = nomes[c[3]] || `algo-${c[3]}`;
    const cifra = /e/.test(c[11] || '');
    add({ tipo: 'gpg', local: `gpg ${c[0]} ${c[4]}`, algoritmo: alg, bits: Number(c[2]) || null, uso: cifra ? 'cifra' : 'assinatura' });
  }
}

// ---------- 6. Código ----------
const PADROES = [
  { re: /publicEncrypt|RSA_public_encrypt|PKCS1_OAEP|padding\.OAEP|EncryptOAEP|EncryptPKCS1v15|RSA\/ECB|rsa\.encrypt\(|RSA-OAEP/, algoritmo: 'rsa', uso: 'cifra', nome: 'cifra com RSA' },
  { re: /createECDH|createDiffieHellman|ECDH\(|X25519PrivateKey|x25519\.|ec\.ECDH|DiffieHellman|crypto_box|nacl\.box|KeyAgreement\.getInstance/, algoritmo: 'ecdh', uso: 'troca-de-chave', nome: 'troca de chave clássica' },
  { re: /generateKeyPair(Sync)?\(\s*['"]rsa|rsa\.generate_private_key|RSA\.generate\(|rsa\.GenerateKey|KeyPairGenerator\.getInstance\("RSA"|\bRS256\b|\bPS256\b|RSA_sign|sha256WithRSA/, algoritmo: 'rsa', uso: 'assinatura', nome: 'chave/assinatura RSA' },
  { re: /\bES256\b|\bES384\b|\bEdDSA\b|ed25519\.|Ed25519PrivateKey|ecdsa\.|ec\.generate_private_key|secp256k1|prime256v1|generateKeyPair(Sync)?\(\s*['"](ec|ed25519)/, algoritmo: 'ecdsa', uso: 'assinatura', nome: 'assinatura de curva elíptica' },
  { re: /ml-kem|ML_KEM|mlkem|ml-dsa|ML_DSA|mldsa|slh-dsa|liboqs|oqs\.|X25519MLKEM768/i, algoritmo: 'ml-kem', uso: 'troca-de-chave', nome: 'já usa pós-quântico' },
];
const EXT = /\.(js|mjs|cjs|ts|tsx|jsx|py|go|java|kt|rb|php|cs|rs|c|cc|cpp|h|swift|sh|yaml|yml|toml|conf|json)$/i;
const PULAR = new Set(['node_modules', '.git', 'dist', 'build', 'vendor', '.venv', 'venv', '__pycache__', '.next', 'target']);
function codigo(dir) {
  const achados = new Map();
  const ver = (p, prof = 0) => {
    if (prof > 12) return;
    let st; try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) { if (PULAR.has(path.basename(p))) return; for (const f of fs.readdirSync(p)) ver(path.join(p, f), prof + 1); return; }
    if (!EXT.test(p) || st.size > 1_000_000) return;
    const linhas = fs.readFileSync(p, 'utf8').split('\n');
    linhas.forEach((ln, i) => {
      for (const pd of PADROES) {
        if (!pd.re.test(ln)) continue;
        const k = `${p}|${pd.nome}`;
        if (!achados.has(k)) achados.set(k, { pd, p, linhas: [] });
        achados.get(k).linhas.push(i + 1);
      }
    });
  };
  ver(dir);
  for (const { pd, p, linhas } of achados.values()) {
    add({ tipo: 'codigo', local: `${p}:${linhas[0]}`, algoritmo: pd.algoritmo, uso: pd.uso, detalhe: `${pd.nome} (${linhas.length} linha(s): ${linhas.slice(0, 5).join(', ')}${linhas.length > 5 ? '…' : ''})` });
  }
}

// ---------- roda ----------
if (opt.sistema) { versoes(); sshd(); gpg(); for (const d of ['/etc/letsencrypt/live', '/etc/nginx', '/etc/apache2', '/etc/caddy']) if (existe(d)) certificados(d); }
chavesSsh(opt.sshDir);
for (const d of opt.certs) certificados(d);
for (const d of opt.codigo) codigo(d);

itens.sort((a, b) => ORDEM_PRIORIDADE[a.prioridade] - ORDEM_PRIORIDADE[b.prioridade]);
const resumo = itens.reduce((r, i) => (r[i.prioridade] = (r[i.prioridade] || 0) + 1, r), {});
const saida = { kit: 'pos-quantico', tipo: 'inventario', gerado_em: new Date().toISOString(), maquina: os.hostname(), capacidade, resumo, itens };
const json = JSON.stringify(saida, null, 2);
if (opt.saida) { fs.mkdirSync(path.dirname(path.resolve(opt.saida)), { recursive: true }); fs.writeFileSync(opt.saida, json); console.error(`inventário: ${itens.length} itens · alta ${resumo.alta || 0} · média ${resumo.media || 0} → ${opt.saida}`); }
else console.log(json);

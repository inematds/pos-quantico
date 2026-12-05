// Escopo autorizado: o que o kit pode medir sozinho.
//
// Arquivo escopo.txt, uma regra por linha ('#' é comentário):
//   dentro inema.club          o domínio e todos os subdomínios
//   dentro *.inema.club        só os subdomínios
//   dentro 192.168.1.0/24      faixa IPv4
//   dentro 127.0.0.1           um IP (ou localhost)
//   dentro db.interno:5432     só aquela porta
//   fora   legado.inema.club   'fora' vence 'dentro'
//
// Sem regra que case: 'pendente' (achado, mas ninguém autorizou medir).
// O nome é comparado como texto: o kit não resolve DNS para decidir o escopo.
//
// Desde a 1.2.2 o escopo.txt também guarda o que procurar e medir em toda rodada,
// sem precisar repetir no comando (vale como autorização, e 'fora' continua vencendo):
//   site   inema.club                   como --sites (https; também smtp://, imap://, pop3://, postgres://)
//   ssh    srv.empresa.com.br           como --ssh
//   codigo /srv/app                     como --codigo (pasta relativa = relativa ao escopo.txt)

import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

// esquema aceito em 'site' e em --sites → [protocolo, porta padrão]
const ESQ_INFORMADO = { https: ['tls', 443], tls: ['tls', 443], smtp: ['smtp', 587], imap: ['imap', 143], pop3: ['pop3', 110], postgres: ['postgres', 5432], postgresql: ['postgres', 5432] };

// site/ssh informado (no escopo.txt ou no comando) → endpoint e protocolo
export function endpointInformado(alvo, ssh = false) {
  const esq = (String(alvo).match(/^([a-z0-9]+):\/\//i) || [])[1]?.toLowerCase();
  const limpo = String(alvo).replace(/^[a-z0-9]+:\/\//i, '').replace(/\/.*$/, '').toLowerCase().replace(/^localhost(?=:|$)/, '127.0.0.1');
  const [protocolo, padrao] = ssh ? ['ssh', 22] : (ESQ_INFORMADO[esq] || ['tls', 443]);
  return { endpoint: /:\d+$/.test(limpo) ? limpo : `${limpo}:${padrao}`, protocolo };
}

// linhas site/ssh/codigo; base = pasta do escopo.txt (para 'codigo' relativo)
export function leAlvos(texto, base = '.') {
  const alvos = { sites: [], ssh: [], codigo: [] };
  String(texto).split('\n').forEach((linha, i) => {
    const l = linha.replace(/#.*/, '').trim();
    const m = l.match(/^(site|ssh|codigo)\s+(.+)$/i); if (!m) return;
    const tipo = m[1].toLowerCase(), alvo = m[2].trim(), onde = `escopo.txt:${i + 1}`;
    if (tipo === 'codigo') alvos.codigo.push({ alvo: path.resolve(base, alvo.replace(/^~(?=\/|$)/, os.homedir())), onde });
    else (tipo === 'site' ? alvos.sites : alvos.ssh).push({ alvo, onde });
  });
  return alvos;
}

export function leEscopo(texto) {
  const regras = [];
  for (const linha of String(texto).split('\n')) {
    const l = linha.replace(/#.*/, '').trim();
    if (!l) continue;
    const a = l.match(/^(site|ssh|codigo)\s+(.+)$/i);
    if (a) {
      const tipo = a[1].toLowerCase(), alvo = a[2].trim();
      if (tipo === 'codigo') continue;
      const esq = (alvo.match(/^([a-z0-9]+):\/\//i) || [])[1]?.toLowerCase();
      const host = alvo.replace(/^[a-z0-9]+:\/\//i, '').replace(/\/.*$/, '');
      if (/\s/.test(alvo) || !/^[a-z0-9.\-_]+(:\d+)?$/i.test(host) || (esq && (tipo === 'ssh' ? esq !== 'ssh' : !ESQ_INFORMADO[esq])))
        throw new Error(`linha inválida no escopo: "${linha.trim()}" (formato: site <domínio ou esquema://domínio[:porta]> · ssh <servidor[:porta]> · codigo <pasta>)`);
      continue;
    }
    const m = l.match(/^(dentro|fora)\s+(\S+)$/i);
    if (!m) throw new Error(`linha inválida no escopo: "${linha.trim()}" (formato: dentro|fora <domínio, IP, faixa/NN ou host:porta>; site, ssh ou codigo <alvo>)`);
    const alvo = m[2].toLowerCase();
    if (alvo.includes('/')) {
      const [ip, n] = alvo.split('/');
      if (!net.isIPv4(ip) || !(Number(n) >= 0 && Number(n) <= 32)) throw new Error(`faixa inválida no escopo: "${linha.trim()}" (só IPv4, ex.: 192.168.1.0/24)`);
    }
    regras.push({ tipo: m[1].toLowerCase(), alvo, linha: linha.trim() });
  }
  return regras;
}

const ipNum = (ip) => ip.split('.').reduce((a, b) => a * 256 + Number(b), 0);

export function separaEndpoint(ep) {
  const m = String(ep).match(/^\[?([^\]]+?)\]?(?::(\d+))?$/);
  return { host: (m ? m[1] : ep).toLowerCase(), porta: m && m[2] ? Number(m[2]) : null };
}

function casaRegra(host, porta, alvo) {
  let a = alvo, p = null;
  const mp = alvo.match(/^(.+):(\d+)$/);
  if (mp && !alvo.includes('/')) { a = mp[1]; p = Number(mp[2]); }
  if (p !== null && p !== porta) return false;
  if (a.includes('/')) {
    if (!net.isIPv4(host)) return false;
    const [ip, n] = a.split('/'); const bits = Number(n);
    const masc = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((ipNum(host) & masc) >>> 0) === ((ipNum(ip) & masc) >>> 0);
  }
  const local = (h) => (h === 'localhost' || h === '::1' ? '127.0.0.1' : h);
  if (net.isIP(a) || a === 'localhost') return local(host) === local(a);
  if (a.startsWith('*.')) return host.endsWith(a.slice(1));
  return host === a || host.endsWith('.' + a);
}

// devolve 'dentro' | 'fora' | 'pendente'
export function noEscopo(endpoint, regras) {
  if (!regras || !regras.length) return 'pendente';
  const { host, porta } = separaEndpoint(endpoint);
  if (regras.some(r => r.tipo === 'fora' && casaRegra(host, porta, r.alvo))) return 'fora';
  if (regras.some(r => r.tipo === 'dentro' && casaRegra(host, porta, r.alvo))) return 'dentro';
  return 'pendente';
}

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

import net from 'node:net';

export function leEscopo(texto) {
  const regras = [];
  for (const linha of String(texto).split('\n')) {
    const l = linha.replace(/#.*/, '').trim();
    if (!l) continue;
    const m = l.match(/^(dentro|fora)\s+(\S+)$/i);
    if (!m) throw new Error(`linha inválida no escopo: "${linha.trim()}" (formato: dentro|fora <domínio, IP, faixa/NN ou host:porta>)`);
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

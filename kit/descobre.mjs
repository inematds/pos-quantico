#!/usr/bin/env node
// Descoberta local de endpoints (só leitura, sem rede).
// Procura onde esta máquina e o seu código falam com outros sistemas, e diz de onde tirou cada um.
//
// Uso: node kit/descobre.mjs [--escopo escopo.txt] [--codigo DIR]... [--ssh-dir DIR] [--web DIR]...
//                            [--sem-sistema] [--saida descoberta.json]
//
// Fontes: ~/.ssh/config e known_hosts (as entradas com hash não dão para ler), portas abertas
// nesta máquina (ss), configs do nginx/apache/caddy, portas publicadas do Docker e endereços
// no código e nos .env. Do .env e das URLs só sai protocolo, host e porta: usuário, senha,
// caminho e parâmetros são descartados antes de qualquer coisa ser gravada.
// --sem-sistema pula ss, Docker, /etc e o known_hosts global (útil em teste).

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { leEscopo, leAlvos, endpointInformado, noEscopo } from './lib/escopo.mjs';

// porta → protocolo que o kit sabe medir (ou o nome do que ele não mede)
export const PORTA = {
  22: 'ssh', 2222: 'ssh',
  443: 'tls', 8443: 'tls', 993: 'tls', 995: 'tls', 465: 'tls', 636: 'tls', 853: 'tls', 8883: 'tls',
  5671: 'tls', 6443: 'tls', 2376: 'tls', 9093: 'tls', 5986: 'tls',
  25: 'smtp', 587: 'smtp', 143: 'imap', 110: 'pop3', 5432: 'postgres',
  21: 'nao-suportado:ftp', 389: 'nao-suportado:ldap', 3306: 'nao-suportado:mysql', 27017: 'nao-suportado:mongodb',
  6379: 'nao-suportado:redis', 3389: 'nao-suportado:rdp', 5900: 'nao-suportado:vnc', 1194: 'nao-suportado:openvpn',
  5222: 'nao-suportado:xmpp', 1433: 'nao-suportado:sqlserver', 1521: 'nao-suportado:oracle',
};
// esquema de URL → [protocolo, porta padrão]
const ESQUEMA = {
  https: ['tls', 443], wss: ['tls', 443], ldaps: ['tls', 636], imaps: ['tls', 993], pop3s: ['tls', 995],
  smtps: ['tls', 465], mqtts: ['tls', 8883], amqps: ['tls', 5671], rediss: ['tls', 6379], tls: ['tls', 443],
  ssh: ['ssh', 22], sftp: ['ssh', 22], smtp: ['smtp', 587], imap: ['imap', 143], pop3: ['pop3', 110],
  postgres: ['postgres', 5432], postgresql: ['postgres', 5432],
  mysql: ['nao-suportado:mysql', 3306], mongodb: ['nao-suportado:mongodb', 27017], 'mongodb+srv': ['nao-suportado:mongodb', 27017],
  redis: ['nao-suportado:redis', 6379], amqp: ['nao-suportado:amqp', 5672], mqtt: ['nao-suportado:mqtt', 1883],
  ldap: ['nao-suportado:ldap', 389], ftp: ['nao-suportado:ftp', 21],
};
const PLACEHOLDER = /^(example\.(com|org|net)|.*\.example(\.com)?|.*\.invalid|.*\.test|host|hostname|your[-_.]?\w*|seu[-_.]?\w*|xxx+|0\.0\.0\.0)$/i;

export function descobre({ escopo = null, codigo = [], sshDir = path.join(os.homedir(), '.ssh'), web = [], sistema = true } = {}) {
  const mapa = new Map(); const avisos = []; const portasSemProtocolo = new Map();
  const add = (host, porta, protocolo, fonte, onde) => {
    host = String(host).toLowerCase().replace(/\.$/, '');
    if (!host || PLACEHOLDER.test(host) || /[${}<>%]/.test(host) || !/^[a-z0-9.:_-]+$/.test(host) || !/[a-z0-9]/.test(host)) return;
    if (host === 'localhost' || host === '::1' || host === '0.0.0.0' || host === '::' || host === '*') host = '127.0.0.1';
    const ep = `${host.includes(':') ? `[${host}]` : host}:${porta}`;
    if (!protocolo) { const s = portasSemProtocolo.get(ep) || []; s.push({ fonte, onde }); portasSemProtocolo.set(ep, s); return; }
    const e = mapa.get(ep) || { endpoint: ep, protocolo, origens: [] };
    if (e.protocolo !== protocolo && /^nao-suportado|desconhecido/.test(e.protocolo)) e.protocolo = protocolo;
    if (!e.origens.some(o => o.fonte === fonte && o.onde === onde)) e.origens.push({ fonte, onde });
    mapa.set(ep, e);
  };
  const le = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
  // escopo.txt: regras dentro/fora e, desde a 1.2.2, os sites, servidores SSH e pastas de código de toda rodada
  const textoEscopo = escopo ? fs.readFileSync(escopo, 'utf8') : null;
  const regras = textoEscopo !== null ? leEscopo(textoEscopo) : null;
  const alvos = textoEscopo !== null ? leAlvos(textoEscopo, path.dirname(path.resolve(escopo))) : { sites: [], ssh: [], codigo: [] };
  for (const c of alvos.codigo) { if (fs.existsSync(c.alvo)) codigo = [...codigo, c.alvo]; else avisos.push(`pasta de código do escopo não existe: ${c.alvo} (${c.onde})`); }

  // 1. ~/.ssh/config: Host / HostName / Port
  const cfg = le(path.join(sshDir, 'config'));
  if (cfg) {
    let bloco = null; const blocos = [];
    cfg.split('\n').forEach((ln, i) => {
      const m = ln.replace(/#.*/, '').trim().match(/^(\w+)\s*=?\s*(.+)$/);
      if (!m) return;
      const k = m[1].toLowerCase();
      if (k === 'host' || k === 'match') { bloco = { nomes: k === 'host' ? m[2].split(/\s+/) : [], linha: i + 1 }; blocos.push(bloco); }
      else if (bloco && k === 'hostname') bloco.hostname = m[2].trim();
      else if (bloco && k === 'port') bloco.porta = Number(m[2]);
    });
    for (const b of blocos) {
      const nome = b.hostname || b.nomes.find(n => !/[*?!]/.test(n));
      if (nome && !/[*?%]/.test(nome)) add(nome, b.porta || 22, 'ssh', 'ssh-config', `${path.join(sshDir, 'config')}:${b.linha}`);
    }
  }

  // 2. known_hosts: só as entradas em texto; as com hash (|1|) não dão para reverter
  const kh = [path.join(sshDir, 'known_hosts'), ...(sistema ? ['/etc/ssh/ssh_known_hosts'] : [])];
  for (const f of kh) {
    const txt = le(f); if (!txt) continue;
    let hash = 0;
    txt.split('\n').forEach((ln, i) => {
      const t = ln.trim(); if (!t || t.startsWith('#')) return;
      const campos = t.split(/\s+/); const nomes = campos[0].startsWith('@') ? campos[1] : campos[0];
      if (!nomes) return;
      if (nomes.startsWith('|1|')) { hash++; return; }
      for (const n of nomes.split(',')) {
        const m = n.match(/^\[([^\]]+)\]:(\d+)$/);
        add(m ? m[1] : n, m ? Number(m[2]) : 22, 'ssh', 'known_hosts', `${f}:${i + 1}`);
      }
    });
    if (hash) avisos.push(`${hash} entrada(s) com hash em ${f} não dão para ler (HashKnownHosts): esses servidores só aparecem se vierem de outra fonte`);
  }

  // 3. portas abertas nesta máquina
  if (sistema) {
    const r = spawnSync('ss', ['-Htln'], { encoding: 'utf8', timeout: 10000 });
    if (r.status === 0) {
      for (const ln of r.stdout.split('\n')) {
        const local = ln.trim().split(/\s+/)[3]; if (!local) continue;
        const m = local.match(/^(.*):(\d+)$/); if (!m) continue;
        let h = m[1].replace(/^\[|\]$/g, '').replace(/%.*$/, '');
        if (h === '0.0.0.0' || h === '*' || h === '::' || h === '::1' || h.startsWith('127.')) h = '127.0.0.1';
        add(h, Number(m[2]), PORTA[m[2]] || null, 'porta-aberta', 'ss -tln');
      }
    } else avisos.push('não consegui listar as portas abertas (comando ss ausente)');
  }

  // 4. Docker: portas publicadas, com o protocolo pela porta de dentro do container
  if (sistema) {
    const r = spawnSync('docker', ['ps', '--format', '{{.Names}}|{{.Ports}}'], { encoding: 'utf8', timeout: 10000 });
    if (r.status === 0) {
      for (const ln of r.stdout.split('\n')) {
        const [nome, portas] = ln.split('|'); if (!portas) continue;
        for (const p of portas.split(', ')) {
          const m = p.match(/^(?:\[?([0-9a-f.:]+)\]?):(\d+)->(\d+)\/tcp$/); if (!m) continue;
          if (m[1].includes(':') && m[1] !== '::') continue;
          add(m[1] === '::' || m[1] === '0.0.0.0' ? '127.0.0.1' : m[1], Number(m[2]), PORTA[m[3]] || null, 'docker', `container ${nome} (porta ${m[3]})`);
        }
      }
    } else if (!r.error) avisos.push('Docker instalado, mas sem permissão para listar containers (docker ps): as portas dele só aparecem pela lista de portas abertas');
  }

  // 5. nginx / apache / caddy: nomes servidos com TLS
  const dirsWeb = [...web, ...(sistema ? ['/etc/nginx', '/etc/apache2', '/etc/httpd', '/etc/caddy'] : [])];
  const arquivos = (d, prof = 0, acc = []) => { if (prof > 4) return acc; let st; try { st = fs.statSync(d); } catch { return acc; }
    if (st.isFile()) { acc.push(d); return acc; }
    if (st.isDirectory()) for (const f of fs.readdirSync(d)) arquivos(path.join(d, f), prof + 1, acc); return acc; };
  for (const d of dirsWeb) for (const f of arquivos(d)) {
    const txt = le(f); if (!txt || txt.length > 500000) continue;
    const linhas = txt.split('\n');
    // nginx: server { listen 443 ssl; server_name a b; }
    if (/server_name/.test(txt)) {
      const temTls = /listen\s+[^;]*(443|ssl)/.test(txt);
      const porta = Number((txt.match(/listen\s+(?:[\d.:[\]]+:)?(\d+)[^;]*ssl/) || [])[1] || 443);
      linhas.forEach((ln, i) => { const m = ln.match(/^\s*server_name\s+([^;]+);/); if (m && temTls) for (const n of m[1].trim().split(/\s+/)) if (n !== '_' && !/^[~^]/.test(n) && !n.includes('*')) add(n, porta, 'tls', 'nginx', `${f}:${i + 1}`); });
    }
    // apache: ServerName/ServerAlias num VirtualHost com SSL
    if (/ServerName|ServerAlias/i.test(txt) && /SSLEngine\s+on|:443>/i.test(txt)) {
      linhas.forEach((ln, i) => { const m = ln.match(/^\s*Server(?:Name|Alias)\s+(.+)$/i); if (m) for (const n of m[1].trim().split(/\s+/)) if (!n.includes('*')) add(n.replace(/:\d+$/, ''), 443, 'tls', 'apache', `${f}:${i + 1}`); });
    }
    // caddy: "a.com, b.com {" no começo da linha = site com HTTPS automático
    if (/caddy/i.test(f)) {
      linhas.forEach((ln, i) => { const m = ln.match(/^([a-z0-9.*,:\s-]+)\{\s*$/i); if (m) for (const n of m[1].split(/[,\s]+/).filter(Boolean)) { if (n.includes('*') || n.startsWith(':') || /^https?:/.test(n)) continue; const [h, p] = n.split(':'); if (h.includes('.')) add(h, Number(p || 443), 'tls', 'caddy', `${f}:${i + 1}`); } });
    }
  }

  // 6. código e .env: só esquema, host e porta das URLs
  const EXT = /(\.(js|mjs|cjs|ts|tsx|jsx|py|go|java|kt|rb|php|cs|rs|c|cc|cpp|h|swift|sh|ya?ml|toml|conf|ini|properties|json|tf|xml)|(^|\/)\.env(\.[\w-]+)?|(^|\/)Dockerfile)$/i;
  const PULAR = new Set(['node_modules', '.git', 'dist', 'build', 'vendor', '.venv', 'venv', '__pycache__', '.next', 'target', 'saida']);
  // pega o endereço inteiro até espaço ou aspas; usuário e senha são descartados aqui
  const URL_RE = /\b([a-z][a-z0-9+.-]{1,15}):\/\/([^\s'"`<>]+)/gi;
  let ambiguas = 0;
  const autoridade = (resto) => {
    const corte = resto.search(/[/?#]/); const aut = corte < 0 ? resto : resto.slice(0, corte);
    // senha com @, / ou # deixa a URL ambígua: o host pode ser pedaço da senha. Descarta.
    // '@' logo depois de '/' é caminho (pacote npm @escopo, perfil /@nome), não senha
    if ((aut.match(/@/g) || []).length > 1 || (corte >= 0 && /[^/]@/.test(resto.slice(corte)) && !aut.includes('@'))) return null;
    const hp = aut.slice(aut.lastIndexOf('@') + 1);
    const m = hp.match(/^(\[[0-9a-f:]+\]|[a-z0-9_.-]+)(?::(\d{1,5}))?$/i);
    return m ? { host: m[1].replace(/^\[|\]$/g, ''), porta: m[2] } : null;
  };
  const veCodigo = (p, prof = 0) => {
    if (prof > 12) return;
    let st; try { st = fs.statSync(p); } catch { return; }
    if (st.isDirectory()) { if (PULAR.has(path.basename(p))) return; for (const f of fs.readdirSync(p)) veCodigo(path.join(p, f), prof + 1); return; }
    if (!EXT.test(p) || /lock/i.test(path.basename(p)) || st.size > 1_000_000) return;
    const txt = le(p); if (!txt) return;
    txt.split('\n').forEach((ln, i) => {
      for (const m of ln.matchAll(URL_RE)) {
        const esq = m[1].toLowerCase(); const e = ESQUEMA[esq]; if (!e) continue;
        const a = autoridade(m[2]); if (!a) { ambiguas++; continue; }
        const porta = Number(a.porta || e[1]);
        add(a.host, porta, esq === 'https' || esq === 'wss' ? (PORTA[porta] && PORTA[porta] !== 'ssh' ? PORTA[porta] : 'tls') : e[0], /(^|\/)\.env/.test(p) ? 'env' : 'codigo', `${p}:${i + 1}`);
      }
    });
  };
  for (const d of codigo) veCodigo(d);
  if (ambiguas) avisos.push(`${ambiguas} endereço(s) no código descartados: a URL tem @ fora do lugar (senha com @, / ou #) e o host ficaria incerto (nada dela foi gravado)`);

  for (const [ep, origens] of portasSemProtocolo) if (mapa.has(ep)) mapa.get(ep).origens.unshift(...origens);
  // o que está escrito no escopo.txt como site/ssh entra sempre, mesmo sem aparecer na máquina ou no código
  const informados = new Set();
  for (const [lista, ssh] of [[alvos.sites, false], [alvos.ssh, true]]) for (const { alvo, onde } of lista) {
    const { endpoint, protocolo } = endpointInformado(alvo, ssh);
    const e = mapa.get(endpoint) || { endpoint, protocolo, origens: [] };
    e.protocolo = protocolo; e.origens.push({ fonte: 'escopo', onde }); mapa.set(endpoint, e); informados.add(endpoint);
  }
  const endpoints = [...mapa.values()].map(e => {
    const n = noEscopo(e.endpoint, regras);
    return { ...e, escopo: informados.has(e.endpoint) && n !== 'fora' ? 'dentro' : n };
  })
    .sort((a, b) => a.endpoint.localeCompare(b.endpoint));
  const semProtocolo = [...portasSemProtocolo.entries()].filter(([ep]) => !mapa.has(ep)).map(([endpoint, origens]) => ({ endpoint, origens }));
  return { kit: 'pos-quantico', tipo: 'descoberta', gerado_em: new Date().toISOString(), maquina: os.hostname(), escopo: escopo || null, endpoints, sem_protocolo: semProtocolo, avisos };
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const opt = { codigo: [], web: [], sistema: true }; let saida = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--escopo') opt.escopo = args[++i];
    else if (a === '--codigo') opt.codigo.push(args[++i]);
    else if (a === '--ssh-dir') opt.sshDir = args[++i];
    else if (a === '--web') opt.web.push(args[++i]);
    else if (a === '--sem-sistema') opt.sistema = false;
    else if (a === '--saida') saida = args[++i];
    else { console.error(`opção desconhecida: ${a}`); process.exit(2); }
  }
  const r = descobre(opt);
  for (const e of r.endpoints) console.error(`${e.escopo.padEnd(9)} ${e.protocolo.padEnd(22)} ${e.endpoint.padEnd(34)} ${[...new Set(e.origens.map(o => o.fonte))].join(', ')}`);
  if (r.sem_protocolo.length) console.error(`+ ${r.sem_protocolo.length} porta(s) aberta(s) sem protocolo conhecido (não medidas): ${r.sem_protocolo.slice(0, 12).map(e => e.endpoint.split(':').pop()).join(' ')}${r.sem_protocolo.length > 12 ? ' …' : ''}`);
  for (const a of r.avisos) console.error(`aviso: ${a}`);
  const n = (s) => r.endpoints.filter(e => e.escopo === s).length;
  console.error(`descoberta: ${r.endpoints.length} endpoint(s) · dentro do escopo ${n('dentro')} · pendente ${n('pendente')} · fora ${n('fora')}${r.escopo ? '' : ' (sem escopo.txt: nada será medido sozinho)'}`);
  const json = JSON.stringify(r, null, 2);
  if (saida) fs.writeFileSync(saida, json); else console.log(json);
}

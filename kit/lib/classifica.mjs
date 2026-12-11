// Classificação comum a todas as ferramentas do kit.
// Regra central: o que é "troca de chave" ou "cifra com chave pública" corre o risco
// "colher agora, decifrar depois" (HNDL) e é prioridade ALTA. Assinatura/autenticação
// só cai quando o atacante tiver a máquina no momento do ataque: prioridade MÉDIA.

export const ESTADO = {
  PQ: 'pos-quantico',          // só PQ (ML-KEM, ML-DSA, SLH-DSA)
  HIBRIDO: 'pq-hibrido',       // clássico + PQ juntos (X25519MLKEM768, mlkem768x25519, sntrup761x25519)
  VULNERAVEL: 'vulneravel',    // RSA, DSA, DH, ECDH, ECDSA, Ed25519, X25519 sozinhos
  NAO_TESTADO: 'nao-testado',  // não deu para medir: nunca contar como bom nem como ruim
  OK: 'ok',                    // simétrico/hash com tamanho adequado (AES-256, SHA-256+)
};

export const PRIORIDADE = { ALTA: 'alta', MEDIA: 'media', BAIXA: 'baixa', INFO: 'info' };

const PQ_KEX = /mlkem|ml-kem|kyber|sntrup|frodo|hqc/i;
const PQ_SIG = /ml-dsa|mldsa|slh-dsa|slhdsa|dilithium|sphincs|falcon|fn-dsa/i;

// uso: 'troca-de-chave' | 'cifra' | 'assinatura' | 'autenticacao' | 'capacidade'
export function classifica({ algoritmo = '', uso = 'assinatura', bits = null }) {
  const a = String(algoritmo).toLowerCase();
  if (PQ_KEX.test(a) && /x25519|p-?256|p-?384|secp|curve25519/.test(a)) {
    return { estado: ESTADO.HIBRIDO, prioridade: PRIORIDADE.INFO, motivo: 'híbrido clássico + pós-quântico: protegido contra colher-agora-decifrar-depois' };
  }
  if (PQ_KEX.test(a) || PQ_SIG.test(a)) {
    return { estado: ESTADO.PQ, prioridade: PRIORIDADE.INFO, motivo: 'algoritmo pós-quântico' };
  }
  if (/^dsa$|ssh-dss|\bdsa\b/.test(a) && !/ecdsa|ml-dsa|slh-dsa/.test(a)) {
    return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.ALTA, fraco_hoje: true, motivo: 'DSA já é fraco hoje (sem computador quântico); remover' };
  }
  if (/diffie-hellman-group1-|diffie-hellman-group-exchange-sha1/.test(a) || (/\bdhe?\b|diffie/.test(a) && bits && bits < 2048)) {
    return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.ALTA, fraco_hoje: true, motivo: 'Diffie-Hellman curto (1024 bits) já é fraco hoje; trocar já' };
  }
  if (/rsa/.test(a) && bits && bits < 2048) {
    return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.ALTA, fraco_hoje: true, motivo: `RSA de ${bits} bits já é fraco hoje; trocar já` };
  }
  const classico = /rsa|ecdsa|ecdh|ed25519|ed448|x25519|x448|curve25519|\bdh\b|diffie|\bec\b|p-?256|p-?384|p-?521|secp|nistp|elgamal|eddsa|prime256/.test(a);
  if (classico) {
    if (uso === 'troca-de-chave' || uso === 'cifra') {
      return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.ALTA, motivo: 'troca de chave/cifra clássica: dado capturado hoje pode ser aberto depois (HNDL)' };
    }
    return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.MEDIA, motivo: 'assinatura/autenticação clássica: trocar no ciclo normal, até 2030 (NIST IR 8547)' };
  }
  if (/aes-?256|chacha20|sha-?(256|384|512)|sha3/.test(a)) {
    return { estado: ESTADO.OK, prioridade: PRIORIDADE.INFO, motivo: 'simétrico/hash forte: não precisa trocar' };
  }
  return { estado: ESTADO.NAO_TESTADO, prioridade: PRIORIDADE.INFO, motivo: 'algoritmo não reconhecido' };
}

export const ORDEM_PRIORIDADE = { alta: 0, media: 1, baixa: 2, info: 3 };

// ---- CHROME-2027: compatibilidade da cadeia de certificados ----
// A partir de 15/03/2027 o Chrome deixa de confiar em cadeias em que alguma AUTORIDADE
// (raiz ou intermediária) tem chave ECDSA P-256. A chave P-256 do próprio site continua valendo.
// É compatibilidade, não proteção pós-quântica: P-384 resolve o Chrome, mas não é PQ.
// cadeia: [{ assunto, chave, bits, ca, autoassinado, vence }], o certificado do site primeiro.
// completa: a leitura chegou a uma raiz (pública, ou autoassinada enviada pelo servidor).
// publica: a raiz está no repositório público (true), é própria/autoassinada fora dele (false) ou não se sabe (null).
// Uma raiz que não veio pode ser P-256: sem ela, nunca se afirma 'compativel'.
// Limite: o Chrome monta o caminho com o repositório de raízes DELE, que não é igual ao do Node.
export const CHROME_2027 = '2027-03-15';
const P256 = /prime256v1|secp256r1/i; // nome exato da curva: secp256k1 não é P-256
export function chrome2027(cadeia, hoje = new Date(), { completa = true, publica = null } = {}) {
  cadeia = cadeia || [];
  const cas = cadeia.slice(1);
  const dias = Math.ceil((new Date(`${CHROME_2027}T00:00:00Z`) - hoje) / 864e5);
  const ruins = cas.filter(c => P256.test(c.chave || ''));
  if (ruins.length) {
    const quando = dias > 0 ? `faltam ${dias} dia(s) para 15/03/2027` : dias === 0 ? 'a partir de hoje (15/03/2027) o Chrome recusa esta cadeia' : 'o prazo de 15/03/2027 já passou: o Chrome já recusa esta cadeia';
    const base = { estado: 'incompativel', prazo: CHROME_2027, cas_p256: ruins.map(c => c.assunto) };
    // raiz própria, fora do repositório público (PKI interna): a regra fala das raízes que o Chrome traz
    if (publica === false) return { ...base, prioridade: PRIORIDADE.MEDIA,
      motivo: `autoridade com chave P-256 na cadeia (${base.cas_p256.join(', ')}), mas a raiz (${cadeia[cadeia.length - 1].assunto}) não está no repositório público: parece PKI interna. A regra do Chrome vale para as raízes que ele traz; se esta raiz foi instalada à mão nos computadores, confira com quem cuida dela se ela continua aceita depois de 15/03/2027` };
    // certificado que vence antes do prazo continua ALTA: a renovação automática (ACME) sai, em geral, da mesma intermediária
    const venceAntes = dias > 0 && cadeia[0]?.vence && cadeia[0].vence < CHROME_2027;
    return { ...base, prioridade: PRIORIDADE.ALTA,
      motivo: `autoridade com chave P-256 na cadeia (${base.cas_p256.join(', ')}); ${quando}. ${venceAntes
        ? `O certificado atual vence em ${cadeia[0].vence}, antes do prazo, mas a renovação automática costuma sair da mesma autoridade: confirme com a CA ou o provedor que a próxima emissão já vem de uma cadeia RSA ou P-384; se não vier, troque de CA ou de perfil antes de 15/03/2027`
        : 'Peça à CA ou ao provedor um certificado emitido por uma cadeia RSA ou P-384 e instale antes do prazo'}${publica === null ? '. A raiz não foi identificada no repositório público: se esta cadeia é da sua própria CA (PKI interna), reemita a intermediária pela CA interna e confira se os computadores continuam aceitando essa raiz' : ''}. P-384 resolve o Chrome, mas não é pós-quântico` };
  }
  if (!cadeia.length) return { estado: ESTADO.NAO_TESTADO, prioridade: PRIORIDADE.INFO, motivo: 'não deu para ler o certificado' };
  if (!cas.length && cadeia[0].autoassinado) return { estado: ESTADO.NAO_TESTADO, prioridade: PRIORIDADE.INFO, motivo: 'certificado autoassinado: não há autoridade para avaliar (e o Chrome já não confia nele)' };
  if (!completa) return {
    estado: ESTADO.NAO_TESTADO, prioridade: PRIORIDADE.INFO,
    motivo: cas.length
      ? `cadeia incompleta: a raiz acima de ${cas[cas.length - 1].assunto} não veio do servidor nem está no repositório público; ela pode ser P-256, então não dá para afirmar a compatibilidade`
      : 'o servidor não enviou a autoridade intermediária (cadeia incompleta): não dá para avaliar; configure o servidor para mandar a cadeia inteira',
  };
  return { estado: 'compativel', prioridade: PRIORIDADE.INFO, motivo: `nenhuma autoridade da cadeia usa P-256 (${cas.map(c => c.chave).join(', ')}): o Chrome continua confiando depois de 15/03/2027` };
}

// ---- Regra de Mosca: X + Y > Z → já atrasado ----
// X = anos que o dado que passa por aquele alvo precisa ficar secreto (você informa, por alvo)
// Y = anos que a sua migração vai levar     Z = anos até a quebra (ninguém sabe; planeje com 2030–2035)
// Troca de chave e cifra (o risco "colher agora"): X + Y > Z sobe para o topo; X + Y ≤ Z desce para média.
// Assinatura/autenticação: X = anos que a CHAVE precisa continuar valendo (CA interna, firmware),
// informado numa linha própria, "assinatura <trecho> <anos>" — o prazo do dado não vale para chave.
// X + Y > Z sobe para alta; prazo curto nunca desce. Item já protegido, não testado e o que é
// fraco hoje (DSA, RSA < 2048) nunca mudam.

// Arquivo de prazos: uma linha por alvo. '#' é comentário.
//   <trecho do local> <anos>              prazo do DADO (troca de chave e cifra)
//   assinatura <trecho do local> <anos>   vida da CHAVE de assinatura
export function lePrazos(texto) {
  const regras = [];
  for (const linha of String(texto).split('\n')) {
    const l = linha.replace(/#.*/, '').trim();
    if (!l) continue;
    const m = l.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)$/);
    if (!m) throw new Error(`linha inválida no arquivo de prazos: "${linha.trim()}" (formato: <trecho do local> <anos>)`);
    if (/^assinatura$/i.test(m[1].trim())) throw new Error(`linha inválida no arquivo de prazos: "${linha.trim()}" (falta o trecho: assinatura <trecho do local> <anos>)`);
    const a = m[1].trim().match(/^assinatura\s+(.+)$/i);
    regras.push({ tipo: a ? 'assinatura' : 'dado', trecho: (a ? a[1] : m[1]).trim().toLowerCase(), anos: Number(m[2].replace(',', '.')), linha: linha.trim() });
  }
  return regras.sort((a, b) => b.trecho.length - a.trecho.length); // o trecho mais específico vence
}

// o trecho é comparado sem diferenciar maiúsculas
export const casa = (item, r) => String(item.local).toLowerCase().includes(r.trecho);

export function aplicaMosca(item, regras, { migracao, quebra, anoAtual = new Date().getFullYear() }) {
  if (item.estado !== ESTADO.VULNERAVEL || item.fraco_hoje) return item;
  const kex = item.uso === 'troca-de-chave' || item.uso === 'cifra';
  const assin = item.uso === 'assinatura' || item.uso === 'autenticacao';
  if (!kex && !assin) return item;
  const r = regras.find(r => r.tipo === (assin ? 'assinatura' : 'dado') && casa(item, r));
  if (!r) return item;
  const X = r.anos, Y = migracao, Z = quebra - anoAtual;
  const conta = `X ${X} + Y ${Y} = ${X + Y} ${X + Y > Z ? '>' : '≤'} Z ${Z} (quebra em ${quebra})`;
  if (assin) {
    if (X + Y <= Z) return item; // assinatura nunca desce: ela já está no ciclo normal
    return { ...item, prioridade: PRIORIDADE.ALTA, mosca: 'atrasado', segredo_anos: X,
      motivo: `chave de assinatura de vida longa: ainda vai valer quando o cadeado antigo cair. Regra de Mosca: ${conta}: já atrasado` };
  }
  if (X + Y > Z) {
    return { ...item, prioridade: PRIORIDADE.ALTA, mosca: 'atrasado', segredo_anos: X,
      motivo: `${item.motivo}. Regra de Mosca: ${conta}: já atrasado` };
  }
  return { ...item, prioridade: PRIORIDADE.MEDIA, mosca: 'no-prazo', segredo_anos: X,
    motivo: `troca de chave clássica, mas o dado só precisa ficar secreto ${X} ano(s). Regra de Mosca: ${conta}: cabe no ciclo normal` };
}


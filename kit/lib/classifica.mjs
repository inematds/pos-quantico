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
    return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.ALTA, motivo: 'DSA já é fraco hoje (sem computador quântico); remover' };
  }
  if (/rsa/.test(a) && bits && bits < 2048) {
    return { estado: ESTADO.VULNERAVEL, prioridade: PRIORIDADE.ALTA, motivo: `RSA de ${bits} bits já é fraco hoje; trocar já` };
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

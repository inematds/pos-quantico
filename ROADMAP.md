# Roadmap: entender a troca do RSA pelo pós-quântico

O que aprender, em que ordem, antes de mexer em qualquer coisa. Cada etapa tem a ideia central e a fonte.

## 1. A fechadura antiga: por que RSA e curvas elípticas caem

RSA se apoia em uma conta fácil de fazer e difícil de desfazer: multiplicar dois primos grandes é rápido; descobrir quais primos geraram o resultado é muito lento. Curvas elípticas (ECDSA, ECDH, Ed25519, X25519) usam outro problema difícil, o logaritmo discreto.

Um computador quântico grande, rodando o algoritmo de Shor, resolve **os dois** problemas. Por isso trocar RSA por Ed25519 **não é migração**: as duas caem juntas.

O que **não** cai: criptografia simétrica e hash. AES-256 e SHA-256/384 continuam valendo.

## 2. A fechadura nova: os padrões do NIST (agosto de 2024)

| Padrão | Nome | Serve para | Substitui |
|---|---|---|---|
| FIPS 203 | **ML-KEM** (ex-Kyber) | combinar uma chave secreta (troca de chave) | RSA-OAEP, ECDH, DH |
| FIPS 204 | **ML-DSA** (ex-Dilithium) | assinatura | RSA, ECDSA, Ed25519 |
| FIPS 205 | **SLH-DSA** (ex-SPHINCS+) | assinatura de reserva, baseada só em hash | idem, para vida muito longa |

Baseiam-se em problemas de reticulados (ML-KEM, ML-DSA) e de hash (SLH-DSA), para os quais não se conhece atalho quântico. O NIST também escolheu o **HQC** (março de 2025) como KEM de reserva, de outra família matemática.

## 3. Híbrido: usar a velha e a nova juntas

Hoje tudo sai **híbrido**: a chave da sessão é derivada de X25519 (clássico) **e** de ML-KEM-768 (pós-quântico). Para abrir, o atacante precisa quebrar as duas. Se amanhã descobrirem um defeito no ML-KEM, o X25519 ainda segura; se o quântico chegar, o ML-KEM segura.

Nomes que você vai ver: `X25519MLKEM768` (TLS), `mlkem768x25519-sha256` e `sntrup761x25519-sha512` (SSH).

## 4. A urgência: "colher agora, decifrar depois"

Quem grava hoje o tráfego cifrado com troca de chave clássica pode abrir tudo no dia em que tiver a máquina. Migrar depois **não protege o que já foi capturado**.

Daí a ordem do kit:
1. **Troca de chave e cifra** (TLS, SSH, VPN, código que cifra com RSA, backups): primeiro.
2. **Assinatura e certificados**: depois, no ciclo normal. Assinatura falsa só funciona no momento do ataque; não dá para "colher" e falsificar no passado. **Exceção:** chaves de assinatura que ainda vão estar em uso quando a quebra chegar (autoridade certificadora raiz, firmware de equipamento, assinatura de software gravada em hardware). Elas estarão em uso quando a quebra chegar, então entram junto com a prioridade alta.

Regra de Mosca: se *anos que o dado precisa ficar secreto* + *anos da migração* > *anos até a quebra*, você já está atrasado. O kit aplica essa conta no relatório quando você informa o X de cada site, servidor ou pasta no `segredo.txt` (ver `modelos/plano-migracao.md`, fase 0).

## 5. O que mudou em dezembro de 2026

- **30/11/2026:** a Anthropic publicou quatro artigos teóricos sobre criptografia de reticulados e disse que eles "não têm consequências práticas para os sistemas de segurança atuais".
- **02/12/2026:** NSA, CISA e Office of the National Cyber Director publicaram declaração conjunta: avanços recentes de IA "não representam ameaça imediata e generalizada" à criptografia atual, mas recomendam acelerar a migração.
- **02/12/2026:** Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI e Oracle (a página da Anthropic lista também a Meta) publicaram apoio à orientação do governo americano.
- **Prazo do governo dos EUA para sistemas críticos:** troca de chave pós-quântica até 31/12/2030 e assinatura pós-quântica até 31/12/2031 (Executive Order 14412, segundo a cobertura de 9to5Mac/CSA; não li o texto da ordem).
- **NIST IR 8547 final (27/10/2026):** RSA, ECDSA, ECDH e DH **depreciados após 2030** e **proibidos após 2035** para uso federal nos EUA. A versão final tirou a folga que o rascunho de 2024 dava a RSA-3072, P-256 e Ed25519.

O que **não** está confirmado: que alguma IA tenha quebrado RSA na prática. Os vídeos que dizem isso exageram. O motivo da pressa é prudência, e o kit não depende disso: faz sentido mesmo se a quebra demorar décadas.

## 6. Onde o mundo já está

| Quem | Situação |
|---|---|
| Chrome, Edge, Firefox | TLS com X25519MLKEM768 por padrão |
| Cloudflare | maioria do tráfego já em PQ híbrido (o vídeo fala em 73%; não conferi o número); meta de migração completa antecipada de 2029 para 2027 |
| Signal (PQXDH, 2023), iMessage (PQ3, 2024) | mensagens com troca de chave PQ |
| OpenSSH | PQ híbrido por padrão desde 9.0 (2022); `mlkem768x25519` padrão no 10.0 (abr/2025); 10.1 avisa quando a conexão não é PQ |
| OpenSSL 3.5 (abr/2025) | ML-KEM, ML-DSA, SLH-DSA nativos; X25519MLKEM768 na lista padrão |
| Node 24.7+ | ML-KEM e ML-DSA em `node:crypto` |
| Go 1.24+ (e o Caddy compilado com ele) | X25519MLKEM768 por padrão |
| Certificados na Web pública | **ainda clássicos** (RSA/ECDSA). O Chrome prefere Merkle Tree Certificates a X.509 com ML-DSA; o Let's Encrypt prevê teste no fim de 2026 e produção em 2027 |
| Ubuntu 26.04 LTS | OpenSSH 10.2 (`mlkem768x25519` padrão) e OpenSSL 3.5 |

Conclusão prática: para pessoas comuns, **manter tudo atualizado** já resolve a maior parte. Para quem tem servidor, código ou dados de vida longa, é este kit.

## 7. Próximo passo

Ir para o [README](README.md) → "O processo, do início ao fim".

## Fontes

- NIST, FIPS 203/204/205 (13/08/2024): https://csrc.nist.gov/projects/post-quantum-cryptography
- NIST IR 8547 (final, 2026): https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf
- Declaração conjunta das empresas (02/12/2026): https://www.anthropic.com/news/joint-statement-post-quantum-cryptography · https://openai.com/index/joint-statement-post-quantum-cryptography/
- Cobertura: https://9to5mac.com/2026/12/02/apple-and-other-tech-giants-back-us-governments-new-encryption-guidance/
- Ubuntu 26.04 e PQ: https://discourse.ubuntu.com/t/post-quantum-support-in-the-upcoming-26-04-lts/76840
- Let's Encrypt e certificados PQ: https://letsencrypt.org/2026/06/03/pq-certs.html
- OpenSSH e pós-quântico: https://www.openssh.com/pq.html · notas do 10.0: https://www.openssh.com/txt/release-10.0
- Resumo da versão final do IR 8547 (CSA): https://labs.cloudsecurityalliance.org/research/csa-research-note-nist-ir8547-pqc-transition-20261030-csa-st/
- CISA, lista de categorias de produto com PQC (23/01/2026): https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president
- OMB M-26-15 (24/06/2026, PDF oficial): https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf
- Ordem executiva 14412 (22/06/2026): https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography · https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/
- Banco Central do Brasil estuda o tema, sem norma (Finsiders): https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/

# Kit pós-quântico: como sair do RSA

[![Kit pós-quântico: saia do RSA](guia/assets/banner.jpg)](https://inematds.github.io/pos-quantico/guia/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## O que é

O RSA e as curvas elípticas são os cadeados que protegem quase toda a internet, e um computador quântico grande vai abrir os dois. Quem grava o tráfego hoje vai poder ler tudo depois. Este kit gratuito procura onde você usa esses cadeados (sites, acesso remoto aos servidores, arquivos e código), mede o que já está protegido pelo cadeado novo, o pós-quântico, e põe em ordem o que trocar primeiro. Ele só lê. Para usar, basta o Claude Code ou o Codex: você cola um pedido e a IA faz o resto.

## 📖 Guia de uso

Guia completo (o que é, para quem, como começar): **https://inematds.github.io/pos-quantico/guia/**

## Para começar, cole este pedido na sua IA

Abra o Claude Code ou o Codex numa pasta qualquer e cole:

```text
Clone o repositório https://github.com/inematds/pos-quantico e leia o README e o ROADMAP. Rode o teste do kit (./pqc teste) e me diga se a medição funciona nesta máquina. Depois me pergunte quais são os meus sites, os meus servidores SSH e as pastas do meu código, por quantos anos o dado que passa por cada um precisa ficar secreto e por quantos anos cada chave de assinatura precisa continuar valendo (grave isso em segredo.txt, com linhas "assinatura" separadas para as chaves, a partir de modelos/segredo.exemplo.txt, para o relatório aplicar a regra de Mosca). Rode o diagnóstico (ele só lê) e me explique o relatório em linguagem simples: o que é urgente (troca de chave e cifra), o que pode esperar (assinaturas, menos as chaves de vida longa), o que já está protegido e o que não deu para medir. Não mude nenhuma configuração nem código antes do meu sim. Com o meu sim: monte o meu plano a partir de modelos/plano-migracao.md, prepare uma troca por vez com cópia de segurança e teste antes de aplicar, e rode o diagnóstico de novo no fim para provar que cada item virou pós-quântico.
```

Construir do zero: [PLAYBOOK.md](PLAYBOOK.md) · Entender o assunto: [ROADMAP.md](ROADMAP.md)

> **Por que agora?** Em 02/12/2026 o governo dos EUA e oito grandes empresas de tecnologia pediram para acelerar a migração. O motivo principal é o risco "colher agora, decifrar depois": o tráfego gravado hoje pode ser aberto quando houver máquina para isso. Não está confirmado que alguma IA já tenha quebrado RSA. Contexto completo e fontes em [ROADMAP.md](ROADMAP.md).

## O que o governo pede, como vai ser na prática e o que o kit não faz

**O banco vai avisar?** Provavelmente não, e não precisa: a troca vem numa atualização do app, do navegador ou do servidor dele. Mensagem pedindo para você "ativar proteção quântica" é golpe.

**Não existe kit oficial para baixar.** O governo dos EUA publicou ordens para ele mesmo e listas do que comprar:

- **Ordem executiva 14412 (22/06/2026):** os sistemas de alto valor dos órgãos federais passam a troca de chave para o padrão novo até 31/12/2030 e as assinaturas até 31/12/2031. Para os fornecedores do governo, a ordem manda criar uma regra de contratação (FAR) exigindo os padrões pós-quânticos até 31/12/2030, ainda em proposta. Nada disso vale para empresas brasileiras.
- **OMB M-26-15 (24/06/2026), o memorando que põe a ordem em prática:** cada órgão faz o inventário automático de onde usa criptografia (a "lista de materiais criptográficos", CBOM). O kit faz isso em escala pequena.
- **Lista da CISA (23/01/2026, pela ordem anterior, EO 14306 de 2025):** tipos de produto que já têm opção pós-quântica (nuvem, software web, rede, proteção de computadores). Nesses tipos, o governo só compra o que for pós-quântico.
- **Declaração de 02/12/2026** (NSA, CISA, Casa Branca e as 8 empresas): pede para acelerar. Não traz regra nova.
- **O que ainda vem:** o guia oficial do conteúdo mínimo do CBOM (NIST e CISA, previsto para por volta de março de 2027) e uma lista da CISA com produtos específicos.
- **Brasil:** em 03/2026 o Banco Central disse que estuda o tema; não achamos norma até 04/12/2026.

**Na prática:**

| Quem | O que acontece | O que você faz |
|---|---|---|
| Banco, grandes sites, navegador, celular, nuvem | trocam do lado deles, por atualização e, em geral, sem aviso ao cliente (Google e Cloudflare já usam o híbrido) | manter tudo atualizado; ignorar mensagem pedindo para "ativar proteção quântica" (é golpe) |
| A sua empresa | servidor próprio, VPN, acesso remoto, sistemas internos e fornecedores **não** trocam sozinhos | inventário (o kit), plano, e cobrar os fornecedores |

**O que o kit não faz:**

- não muda nada sozinho: só lê, e cada troca passa pelo seu sim;
- não descobre sozinho tudo o que existe na rede: mede o que você aponta;
- não vê por dentro de aparelhos e programas fechados (VPN de fábrica, firewall, HSM, firmware, sistema de terceiro): para esses, use o e-mail de `modelos/perguntas-fornecedor.md`;
- mede TLS direto em qualquer porta (sites, e-mail 993/465, VPN SSL na 443) e SSH; não mede STARTTLS (587/25/143) nem VPN IPsec, WireGuard ou OpenVPN;
- no SSH, usa o cliente da sua máquina: com OpenSSH < 9.9 (Ubuntu 24.04 traz o 9.6), um servidor que só ofereça `mlkem768x25519` aparece como vulnerável; meça de um cliente 9.9+;
- não troca certificados (o certificado pós-quântico para a Web pública está previsto para 2027);
- não é certificação de conformidade com a ordem americana nem com o FIPS;
- não protege o que já foi gravado: protege daqui para frente.

Fontes: [CISA, lista de categorias](https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president) · [prazos da ordem (Cybersecurity Dive)](https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/) · [OMB M-26-15 (PDF oficial)](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf) · [a ordem (Center for Cybersecurity Policy)](https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography) · [Cloudflare sobre a ordem](https://blog.cloudflare.com/post-quantum-eo-2026) · [Banco Central estuda o tema (Finsiders)](https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/)

---

## Instalação técnica

Sem biblioteca para instalar: usa Node 24.7+ (que traz OpenSSL 3.5, com ML-KEM e ML-DSA) e as ferramentas do sistema (`ssh`, `ssh-keygen`, `openssl`). Tudo é **só leitura**: nada muda a configuração da máquina.

```bash
git clone https://github.com/inematds/pos-quantico && cd pos-quantico
./pqc teste          # → 37/37 ok (com --rede: 39/39)
./pqc diagnostico --sites seusite.com.br --ssh seu-servidor --codigo ~/seu-app
```

## O que tem

| Peça | O que faz |
|---|---|
| `./pqc diagnostico` | inventário da máquina + sites + servidores SSH + código → `saida/<data>/relatorio.md` |
| `kit/inventario.mjs` | versões (OpenSSL, OpenSSH, Node), chaves de host e de usuário SSH, `authorized_keys`, `sshd_config`, certificados, chaves GPG e uso de RSA/ECDH/ECDSA no código |
| `kit/checa-tls.mjs` | o site aceita `X25519MLKEM768`? Responde `pq-hibrido`, `vulneravel` ou `nao-testado` |
| `kit/checa-ssh.sh` | qual troca de chave o servidor SSH negocia (para antes do login) |
| `kit/relatorio.mjs` | junta tudo em Markdown, por prioridade, com o que fazer. Com `--segredo` aplica a regra de Mosca alvo por alvo |
| `kit/demo-pqc.mjs` | como trocar RSA no **seu código**: cifra híbrida X25519 + ML-KEM-768 → AES-256-GCM, assinatura ML-DSA-65 e comparação com RSA |
| `configs/` | SSH (servidor e cliente) e TLS (nginx, Apache, HAProxy, Caddy, Node) prontos para copiar |
| `modelos/plano-migracao.md` | plano em 5 fases (0 a 4) com a regra de Mosca e os prazos do NIST |
| `modelos/segredo.exemplo.txt` | modelo do `segredo.txt`: por quantos anos o dado de cada site, servidor ou pasta precisa ficar secreto (o X da regra de Mosca) |
| `modelos/perguntas-fornecedor.md` | e-mail pronto para banco, nuvem, VPN e ERP, com tabela de como avaliar a resposta |
| `testes/rodar.sh` | 39 testes: 37 sem internet (incluindo 5 servidores TLS locais: híbrido, híbrido NIST, X25519, TLS 1.2 RSA e DHE; mais 12 da regra de Mosca) + 2 com `--rede` |

## Como ler o resultado

| Estado | Significa | Prioridade |
|---|---|---|
| `pq-hibrido` / `pos-quantico` | já protegido | informativo |
| `vulneravel` em **troca de chave ou cifra** | o dado de hoje pode ser aberto no futuro | 🔴 **alta** |
| `vulneravel` em **assinatura/autenticação** (RSA, ECDSA, Ed25519) | troca no ciclo normal, até 2030 | 🟡 média |
| RSA < 2048, DSA ou DH de 1024 bits | fraco **hoje**, mesmo sem quântico | 🔴 alta |
| com `segredo.txt`: troca de chave com **X + Y > Z** | já atrasado pela regra de Mosca; sobe para o topo | 🔴 alta, primeiro |
| com `segredo.txt`: troca de chave com **X + Y ≤ Z** | o dado é de vida curta; cabe no ciclo normal | 🟡 média |
| linha `assinatura <trecho> <anos>` no `segredo.txt`, com **X + Y > Z** (CA interna, firmware) | a chave ainda vai valer quando o cadeado antigo cair; assinatura nunca desce | 🔴 alta, primeiro |
| `nao-testado` | não deu para medir; nunca conta como bom nem como ruim | informativo |

## O processo, do início ao fim

🧠 sessão (você + Claude/Codex) · ⚙️ script · 🤖 `claude -p`

| # | Passo | Comando | Quem |
|---|---|---|---|
| 1 | Entender o problema e a ordem da migração | ler [ROADMAP.md](ROADMAP.md) | 🧠 |
| 2 | Conferir se o ambiente mede PQ (Node 24.7+) e se o kit funciona | `./pqc teste` → `37/37 ok` (com `--rede`: `39/39`) | ⚙️ |
| 3 | Ver na prática o que muda no código e no tamanho das chaves | `./pqc demo` | ⚙️ |
| 4 | Fase 0: decidir que dado precisa ficar secreto, e por quanto tempo | preencher a fase 0 de `modelos/plano-migracao.md` e copiar `modelos/segredo.exemplo.txt` para `segredo.txt`, com o X de cada alvo | 🧠 |
| 5 | Diagnóstico de cada máquina, site, servidor SSH e repositório | `./pqc diagnostico --sites a.com,b.com --ssh host1,host2 --codigo ~/app` (usa o `segredo.txt` sozinho; `--migracao` e `--quebra` mudam o Y e o ano da quebra) | ⚙️ |
| 6 | Mandar o questionário para os fornecedores | `modelos/perguntas-fornecedor.md` | 🧠 |
| 7 | Priorizar: o relatório já vem ordenado pela regra de Mosca; copiar os itens 🔴 (os atrasados primeiro) para a fase 2 do plano | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 8 | Atualizar OpenSSL (≥ 3.5) e OpenSSH (≥ 9.9) nos servidores. No Ubuntu 24.04 o `apt` não chega lá (fica em 3.0 e 9.6); as rotas estão em "Como atualizar" abaixo | `do-release-upgrade` (→ 26.04) ou proxy na frente | 🧠 |
| 9 | Aplicar TLS e SSH híbridos (com sessão aberta de reserva) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, depois `sudo sshd -t` / `nginx -t` | 🧠 |
| 10 | Trocar a cifra RSA no código por KEM híbrido | modelo em `kit/demo-pqc.mjs` | 🧠 |
| 11 | Medir de novo: tudo que era 🔴 tem que virar `pq-hibrido` | `./pqc diagnostico …` (mesmos alvos) | ⚙️ |
| 12 | Fases 3 e 4: assinaturas, certificados automáticos e reavaliação semestral | `modelos/plano-migracao.md` + `./pqc diagnostico` a cada 6 meses | 🧠 + ⚙️ |

## Exemplo real (desta máquina, 03/12/2026)

```
$ ./pqc site cloudflare.com inema.club google.com example.com
pq-hibrido   cloudflare.com:443               X25519MLKEM768  · cert ecdsa-prime256v1
pq-hibrido   inema.club:443                   X25519MLKEM768  · cert rsa 2048
pq-hibrido   google.com:443                   X25519MLKEM768  · cert ecdsa-prime256v1
pq-hibrido   example.com:443                  X25519MLKEM768  · cert ecdsa-prime256v1

$ ./pqc ssh github.com gitlab.com
pq-hibrido   github.com:22                    sntrup761x25519-sha512@openssh.com
vulneravel   gitlab.com:22                    curve25519-sha256    (cliente local é OpenSSH 9.6, sem mlkem)
```

```
$ ./pqc demo   (comparação)
| Cifra/troca de chave | RSA-3072 OAEP | chave 422 B  | cifrado 384 B  | gerar 136 ms |
|                      | ML-KEM-768    | chave 1206 B | cifrado 1088 B | gerar 0,02 ms |
| Assinatura           | Ed25519       | chave 44 B   | assin. 64 B    |
|                      | ML-DSA-65     | chave 1974 B | assin. 3309 B  |
```

Leitura: o pós-quântico é **mais rápido** que RSA, mas as chaves e as assinaturas são **maiores**. O trabalho da migração está em pacotes, certificados e campos de banco, quase nada em CPU.

## Limites conhecidos

- O inventário é **local**: rode em cada servidor.
- `checa-ssh.sh` usa o **seu** cliente. Com OpenSSH < 9.9, um servidor que só tenha `mlkem768x25519` aparece como clássico (o relatório avisa).
- A busca no código é por padrão de texto: encontra os usos comuns em JS/TS, Python, Go, Java, C/C++, PHP, Ruby, Rust e C#, mas não substitui revisão.
- O arquivo `.pqc` da demo é didático (JSON). Em produção, use HPKE (RFC 9180) **com KEM híbrido ou ML-KEM** (as suítes clássicas do HPKE não protegem contra o quântico), ou a API da sua plataforma.
- Certificado pós-quântico ainda não está em produção na Web pública (o Chrome prefere Merkle Tree Certificates; o Let's Encrypt prevê produção em 2027). O kit não tenta trocar certificados.

## Como atualizar quando o sistema é antigo

| Situação | Rota | Resultado |
|---|---|---|
| Ubuntu 24.04 (OpenSSL 3.0, OpenSSH 9.6) | atualizar para **Ubuntu 26.04 LTS** (`do-release-upgrade`) | OpenSSH 10.2 com `mlkem768x25519` padrão e OpenSSL 3.5 |
| Não dá para atualizar o sistema agora | pôr na frente um proxy que já fala PQ: Caddy (Go 1.24+), um nginx compilado com OpenSSL 3.5, ou uma CDN (Cloudflare) | o lado visitante fica PQ; a ligação proxy → aplicação deve ficar na mesma máquina ou rede privada |
| SSH em servidor antigo | mesmo no 9.6 já dá `sntrup761x25519` (híbrido). Conferir com `./pqc ssh host` | PQ híbrido sem atualizar |
| Aplicação Node | Node 24.7+ já traz OpenSSL 3.5: `ecdhCurve: 'X25519MLKEM768:X25519:P-256'` | PQ sem depender do OpenSSL do sistema |

## Requisitos

Node 24.7+ (ML-KEM e ML-DSA chegaram no 24.7.0; testado no 24.22.3) · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (qualquer versão, só para os testes) · `gpg` (opcional).

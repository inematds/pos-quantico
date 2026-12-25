# Kit pós-quântico: como sair do RSA

[![Kit pós-quântico: saia do RSA](guia/assets/banner.jpg)](https://inematds.github.io/pos-quantico/guia/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

🎬 Vídeos do projeto

- Como começar a migração pós-quântica · [Assistir ao vídeo](https://www.youtube.com/watch?v=E_1FakUb-lQ) · [Assistir ao Short](https://www.youtube.com/shorts/bvkn_R3r7n8)

## O que é

O RSA e as curvas elípticas são os cadeados que protegem quase toda a internet, e um computador quântico grande vai abrir os dois. Quem grava o tráfego hoje vai poder ler tudo depois. Este kit gratuito procura onde você usa esses cadeados (sites, acesso remoto aos servidores, arquivos e código), mede o que já está protegido pelo cadeado novo, o pós-quântico, e põe em ordem o que trocar primeiro. Ele só lê. Para usar, basta o Claude Code ou o Codex: você cola um pedido e a IA faz o resto.

## 📖 Guia de uso

Guia completo (o que é, para quem, como começar): **https://inematds.github.io/pos-quantico/guia/**

## Para começar, cole este pedido na sua IA

Abra o Claude Code ou o Codex numa pasta qualquer e cole:

```text
Clone o repositório https://github.com/inematds/pos-quantico (se a pasta já existir, ou se você já estiver dentro dela, atualize com git pull) e leia o README e o ROADMAP. Rode o teste do kit (./pqc teste) e me diga se a medição funciona nesta máquina. Depois me pergunte onde fica o meu código e rode a descoberta com essas pastas (./pqc descobre --codigo <pasta>: ela só lista, não mede nada). Me mostre o que ela achou, me pergunte se tenho sites ou servidores que ela não achou (um site num provedor, um servidor na nuvem) e quais desses endereços são meus e podem ser medidos (grave isso em escopo.txt, a partir de modelos/escopo.exemplo.txt, com as pastas do meu código em linhas codigo e os sites e servidores de fora em linhas site e ssh, para toda rodada medir sem eu repetir), por quantos anos o dado que passa por cada um precisa ficar secreto e por quantos anos cada chave de assinatura precisa continuar valendo (grave isso em segredo.txt, com linhas "assinatura" separadas para as chaves, a partir de modelos/segredo.exemplo.txt, para o relatório aplicar a regra de Mosca). Rode a auditoria (./pqc auditoria: ela usa o escopo.txt sozinha e só lê) e me explique em linguagem simples as quatro respostas: o que eu tenho, o que está vulnerável (o urgente, troca de chave e cifra, e o que pode esperar, assinaturas, menos as chaves de vida longa), o que não deu para verificar e o que mudou desde a última auditoria. Não mude nenhuma configuração nem código antes do meu sim. Com o meu sim: monte o meu plano a partir de modelos/plano-migracao.md, prepare uma troca por vez com cópia de segurança e teste antes de aplicar, e rode a auditoria de novo no fim para provar que cada item virou pós-quântico.
```

Construir do zero: [PLAYBOOK.md](PLAYBOOK.md) · Entender o assunto: [ROADMAP.md](ROADMAP.md) · Mudanças: [CHANGELOG.md](CHANGELOG.md)

## Novidades da 1.1.0: o que atualizamos

Antes você dizia quais sites e servidores olhar. Agora o kit acha sozinho o que está na máquina e no código e responde quatro perguntas a cada rodada. O que fica fora dela (um site num provedor, um servidor na nuvem) você escreve uma vez no `escopo.txt`, em linhas `site` e `ssh`, e toda rodada mede, inclusive a agendada:

1. **O que tenho?** Endpoints achados no `~/.ssh/config`, no `known_hosts`, nas portas abertas, no Docker, no nginx, no Apache e no Caddy, e nas URLs do código e do `.env`. Cada um diz de onde veio.
2. **O que está vulnerável?** A troca de chave e a autenticação aparecem separadas. Um site pode ter troca híbrida e certificado RSA.
3. **O que não consegui verificar?** O que está pendente (ninguém autorizou), o que está fora do escopo, os protocolos que o kit não mede e o que não respondeu. Nenhum problema detectado não quer dizer ambiente protegido.
4. **O que mudou?** O kit compara com a rodada anterior: regressão gera `ALERTA.md` e sai com código 3, e a perda de cobertura vem num aviso separado.

O kit só mede o que está no `escopo.txt` (modelo em `modelos/escopo.exemplo.txt`). Agora mede também STARTTLS de e-mail e Postgres. Pode rodar sozinho num timer, sem IA (`configs/agendamento/`). Lista completa no [CHANGELOG](CHANGELOG.md).

**Já tem o kit?** Atualize assim:

```bash
cd pos-quantico && git pull
./pqc versao         # → 1.3.2
./pqc teste          # → 102/102 ok
./pqc descobre       # o que ele acha, sem medir nada
```

Os seus relatórios em `saida/` e o seu `segredo.txt` continuam como estão. A primeira auditoria depois da atualização vira a base, e a comparação começa na segunda. Sem `escopo.txt`, a auditoria só lista o que achou e não mede nada sozinha: crie o seu a partir de `modelos/escopo.exemplo.txt`, e ponha nele, em linhas `site` e `ssh`, os sites e servidores que você já media e que não ficam nesta máquina nem no código: a descoberta não os acha sozinha. Se você agendou a auditoria com `--sites` e `--ssh`, pode passar esses nomes para o `escopo.txt` e deixar o comando só com `./pqc auditoria` (os dois jeitos funcionam).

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
- descobre só o que esta máquina e o código mostram: não varre a rede, não consulta DNS nem a Certificate Transparency e não lê a nuvem. Só mede o que está no `escopo.txt` ou no que você informar;
- não vê por dentro de aparelhos e programas fechados (VPN de fábrica, firewall, HSM, firmware, sistema de terceiro): para esses, use o e-mail de `modelos/perguntas-fornecedor.md`;
- mede TLS direto em qualquer porta (sites, e-mail 993/465, VPN SSL na 443), STARTTLS de e-mail (SMTP 25/587, IMAP 143, POP3 110), Postgres e SSH. Não mede VPN IPsec, WireGuard ou OpenVPN, nem MySQL, Redis, LDAP, RDP ou VNC: esses aparecem como "não mensurável";
- no SSH, usa o cliente da sua máquina: com OpenSSH < 9.9 (Ubuntu 24.04 traz o 9.6), um servidor que só ofereça `mlkem768x25519` aparece como vulnerável; meça de um cliente 9.9+;
- não troca certificados (o certificado pós-quântico para a Web pública está previsto para 2027). Avisa quando a cadeia precisa trocar por causa do Chrome, mas o certificado novo vem da CA ou do provedor;
- não é certificação de conformidade com a ordem americana nem com o FIPS;
- não protege o que já foi gravado: protege daqui para frente.

Fontes: [CISA, lista de categorias](https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president) · [prazos da ordem (Cybersecurity Dive)](https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/) · [OMB M-26-15 (PDF oficial)](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf) · [a ordem (Center for Cybersecurity Policy)](https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography) · [Cloudflare sobre a ordem](https://blog.cloudflare.com/post-quantum-eo-2026) · [Banco Central estuda o tema (Finsiders)](https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/)

## Quanto custa

O guia e o kit são gratuitos, e a medição roda no seu computador sem cobrança por uso. Para a IA conduzir e explicar tudo, você precisa ter a assinatura do Claude Code ou do Codex: confira o preço no site oficial. O uso gasta o limite do seu plano.

- **🧠 IA:** Roda o kit por você, faz as perguntas, explica o relatório, monta o plano e prepara cada troca. Isso gasta o limite do seu plano.
- **⚙️ Programa, sem IA:** Teste, descoberta, medição, comparação, relatório e demonstração rodam em Node e nas ferramentas do sistema, sem gastar IA. Dá para agendar.
- **🔌 Serviço externo:** Nenhuma API de IA. O único serviço externo é o aviso por Telegram: opcional, desligado de fábrica e feito com o seu próprio bot, sem cobrança do kit.

## O que vem no kit

Este kit serve para você descobrir onde ainda usa os cadeados que o computador quântico vai abrir e saber o que trocar primeiro. Para isso, você recebe:

**As peças principais**

- **[Comando único (pqc)](pqc)**: roda cada peça abaixo com um comando só: teste, descoberta, auditoria, diagnóstico e demonstração.
- **[Descoberta automática](kit/descobre.mjs)**: lista os sites, servidores e bancos que aparecem na máquina e no código, e diz de onde veio cada um, sem medir nada.
- **[Medidores de conexão](kit/checa-tls.mjs)**: testam se sites, e-mail, banco Postgres e acesso remoto (SSH) já aceitam o cadeado novo, sem fazer login.
- **[Inventário da máquina e do código](kit/inventario.mjs)**: procura chaves, certificados, versões de programas e usos comuns do cadeado antigo no seu código.
- **[Auditoria com comparação](kit/auditoria.mjs)**: mede só o que você autorizou, compara com a rodada anterior e cria um alerta quando uma proteção piora.
- **[Relatório por prioridade](kit/relatorio.mjs)**: junta os resultados, põe o mais urgente no topo e sugere o que fazer em cada tipo de problema.
- **[Demonstração de código](kit/demo-pqc.mjs)**: mostra como cifrar e assinar um arquivo com o padrão novo e compara tamanhos e tempos com o antigo.

**O que vem junto**

- **[Fichas de escopo e de prazos](modelos/)**: guardam o que o kit pode medir e por quantos anos cada dado precisa ficar secreto.
- **[Plano de migração e e-mail para fornecedores](modelos/)**: organizam a troca em cinco fases e trazem oito perguntas prontas para banco, nuvem e VPN, e ensinam a avaliar a resposta.
- **[Configurações prontas](configs/)**: trazem modelos para ligar o cadeado novo em sites e no SSH, e para agendar a auditoria toda semana.
- **[Playbook e roteiro de estudo](PLAYBOOK.md)**: ensinam a construir o kit a partir de uma pasta vazia e explicam o assunto passo a passo.
- **[Testes do kit](testes/rodar.sh)**: conferem se a medição funciona na sua máquina, com exemplos e servidores de teste locais.

---

## Instalação técnica

Sem biblioteca para instalar: usa Node 24.7+ (que traz OpenSSL 3.5, com ML-KEM e ML-DSA) e as ferramentas do sistema (`ssh`, `ssh-keygen`, `openssl`). Tudo é **só leitura**: nada muda a configuração da máquina.

```bash
git clone https://github.com/inematds/pos-quantico && cd pos-quantico
./pqc teste          # → 102/102 ok (com --rede: 106/106)
./pqc descobre --codigo ~/seu-app                 # lista o que achou, sem medir
cp modelos/escopo.exemplo.txt escopo.txt          # e diga o que pode ser medido
./pqc auditoria --codigo ~/seu-app                # → saida/<data>/auditoria.md
./pqc diagnostico --sites seusite.com.br --ssh seu-servidor --codigo ~/seu-app   # o modo de antes, só o que você aponta
```

## O que tem

| Peça | O que faz |
|---|---|
| `./pqc descobre` | lista os endpoints da máquina e do código, com a origem de cada um e o escopo (dentro, pendente, fora). Não mede nada e não usa a rede |
| `./pqc auditoria` | descobre + mede só o que o escopo autoriza + inventário + comparação com a rodada anterior → `saida/<data>/auditoria.md` (as 4 perguntas) e `relatorio.md`. Código 3 = regressão (`ALERTA.md`) |
| `./pqc diagnostico` | inventário da máquina + sites + servidores SSH + código → `saida/<data>/relatorio.md` (só o que você aponta) |
| `kit/descobre.mjs` | fontes: `~/.ssh/config`, `known_hosts`, portas abertas (`ss`), Docker, nginx/Apache/Caddy, URLs do código e do `.env` (só protocolo, host e porta) |
| `kit/auditoria.mjs` | três eixos por endpoint (escopo, cobertura, resultado por uso), histórico em `saida/historico.jsonl`, regressão × perda de cobertura, aviso local e Telegram opcional |
| `kit/lib/escopo.mjs` | regras `dentro`/`fora` do `escopo.txt`: domínio, `*.domínio`, IP, faixa `/NN`, `host:porta`; e as linhas `site`, `ssh` e `codigo`, medidas e procuradas em toda rodada |
| `kit/inventario.mjs` | versões (OpenSSL, OpenSSH, Node), chaves de host e de usuário SSH, `authorized_keys`, `sshd_config`, certificados, chaves GPG e uso de RSA/ECDH/ECDSA no código |
| `kit/checa-tls.mjs` | o site aceita `X25519MLKEM768`? Responde `pq-hibrido`, `vulneravel` ou `nao-testado`. Também STARTTLS: `smtp://`, `imap://`, `pop3://`, `postgres://` (ou as portas 25/587, 143, 110 e 5432). Lê também a cadeia de certificados e marca **CHROME-2027** quando alguma autoridade usa chave P-256 |
| `kit/checa-ssh.sh` | qual troca de chave o servidor SSH negocia (para antes do login) |
| `kit/relatorio.mjs` | junta tudo em Markdown, por prioridade, com o que fazer. Com `--segredo` aplica a regra de Mosca alvo por alvo |
| `kit/demo-pqc.mjs` | como trocar RSA no **seu código**: cifra híbrida X25519 + ML-KEM-768 → AES-256-GCM, assinatura ML-DSA-65 e comparação com RSA |
| `configs/` | SSH (servidor e cliente) e TLS (nginx, Apache, HAProxy, Caddy, Node) prontos para copiar |
| `modelos/plano-migracao.md` | plano em 5 fases (0 a 4) com a regra de Mosca e os prazos do NIST |
| `modelos/escopo.exemplo.txt` | modelo do `escopo.txt`: o que o kit pode medir sozinho (`dentro`), o que nunca mede (`fora`) e os sites, servidores e pastas de toda rodada (`site`, `ssh`, `codigo`) |
| `configs/agendamento/` | timer do systemd e linha do cron para rodar a auditoria toda semana, sem IA |
| `modelos/segredo.exemplo.txt` | modelo do `segredo.txt`: por quantos anos o dado de cada site, servidor ou pasta precisa ficar secreto (o X da regra de Mosca) |
| `modelos/perguntas-fornecedor.md` | e-mail pronto para banco, nuvem, VPN e ERP, com tabela de como avaliar a resposta |
| `testes/rodar.sh` | 106 testes: 102 sem internet (5 servidores TLS locais, 23 do CHROME-2027 com cadeias montadas na hora, 13 da regra de Mosca, 5 de escopo, 10 de descoberta e vazamento de segredo, 27 de auditoria com servidores STARTTLS locais, regressão e Telegram falso) + 4 com `--rede` (cloudflare.com, com a cadeia; github.com; smtp.gmail.com:587) |

## Como ler o resultado

Na auditoria, cada endpoint tem três eixos:

| Eixo | Valores |
|---|---|
| Escopo | `dentro` (medido) · `pendente` (achado, ninguém autorizou, sem conexão) · `fora` (nunca medido) |
| Cobertura | `medido` · `nao-mensuravel` (protocolo que o kit não mede) · `indisponivel` (não respondeu: não quer dizer seguro) · `descoberto` (só achado) |
| Resultado, por uso | troca de chave (`pq-hibrido`, `vulneravel`, "sem TLS") e autenticação (certificado ou chave de host), separadas |

Na comparação, **regressão** = estava protegido e voltou ao cadeado antigo (código 3, `ALERTA.md`), mesmo que o endpoint tenha ficado fora do ar no meio. **Perda de cobertura** = era medido e agora não é: aviso separado, nunca conta como seguro.

Estados de cada item:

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
| 2 | Conferir se o ambiente mede PQ (Node 24.7+) e se o kit funciona | `./pqc teste` → `102/102 ok` (com `--rede`: `106/106`) | ⚙️ |
| 3 | Ver na prática o que muda no código e no tamanho das chaves | `./pqc demo` | ⚙️ |
| 4 | Fase 0: decidir que dado precisa ficar secreto, e por quanto tempo | preencher a fase 0 de `modelos/plano-migracao.md` e copiar `modelos/segredo.exemplo.txt` para `segredo.txt`, com o X de cada alvo | 🧠 |
| 5 | Ver o que o kit acha sozinho na máquina e no código (não mede nada) | `./pqc descobre --codigo ~/app` | ⚙️ |
| 6 | Dizer o que pode ser medido: o que é seu fica `dentro`, o que não pode ser tocado fica `fora`, e os sites, servidores e pastas de código que a descoberta não acha entram como `site`, `ssh` e `codigo` | copiar `modelos/escopo.exemplo.txt` para `escopo.txt` e ajustar | 🧠 |
| 7 | Auditoria de cada máquina: descobre, mede o que o escopo autoriza, faz o inventário e compara | `./pqc auditoria` (usa o `escopo.txt`, com as linhas `site`, `ssh` e `codigo`, e o `segredo.txt` sozinhos; `--migracao` e `--quebra` mudam o Y e o ano da quebra) → `auditoria.md` + `relatorio.md` | ⚙️ |
| 8 | Mandar o questionário para os fornecedores, inclusive os dos endpoints "não mensuráveis" | `modelos/perguntas-fornecedor.md` | 🧠 |
| 9 | Priorizar: o relatório já vem ordenado pela regra de Mosca; copiar os itens 🔴 (os atrasados primeiro) para a fase 2 do plano | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 10 | Atualizar OpenSSL (≥ 3.5) e OpenSSH (≥ 9.9) nos servidores. No Ubuntu 24.04 o `apt` não chega lá (fica em 3.0 e 9.6); as rotas estão em "Como atualizar" abaixo | `do-release-upgrade` (→ 26.04) ou proxy na frente | 🧠 |
| 11 | Aplicar TLS e SSH híbridos (com sessão aberta de reserva) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, depois `sudo sshd -t` / `nginx -t` | 🧠 |
| 12 | Trocar a cifra RSA no código por KEM híbrido | modelo em `kit/demo-pqc.mjs` | 🧠 |
| 13 | Medir de novo: tudo que era 🔴 tem que virar `pq-hibrido`, e a seção 4 da auditoria mostra as melhoras | `./pqc auditoria …` (mesmos parâmetros) | ⚙️ |
| 14 | Deixar a auditoria rodando toda semana, sem IA: regressão vira `ALERTA.md` e código 3 | `configs/agendamento/` (systemd ou cron) | ⚙️ |
| 15 | Fases 3 e 4: assinaturas, certificados automáticos e reavaliação semestral | `modelos/plano-migracao.md` + leitura da `auditoria.md` mais recente | 🧠 |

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

### CHROME-2027: a cadeia de certificados (desde a 1.3.2)

A partir de **15/03/2027**, o Chrome deixa de confiar em cadeias em que alguma **autoridade** (a raiz ou uma intermediária) usa chave ECDSA **P-256** ([comunicado do Google](https://blog.google/security/keeping-https-connections-safe-in-chrome/)). A chave P-256 do próprio site continua valendo. O kit lê a cadeia inteira e dá um resultado à parte da troca de chave:

| Resultado | O que quer dizer | Prioridade |
|---|---|---|
| `incompativel` | alguma autoridade da cadeia é P-256. Vale também quando o certificado atual vence antes do prazo: a renovação automática costuma sair da mesma autoridade | **alta** |
| `incompativel` | igual, mas a raiz é própria, fora do repositório público (PKI interna): a regra fala das raízes que o Chrome traz, então confira com quem cuida dessa raiz | média |
| `compativel` | a cadeia chegou até a raiz e nenhuma autoridade é P-256 | — |
| `nao-testado` | certificado autoassinado, ou cadeia incompleta sem nenhuma autoridade P-256 à vista: o servidor não mandou a intermediária, ou a raiz não veio e o Node não a conhece. Sem a cadeia inteira, o kit não afirma que está compatível (se já apareceu uma autoridade P-256, o resultado é `incompativel` mesmo com a cadeia incompleta) | — |
| `nao-se-aplica` | e-mail (STARTTLS, 465, 993, 995), Postgres e outras portas que o navegador não abre | — |

Correção: pedir à CA ou ao provedor um certificado emitido por cadeia RSA ou P-384 e instalar antes do prazo; se a renovação automática continuar saindo da autoridade P-256, trocar de CA ou de perfil. **P-384 resolve o Chrome, mas não é pós-quântico.** O Google também recomenda tirar a chave do próprio site de P-256 e preferir CA no padrão CNSA 1.0 (P-384, ou RSA de 3072 bits ou mais); isso é recomendação, não a regra de março. Um site pode estar `pq-hibrido` na troca de chave e `incompativel` no Chrome ao mesmo tempo: são dois resultados, e a auditoria mostra os dois em colunas separadas. Se a cadeia passar de compatível para P-256 entre duas rodadas, é regressão (`ALERTA.md` e código 3).

Medido em 10/12/2026: google.com e cloudflare.com (intermediárias WE1/WE2 do Google), github.com (Sectigo E36) e example.com (Cloudflare TLS Issuing ECC CA 3) ainda saíam por intermediária P-256. Nos quatro, o certificado do site vence antes do prazo, e o que importa é a próxima emissão sair por outra cadeia.

Leitura: o pós-quântico é **mais rápido** que RSA, mas as chaves e as assinaturas são **maiores**. O trabalho da migração está em pacotes, certificados e campos de banco, quase nada em CPU.

## Limites conhecidos

- O inventário e a descoberta são **locais**: rode em cada servidor.
- A descoberta não vê o que nenhuma fonte local mostra: aparelho desligado, rede isolada, serviço só por VPN, sistema de terceiro. Entradas do `known_hosts` com hash (padrão no Ubuntu e no Debian) não dão para ler: o kit conta e avisa.
- O escopo compara nomes como texto: `dentro 192.168.1.0/24` não cobre `db.interno`, mesmo que ele resolva para essa faixa.
- Porta aberta sem protocolo conhecido (ex.: 3000, 8080) é listada e não é medida.
- STARTTLS foi conferido em servidores reais de SMTP (smtp.gmail.com:587), IMAP e POP3 (GMX e Office 365). No Postgres, o caso "sem TLS" foi conferido em bancos reais; o caso com TLS, só no servidor de teste do kit.
- URL com senha que tenha `@`, `/` ou `#` é descartada (o host ficaria incerto) e vira aviso.
- Não lê os arquivos `Include` do `~/.ssh/config`, e o escopo só entende faixas IPv4. Endereço IPv6 literal (`[::1]:443`) ainda não é medido direito: fica como indisponível.
- `checa-ssh.sh` usa o **seu** cliente. Com OpenSSH < 9.9, um servidor que só tenha `mlkem768x25519` aparece como clássico (o relatório avisa).
- A busca no código é por padrão de texto: encontra os usos comuns em JS/TS, Python, Go, Java, C/C++, PHP, Ruby, Rust e C#, mas não substitui revisão.
- O arquivo `.pqc` da demo é didático (JSON). Em produção, use HPKE (RFC 9180) **com KEM híbrido ou ML-KEM** (as suítes clássicas do HPKE não protegem contra o quântico), ou a API da sua plataforma.
- A regra do Chrome vale pela porta: STARTTLS e as portas 465, 993, 995, 636, 853 e afins saem `nao-se-aplica`; qualquer outra porta (443, 8443, 3000…) conta como site.
- O CHROME-2027 avalia a cadeia que o servidor manda, completada com a raiz que o Node conhece (raiz cruzada com a mesma chave de uma raiz conhecida conta como raiz, e a leitura para na primeira raiz pública). O Chrome monta o caminho com o repositório de raízes dele, que não é igual ao do Node: uma raiz que o Node não conhece e o servidor não manda deixa o resultado como `nao-testado`.
- Certificado pós-quântico ainda não está em produção na Web pública (o Chrome prefere Merkle Tree Certificates; o Let's Encrypt prevê produção em 2027). O kit não tenta trocar certificados.

## Como atualizar quando o sistema é antigo

| Situação | Rota | Resultado |
|---|---|---|
| Ubuntu 24.04 (OpenSSL 3.0, OpenSSH 9.6) | atualizar para **Ubuntu 26.04 LTS** (`do-release-upgrade`) | OpenSSH 10.2 com `mlkem768x25519` padrão e OpenSSL 3.5 |
| Não dá para atualizar o sistema agora | pôr na frente um proxy que já fala PQ: Caddy (Go 1.24+), um nginx compilado com OpenSSL 3.5, ou uma CDN (Cloudflare) | o lado visitante fica PQ; a ligação proxy → aplicação deve ficar na mesma máquina ou rede privada |
| SSH em servidor antigo | mesmo no 9.6 já dá `sntrup761x25519` (híbrido). Conferir com `./pqc ssh host` | PQ híbrido sem atualizar |
| Aplicação Node | Node 24.7+ já traz OpenSSL 3.5: `ecdhCurve: 'X25519MLKEM768:X25519:P-256'` | PQ sem depender do OpenSSL do sistema |

## Requisitos

Node 24.7+ (ML-KEM e ML-DSA chegaram no 24.7.0; testado no 24.22.3) · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (qualquer versão, só para os testes) · `ss` (iproute2, para as portas abertas) · `gpg` e `docker` (opcionais).

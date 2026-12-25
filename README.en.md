# Post-quantum kit: how to move off RSA

[![Post-quantum kit: get off RSA](guia/assets/banner-en.jpg)](https://inematds.github.io/pos-quantico/guia/en/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

🎬 Project videos (in Portuguese)

- How to start the post-quantum migration · [Watch the video](https://www.youtube.com/watch?v=E_1FakUb-lQ) · [Watch the Short](https://www.youtube.com/shorts/bvkn_R3r7n8)

## What it is

RSA and elliptic curves are the locks that protect almost the whole internet, and a large quantum computer will open both. Anyone who records traffic today will be able to read all of it later. This free kit looks for where you use these locks (websites, remote access to servers, files and code), measures what is already protected by the new lock, the post-quantum one, and puts in order what to replace first. It only reads. To use it, all you need is Claude Code or Codex: you paste a request and the AI does the rest.

## 📖 User guide

Full guide (what it is, who it's for, how to get started): **https://inematds.github.io/pos-quantico/guia/en/**

## To get started, paste this request into your AI

Open Claude Code or Codex in any folder and paste:

```text
Clone the repository https://github.com/inematds/pos-quantico (if the folder already exists, or if you are already inside it, update it with git pull) and read the README and the ROADMAP. Run the kit's test (./pqc teste) and tell me whether the measurement works on this machine. Then ask me where my code is and run the discovery with those folders (./pqc descobre --codigo <pasta>: it only lists, it measures nothing). Show me what it found, ask me if I have sites or servers it didn't find (a site at a hosting provider, a server in the cloud) and which of those addresses are mine and can be measured (save this in escopo.txt, from modelos/escopo.exemplo.txt, with the folders of my code in codigo lines and the outside sites and servers in site and ssh lines, so every round measures them without me repeating them), for how many years the data that goes through each one needs to stay secret and for how many years each signing key needs to stay valid (save this in segredo.txt, with separate "assinatura" lines for the keys, from modelos/segredo.exemplo.txt, so the report can apply Mosca's rule). Run the audit (./pqc auditoria: it uses escopo.txt on its own and only reads) and explain to me in simple language the four answers: what I have, what is vulnerable (the urgent part, key exchange and ciphers, and what can wait, signatures, except the long-lived keys), what could not be verified, and what changed since the last audit. Do not change any configuration or code before my yes. With my yes: build my plan from modelos/plano-migracao.md, prepare one swap at a time with a backup copy and test before applying, and run the audit again at the end to prove that each item became post-quantum.
```

Build from scratch: [PLAYBOOK.md](PLAYBOOK.md) (in Portuguese) · Understand the subject: [ROADMAP.md](ROADMAP.md) (in Portuguese) · Changes: [CHANGELOG.md](CHANGELOG.md) (in Portuguese)

## What's new in 1.1.0: what we updated

Before, you told the kit which sites and servers to look at. Now the kit finds on its own what is on the machine and in the code, and answers four questions every round. What stays outside of it (a site at a hosting provider, a server in the cloud) you write once in `escopo.txt`, in `site` and `ssh` lines, and every round measures it, including the scheduled one:

1. **What do I have?** Endpoints found in `~/.ssh/config`, in `known_hosts`, in open ports, in Docker, nginx, Apache, and Caddy, and in the URLs in your code and `.env`. Each one says where it came from.
2. **What is vulnerable?** Key exchange and authentication appear separately. A site can have a hybrid exchange and an RSA certificate.
3. **What could I not verify?** What is pending (nobody authorized it), what is out of scope, the protocols the kit does not measure, and what did not respond. No problem detected does not mean the environment is protected.
4. **What changed?** The kit compares with the previous run: a regression creates `ALERTA.md` and exits with code 3, and a loss of coverage comes in a separate warning.

The kit only measures what is in `escopo.txt` (template in `modelos/escopo.exemplo.txt`). It now also measures email STARTTLS and Postgres. It can run on its own on a timer, without AI (`configs/agendamento/`). Full list in the [CHANGELOG](CHANGELOG.md).

**Already have the kit?** Update it like this:

```bash
cd pos-quantico && git pull
./pqc versao         # → 1.3.2
./pqc teste          # → 102/102 ok
./pqc descobre       # what it finds, measuring nothing
```

Your reports in `saida/` and your `segredo.txt` stay as they are. The first audit after the update becomes the baseline, and the comparison starts on the second. Without `escopo.txt`, the audit only lists what it found and does not measure anything on its own: create yours from `modelos/escopo.exemplo.txt`, and put in it, in `site` and `ssh` lines, the sites and servers you already measured that are not on this machine or in the code: the discovery doesn't find them on its own. If you scheduled the audit with `--sites` and `--ssh`, you can move those names to `escopo.txt` and leave the command as just `./pqc auditoria` (both ways work).

> **Why now?** On 12/02/2026 the US government and eight large technology companies called for accelerating the migration. The main reason is the "harvest now, decrypt later" risk: traffic recorded today can be opened once there is a machine able to do it. It is not confirmed that any AI has already broken RSA. Full context and sources in [ROADMAP.md](ROADMAP.md) (in Portuguese).

## What the government asks for, how it will work in practice, and what the kit does not do

**Will the bank warn you?** Probably not, and it doesn't need to: the change comes in an update to the app, the browser, or its server. A message asking you to "enable quantum protection" is a scam.

**There is no official kit to download.** The US government published orders for itself and lists of what to buy:

- **Executive Order 14412 (22/06/2026):** federal agencies' high-value systems must switch their key exchange by 31/12/2030 and their signatures by 31/12/2031. For government suppliers, the order calls for a procurement rule (FAR) requiring post-quantum standards by 31/12/2030, still a proposal. None of this applies to Brazilian companies.
- **OMB M-26-15 (24/06/2026), the memo that puts the order into practice:** each agency does an automatic inventory of where it uses cryptography (the "cryptographic bill of materials", CBOM). The kit does this on a small scale.
- **CISA list (23/01/2026, under the earlier order, EO 14306 of 2025):** product types that already have a post-quantum option (cloud, web software, network, computer protection). For these types, the government only buys what is post-quantum.
- **Statement of 02/12/2026** (NSA, CISA, the White House and the 8 companies): asks to speed up. It brings no new rule.
- **What is still coming:** the official guide on the minimum content of the CBOM (NIST and CISA, expected around March 2027) and a CISA list with specific products.
- **Brazil:** in 03/2026 the Central Bank said it is studying the topic; we found no rule as of 04/12/2026.

**In practice:**

| Who | What happens | What you do |
|---|---|---|
| Bank, large sites, browser, phone, cloud | they switch on their side, by update and usually without notifying the customer (Google and Cloudflare already use the hybrid) | keep everything updated; ignore any message asking you to "enable quantum protection" (it's a scam) |
| Your company | your own server, VPN, remote access, internal systems and suppliers do **not** switch on their own | inventory (the kit), plan, and press your suppliers |

**What the kit does not do:**

- it changes nothing on its own: it only reads, and each change goes through your yes;
- discovery finds only what this machine and the code show: it does not scan the network, does not query DNS or Certificate Transparency, and does not read the cloud. It only measures what is in `escopo.txt` or what you provide;
- it cannot see inside closed devices and programs (factory VPN, firewall, HSM, firmware, third-party system): for these, use the email in `modelos/perguntas-fornecedor.md` (in Portuguese);
- measures direct TLS on any port (sites, email 993/465, SSL VPN on 443), email STARTTLS (SMTP 25/587, IMAP 143, POP3 110), Postgres, and SSH. It does not measure IPsec, WireGuard, or OpenVPN VPNs, nor MySQL, Redis, LDAP, RDP, or VNC: these show up as "not measurable";
- for SSH, it uses your machine's client: with OpenSSH < 9.9 (Ubuntu 24.04 ships 9.6), a server that only offers `mlkem768x25519` shows up as vulnerable; measure from a 9.9+ client;
- does not replace certificates (post-quantum certificates for the public Web are expected in 2027). It alerts you when the chain needs to change because of Chrome, but the new certificate comes from the CA or the provider;
- it is not a certification of compliance with the American order or with FIPS;
- it does not protect what has already been recorded: it protects from now on.

Sources: [CISA, category list](https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president) · [order deadlines (Cybersecurity Dive)](https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/) · [OMB M-26-15 (official PDF)](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf) · [the order (Center for Cybersecurity Policy)](https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography) · [Cloudflare on the order](https://blog.cloudflare.com/post-quantum-eo-2026) · [Central Bank studies the topic (Finsiders)](https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/)

## How much it costs

The guide and the kit are free, and the measuring runs on your computer with no charge per use. For the AI to lead and explain everything, you need a Claude Code or Codex subscription: check the price on the official site. Using it counts against your plan's limit.

- **🧠 AI:** Runs the kit for you, asks the questions, explains the report, builds the plan, and prepares each swap. This counts against your plan's limit.
- **⚙️ Software, no AI:** Testing, discovery, measuring, comparison, report, and demo run on Node and the system's tools, without using any AI. You can schedule it.
- **🔌 External service:** No AI API. The only outside service is the Telegram alert: optional, off by default, and done with your own bot, with no charge from the kit.

## What’s in the kit

This kit helps you find where you still use the locks that the quantum computer will open and know what to swap first. Here’s what you get:

**The main pieces**

- **[Single command (pqc)](pqc)**: runs each piece below with one command: test, discovery, audit, diagnosis, and demo.
- **[Automatic discovery](kit/descobre.mjs)**: lists the sites, servers, and databases that show up on the machine and in the code, and says where each one came from, without measuring anything.
- **[Connection meters](kit/checa-tls.mjs)**: test whether sites, email, Postgres databases, and remote access (SSH) already accept the new lock, without logging in.
- **[Machine and code inventory](kit/inventario.mjs)**: looks for keys, certificates, program versions, and common uses of the old lock in your code.
- **[Audit with comparison](kit/auditoria.mjs)**: measures only what you authorized, compares it with the previous run, and creates an alert when a protection gets worse.
- **[Report by priority](kit/relatorio.mjs)**: gathers the results, puts the most urgent at the top, and suggests what to do for each kind of problem.
- **[Code demo](kit/demo-pqc.mjs)**: shows how to encrypt and sign a file with the new standard and compares sizes and times with the old one.

**What comes with it**

- **[Scope and deadline sheets](modelos/)**: keep what the kit may measure and for how many years each piece of data needs to stay secret.
- **[Migration plan and email to vendors](modelos/)**: organize the swap into five phases and bring eight ready-made questions for your bank, cloud, and VPN, and teach you how to evaluate the answer.
- **[Ready-made configurations](configs/)**: bring templates to turn on the new lock on sites and in SSH, and to schedule the audit every week.
- **[Playbook and study guide (in Portuguese)](PLAYBOOK.md)**: teach you how to build the kit from an empty folder and explain the subject step by step.
- **[Kit tests](testes/rodar.sh)**: check whether the measurement works on your machine, with examples and local test servers.

---

## Technical installation

No library to install: it uses Node 24.7+ (which ships OpenSSL 3.5, with ML-KEM and ML-DSA) and the system tools (`ssh`, `ssh-keygen`, `openssl`). Everything is **read-only**: nothing changes the machine's configuration.

```bash
git clone https://github.com/inematds/pos-quantico && cd pos-quantico
./pqc teste          # → 102/102 ok (with --rede: 106/106)
./pqc descobre --codigo ~/seu-app                 # lists what it found, measuring nothing
cp modelos/escopo.exemplo.txt escopo.txt          # and say what may be measured
./pqc auditoria --codigo ~/seu-app                # → saida/<data>/auditoria.md
./pqc diagnostico --sites seusite.com.br --ssh seu-servidor --codigo ~/seu-app   # the earlier mode, only what you point to
```

## What's included

| Piece | What it does |
|---|---|
| `./pqc descobre` | lists the endpoints on the machine and in the code, with the origin of each one and its scope (dentro, pendente, fora). Measures nothing and does not use the network |
| `./pqc auditoria` | discovery + measures only what the scope authorizes + inventory + comparison with the previous run → `saida/<data>/auditoria.md` (the 4 questions) and `relatorio.md`. Code 3 = regression (`ALERTA.md`) |
| `./pqc diagnostico` | machine inventory + sites + SSH servers + code → `saida/<data>/relatorio.md` (only what you point to) |
| `kit/descobre.mjs` | sources: `~/.ssh/config`, `known_hosts`, open ports (`ss`), Docker, nginx/Apache/Caddy, URLs in the code and `.env` (protocol, host, and port only) |
| `kit/auditoria.mjs` | three axes per endpoint (scope, coverage, result by use), history in `saida/historico.jsonl`, regression × loss of coverage, local alert and optional Telegram |
| `kit/lib/escopo.mjs` | `dentro`/`fora` rules from `escopo.txt`: domain, `*.domain`, IP, `/NN` range, `host:port`; and the `site`, `ssh` and `codigo` lines, measured and searched every round |
| `kit/inventario.mjs` | versions (OpenSSL, OpenSSH, Node), SSH host and user keys, `authorized_keys`, `sshd_config`, certificates, GPG keys and use of RSA/ECDH/ECDSA in the code |
| `kit/checa-tls.mjs` | does the site accept `X25519MLKEM768`? Answers `pq-hibrido`, `vulneravel`, or `nao-testado`. Also STARTTLS: `smtp://`, `imap://`, `pop3://`, `postgres://` (or ports 25/587, 143, 110, and 5432). Also reads the certificate chain and flags it as **CHROME-2027** when any certificate authority uses a P-256 key |
| `kit/checa-ssh.sh` | which key exchange the SSH server negotiates (stops before login) |
| `kit/relatorio.mjs` | pulls everything together in Markdown, by priority, with what to do. With `--segredo` it applies Mosca's rule target by target |
| `kit/demo-pqc.mjs` | how to replace RSA in **your code**: hybrid X25519 + ML-KEM-768 cipher → AES-256-GCM, ML-DSA-65 signature and comparison with RSA |
| `configs/` | SSH (server and client) and TLS (nginx, Apache, HAProxy, Caddy, Node) ready to copy |
| `modelos/plano-migracao.md` | 5-phase plan (0 to 4) with Mosca's rule and the NIST deadlines |
| `modelos/escopo.exemplo.txt` | template for `escopo.txt`: what the kit may measure on its own (`dentro`), what it never measures (`fora`) and the sites, servers and folders of every round (`site`, `ssh`, `codigo`) |
| `configs/agendamento/` | systemd timer and cron line to run the audit every week, without AI |
| `modelos/segredo.exemplo.txt` | template for `segredo.txt`: for how many years the data of each site, server, or folder needs to stay secret (the X in Mosca's rule; comments in Portuguese) |
| `modelos/perguntas-fornecedor.md` | ready-made email for banks, cloud, VPN and ERP, with a table for evaluating the answer |
| `testes/rodar.sh` | 106 tests: 102 offline (5 local TLS servers, 23 for CHROME-2027 with chains built on the fly, 13 for Mosca's rule, 5 for scope, 10 for discovery and secret leakage, 27 for audit with local STARTTLS servers, regression, and a fake Telegram) + 4 with `--rede` (cloudflare.com, with the chain; github.com; smtp.gmail.com:587) |

## How to read the result

In the audit, each endpoint has three axes:

| Axis | Values |
|---|---|
| Scope | `dentro` (measured) · `pendente` (found, nobody authorized it, no connection) · `fora` (never measured) |
| Coverage | `medido` · `nao-mensuravel` (protocol the kit does not measure) · `indisponivel` (did not respond: does not mean safe) · `descoberto` (only found) |
| Result, by use | key exchange (`pq-hibrido`, `vulneravel`, "no TLS") and authentication (certificate or host key), kept separate |

In the comparison, **regression** = it was protected and went back to the old lock (code 3, `ALERTA.md`), even if the endpoint was down in the middle. **Loss of coverage** = it was measured and now is not: a separate warning, never counted as safe.

States of each item:

| State | Means | Priority |
|---|---|---|
| `pq-hibrido` / `pos-quantico` | already protected | informational |
| `vulneravel` in **key exchange or cipher** | today's data may be opened in the future | 🔴 **high** |
| `vulneravel` in **signature/authentication** (RSA, ECDSA, Ed25519) | replace in the normal cycle, by 2030 | 🟡 medium |
| RSA < 2048, DSA or 1024-bit DH | weak **today**, even without quantum | 🔴 high |
| with `segredo.txt`: key exchange with **X + Y > Z** | already late by Mosca's rule; moves to the top | 🔴 high, first |
| with `segredo.txt`: key exchange with **X + Y ≤ Z** | the data is short-lived; fits in the normal cycle | 🟡 medium |
| `assinatura <trecho> <anos>` line in `segredo.txt`, with **X + Y > Z** (internal CA, firmware) | the key will still be valid when the old lock falls; a signature never goes down | 🔴 high, first |
| `nao-testado` | could not be measured; never counts as good or bad | informational |

## The process, start to finish

🧠 session (you + Claude/Codex) · ⚙️ script · 🤖 `claude -p`

| # | Step | Command | Who |
|---|---|---|---|
| 1 | Understand the problem and the order of the migration | read [ROADMAP.md](ROADMAP.md) (in Portuguese) | 🧠 |
| 2 | Check that the environment measures PQ (Node 24.7+) and that the kit works | `./pqc teste` → `102/102 ok` (with `--rede`: `106/106`) | ⚙️ |
| 3 | See in practice what changes in the code and in key sizes | `./pqc demo` | ⚙️ |
| 4 | Phase 0: decide which data needs to stay secret, and for how long | fill in phase 0 of `modelos/plano-migracao.md` and copy `modelos/segredo.exemplo.txt` to `segredo.txt`, with the X of each target | 🧠 |
| 5 | See what the kit finds on its own in the machine and in the code (measures nothing) | `./pqc descobre --codigo ~/app` | ⚙️ |
| 6 | Say what may be measured: what is yours stays `dentro`, what must not be touched stays `fora`, and the sites, servers and code folders the discovery doesn't find go in as `site`, `ssh` and `codigo` | copy `modelos/escopo.exemplo.txt` to `escopo.txt` and adjust | 🧠 |
| 7 | Audit each machine: discover, measure what the scope authorizes, take inventory, and compare | `./pqc auditoria` (uses `escopo.txt`, with its `site`, `ssh` and `codigo` lines, and `segredo.txt` on its own; `--migracao` and `--quebra` change Y and the break year) → `auditoria.md` + `relatorio.md` | ⚙️ |
| 8 | Send the questionnaire to the vendors, including those of the "not measurable" endpoints | `modelos/perguntas-fornecedor.md` | 🧠 |
| 9 | Prioritize: the report already comes sorted by Mosca's rule; copy the 🔴 items (the overdue ones first) to phase 2 of the plan | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 10 | Update OpenSSL (≥ 3.5) and OpenSSH (≥ 9.9) on the servers. On Ubuntu 24.04 `apt` does not get there (it stays at 3.0 and 9.6); the routes are in "How to update" below | `do-release-upgrade` (→ 26.04) or a proxy in front | 🧠 |
| 11 | Apply hybrid TLS and SSH (with a spare open session) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, then `sudo sshd -t` / `nginx -t` | 🧠 |
| 12 | Replace RSA encryption in the code with a hybrid KEM | template in `kit/demo-pqc.mjs` | 🧠 |
| 13 | Measure again: everything that was 🔴 must become `pq-hibrido`, and section 4 of the audit shows the improvements | `./pqc auditoria …` (same parameters) | ⚙️ |
| 14 | Leave the audit running every week, without AI: a regression becomes `ALERTA.md` and code 3 | `configs/agendamento/` (systemd or cron) | ⚙️ |
| 15 | Phases 3 and 4: signatures, automatic certificates, and a six-month review | `modelos/plano-migracao.md` + reading the latest `auditoria.md` | 🧠 |

## Real example (from this machine, 12/03/2026)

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

### CHROME-2027: the certificate chain (since 1.3.2)

Starting **15/03/2027**, Chrome will stop trusting chains in which any **certificate authority** (the root or an intermediate) uses an ECDSA **P-256** key ([Google’s announcement](https://blog.google/security/keeping-https-connections-safe-in-chrome/)). The site’s own P-256 key will still be accepted. The kit reads the entire chain and reports a result separately from the key exchange result:

| Result | What it means | Priority |
|---|---|---|
| `incompativel` | A certificate authority in the chain uses P-256. This also applies when the current certificate expires before the deadline, since automatic renewal usually uses the same authority | **high** |
| `incompativel` | Same result, but the root is private and outside the public root store (internal PKI). The rule covers the roots that ship with Chrome, so check with whoever manages that root | medium |
| `compativel` | The chain reaches the root, and no certificate authority uses P-256 | — |
| `nao-testado` | The certificate is self-signed or the chain is incomplete. The server either omitted the intermediate or omitted a root that Node does not know. Without the full chain, the kit cannot confirm compatibility | — |
| `nao-se-aplica` | Email (STARTTLS, 465, 993, 995), Postgres, and other ports the browser does not open | — |

To fix this, ask the CA or provider for a certificate issued under an RSA or P-384 chain and install it before the deadline. If automatic renewal keeps using the P-256 authority, switch CAs or certificate profiles. **P-384 meets Chrome’s requirement, but it is not post-quantum.** Google also recommends moving the site’s own key away from P-256 and choosing a CA that follows CNSA 1.0 (P-384, or RSA with 3072 bits or more). That is a recommendation, not the March rule. A site can be `pq-hibrido` for key exchange and `incompativel` in Chrome at the same time. The audit shows the two results in separate columns. If the chain goes from compatible to using P-256 between two runs, it is a regression (`ALERTA.md` and exit code 3).

Measured on 10/12/2026: google.com and cloudflare.com (Google’s WE1/WE2 intermediates), github.com (Sectigo E36), and example.com (Cloudflare TLS Issuing ECC CA 3) still used P-256 intermediates. In all four cases, the site certificate expires before the deadline. What matters is that the next certificate is issued under a different chain.

Takeaway: post-quantum is **faster** than RSA, but the keys and signatures are **larger**. The migration work is in packets, certificates and database fields, and almost none in CPU.

## Known limitations

- Inventory and discovery are **local**: run them on each server.
- Discovery does not see what no local source shows: powered-off devices, isolated networks, services reachable only over VPN, third-party systems. Hashed `known_hosts` entries (the default on Ubuntu and Debian) cannot be read: the kit counts them and warns you.
- Scope compares names as text: `dentro 192.168.1.0/24` does not cover `db.interno`, even if it resolves to that range.
- An open port with no known protocol (e.g., 3000, 8080) is listed and not measured.
- STARTTLS was checked on real SMTP servers (smtp.gmail.com:587), IMAP and POP3 (GMX and Office 365). On Postgres, the "no TLS" case was checked on real databases; the TLS case only on the kit's test server.
- A URL with a password containing `@`, `/`, or `#` is discarded (the host would be uncertain) and becomes a warning.
- It doesn't read the `Include` files from `~/.ssh/config`, and the scope only understands IPv4 ranges. A literal IPv6 address (`[::1]:443`) is still not measured properly: it is reported as unavailable.
- `checa-ssh.sh` uses **your** client. With OpenSSH < 9.9, a server that only has `mlkem768x25519` shows up as classical (the report warns about this).
- The code search is by text pattern: it finds the common uses in JS/TS, Python, Go, Java, C/C++, PHP, Ruby, Rust and C#, but it does not replace a review.
- The demo's `.pqc` file is didactic (JSON). In production, use HPKE (RFC 9180) **with a hybrid KEM or ML-KEM** (HPKE's classical suites do not protect against quantum), or your platform's API.
- CHROME-2027 evaluates the chain sent by the server, completing it with the root known to Node. A cross-signed root with the same key as a known root counts as a root, and the check stops at the first public root. Chrome builds the path using its own root store, which differs from Node’s. If Node does not know the root and the server does not send it, the result is `nao-testado`.
- A post-quantum certificate is not yet in production on the public Web (Chrome prefers Merkle Tree Certificates; Let's Encrypt plans production for 2027). The kit does not try to replace certificates.

## How to upgrade when the system is old

| Situation | Route | Result |
|---|---|---|
| Ubuntu 24.04 (OpenSSL 3.0, OpenSSH 9.6) | upgrade to **Ubuntu 26.04 LTS** (`do-release-upgrade`) | OpenSSH 10.2 with `mlkem768x25519` by default and OpenSSL 3.5 |
| Can't upgrade the system right now | put in front a proxy that already speaks PQ: Caddy (Go 1.24+), an nginx built with OpenSSL 3.5, or a CDN (Cloudflare) | the visitor side becomes PQ; the proxy → application link should stay on the same machine or private network |
| SSH on an old server | even on 9.6 you already get `sntrup761x25519` (hybrid). Check with `./pqc ssh host` | hybrid PQ without upgrading |
| Node application | Node 24.7+ already ships OpenSSL 3.5: `ecdhCurve: 'X25519MLKEM768:X25519:P-256'` | PQ without depending on the system's OpenSSL |

## Requirements

Node 24.7+ (ML-KEM and ML-DSA arrived in 24.7.0; tested on 24.22.3) · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (any version, only for the tests) · `ss` (iproute2, for open ports) · `gpg` and `docker` (optional).

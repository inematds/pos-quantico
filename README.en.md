# Post-quantum kit: how to move off RSA

[![Post-quantum kit: get off RSA](guia/assets/banner-en.jpg)](https://inematds.github.io/pos-quantico/guia/en/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## What it is

RSA and elliptic curves are the locks that protect almost the whole internet, and a large quantum computer will open both. Anyone who records traffic today will be able to read all of it later. This free kit looks for where you use these locks (websites, remote access to servers, files and code), measures what is already protected by the new lock, the post-quantum one, and puts in order what to replace first. It only reads. To use it, all you need is Claude Code or Codex: you paste a request and the AI does the rest.

## 📖 User guide

Full guide (what it is, who it's for, how to get started): **https://inematds.github.io/pos-quantico/guia/en/**

## To get started, paste this request into your AI

Open Claude Code or Codex in any folder and paste:

```text
Clone the repository https://github.com/inematds/pos-quantico and read the README and the ROADMAP. Run the kit's test (./pqc teste) and tell me whether the measurement works on this machine. Then ask me which are my sites, my SSH servers, and my code folders, for how many years the data passing through each one needs to stay secret, and for how many years each signing key needs to stay valid (record this in segredo.txt, with separate "assinatura" lines for the keys, starting from modelos/segredo.exemplo.txt, so the report can apply Mosca's rule). Run the diagnostic (it only reads) and explain the report to me in plain language: what is urgent (key exchange and cipher), what can wait (signatures, except long-lived keys), what is already protected, and what could not be measured. Do not change any configuration or code before my yes. With my yes: build my plan from modelos/plano-migracao.md, prepare one switchover at a time with a backup and test before applying, and run the diagnostic again at the end to prove that each item became post-quantum.
```

Build from scratch: [PLAYBOOK.md](PLAYBOOK.md) (in Portuguese) · Understand the subject: [ROADMAP.md](ROADMAP.md) (in Portuguese)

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
- it does not discover everything on the network by itself: it measures what you point it to;
- it cannot see inside closed devices and programs (factory VPN, firewall, HSM, firmware, third-party system): for these, use the email in `modelos/perguntas-fornecedor.md` (in Portuguese);
- it measures TLS directly on any port (sites, email 993/465, SSL VPN on 443) and SSH; it does not measure STARTTLS (587/25/143) or IPsec, WireGuard or OpenVPN VPN;
- for SSH, it uses your machine's client: with OpenSSH < 9.9 (Ubuntu 24.04 ships 9.6), a server that only offers `mlkem768x25519` shows up as vulnerable; measure from a 9.9+ client;
- it does not replace certificates (the post-quantum certificate for the public Web is planned for 2027);
- it is not a certification of compliance with the American order or with FIPS;
- it does not protect what has already been recorded: it protects from now on.

Sources: [CISA, category list](https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president) · [order deadlines (Cybersecurity Dive)](https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/) · [OMB M-26-15 (official PDF)](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf) · [the order (Center for Cybersecurity Policy)](https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography) · [Cloudflare on the order](https://blog.cloudflare.com/post-quantum-eo-2026) · [Central Bank studies the topic (Finsiders)](https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/)

---

## Technical installation

No library to install: it uses Node 24.7+ (which ships OpenSSL 3.5, with ML-KEM and ML-DSA) and the system tools (`ssh`, `ssh-keygen`, `openssl`). Everything is **read-only**: nothing changes the machine's configuration.

```bash
git clone https://github.com/inematds/pos-quantico && cd pos-quantico
./pqc teste          # → 37/37 ok (with --rede: 39/39)
./pqc diagnostico --sites seusite.com.br --ssh seu-servidor --codigo ~/seu-app
```

## What's included

| Piece | What it does |
|---|---|
| `./pqc diagnostico` | inventory of the machine + sites + SSH servers + code → `saida/<data>/relatorio.md` |
| `kit/inventario.mjs` | versions (OpenSSL, OpenSSH, Node), SSH host and user keys, `authorized_keys`, `sshd_config`, certificates, GPG keys and use of RSA/ECDH/ECDSA in the code |
| `kit/checa-tls.mjs` | does the site accept `X25519MLKEM768`? Answers `pq-hibrido`, `vulneravel` or `nao-testado` |
| `kit/checa-ssh.sh` | which key exchange the SSH server negotiates (stops before login) |
| `kit/relatorio.mjs` | pulls everything together in Markdown, by priority, with what to do. With `--segredo` it applies Mosca's rule target by target |
| `kit/demo-pqc.mjs` | how to replace RSA in **your code**: hybrid X25519 + ML-KEM-768 cipher → AES-256-GCM, ML-DSA-65 signature and comparison with RSA |
| `configs/` | SSH (server and client) and TLS (nginx, Apache, HAProxy, Caddy, Node) ready to copy |
| `modelos/plano-migracao.md` | 5-phase plan (0 to 4) with Mosca's rule and the NIST deadlines |
| `modelos/segredo.exemplo.txt` | template for `segredo.txt`: for how many years the data of each site, server, or folder needs to stay secret (the X in Mosca's rule; comments in Portuguese) |
| `modelos/perguntas-fornecedor.md` | ready-made email for banks, cloud, VPN and ERP, with a table for evaluating the answer |
| `testes/rodar.sh` | 39 tests: 37 without internet (including 5 local TLS servers: hybrid, NIST hybrid, X25519, TLS 1.2 RSA, and DHE; plus 12 for Mosca's rule) + 2 with `--rede` |

## How to read the result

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
| 2 | Check that the environment measures PQ (Node 24.7+) and that the kit works | `./pqc teste` → `37/37 ok` (with `--rede`: `39/39`) | ⚙️ |
| 3 | See in practice what changes in the code and in key sizes | `./pqc demo` | ⚙️ |
| 4 | Phase 0: decide which data needs to stay secret, and for how long | fill in phase 0 of `modelos/plano-migracao.md` and copy `modelos/segredo.exemplo.txt` to `segredo.txt`, with the X of each target | 🧠 |
| 5 | Diagnostic of each machine, site, SSH server, and repository | `./pqc diagnostico --sites a.com,b.com --ssh host1,host2 --codigo ~/app` (uses `segredo.txt` on its own; `--migracao` and `--quebra` change the Y and the break year) | ⚙️ |
| 6 | Send the questionnaire to the vendors | `modelos/perguntas-fornecedor.md` | 🧠 |
| 7 | Prioritize: the report already comes sorted by Mosca's rule; copy the 🔴 items (the late ones first) to phase 2 of the plan | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 8 | Update OpenSSL (≥ 3.5) and OpenSSH (≥ 9.9) on the servers. On Ubuntu 24.04 `apt` doesn't get there (it stays at 3.0 and 9.6); the routes are in "How to upgrade" below | `do-release-upgrade` (→ 26.04) or a proxy in front | 🧠 |
| 9 | Apply hybrid TLS and SSH (with a spare session open) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, then `sudo sshd -t` / `nginx -t` | 🧠 |
| 10 | Replace the RSA cipher in the code with a hybrid KEM | template in `kit/demo-pqc.mjs` | 🧠 |
| 11 | Measure again: everything that was 🔴 must become `pq-hibrido` | `./pqc diagnostico …` (same targets) | ⚙️ |
| 12 | Phases 3 and 4: signatures, automatic certificates and semiannual reassessment | `modelos/plano-migracao.md` + `./pqc diagnostico` every 6 months | 🧠 + ⚙️ |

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

Takeaway: post-quantum is **faster** than RSA, but the keys and signatures are **larger**. The migration work is in packets, certificates and database fields, and almost none in CPU.

## Known limitations

- The inventory is **local**: run it on each server.
- `checa-ssh.sh` uses **your** client. With OpenSSH < 9.9, a server that only has `mlkem768x25519` shows up as classical (the report warns about this).
- The code search is by text pattern: it finds the common uses in JS/TS, Python, Go, Java, C/C++, PHP, Ruby, Rust and C#, but it does not replace a review.
- The demo's `.pqc` file is didactic (JSON). In production, use HPKE (RFC 9180) **with a hybrid KEM or ML-KEM** (HPKE's classical suites do not protect against quantum), or your platform's API.
- A post-quantum certificate is not yet in production on the public Web (Chrome prefers Merkle Tree Certificates; Let's Encrypt plans production for 2027). The kit does not try to replace certificates.

## How to upgrade when the system is old

| Situation | Route | Result |
|---|---|---|
| Ubuntu 24.04 (OpenSSL 3.0, OpenSSH 9.6) | upgrade to **Ubuntu 26.04 LTS** (`do-release-upgrade`) | OpenSSH 10.2 with `mlkem768x25519` by default and OpenSSL 3.5 |
| Can't upgrade the system right now | put in front a proxy that already speaks PQ: Caddy (Go 1.24+), an nginx built with OpenSSL 3.5, or a CDN (Cloudflare) | the visitor side becomes PQ; the proxy → application link should stay on the same machine or private network |
| SSH on an old server | even on 9.6 you already get `sntrup761x25519` (hybrid). Check with `./pqc ssh host` | hybrid PQ without upgrading |
| Node application | Node 24.7+ already ships OpenSSL 3.5: `ecdhCurve: 'X25519MLKEM768:X25519:P-256'` | PQ without depending on the system's OpenSSL |

## Requirements

Node 24.7+ (ML-KEM and ML-DSA arrived in 24.7.0; tested on 24.22.3) · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (any version, only for the tests) · `gpg` (optional).

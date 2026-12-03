# Kit pós-quântico: como sair do RSA

Construir do zero: [PLAYBOOK.md](PLAYBOOK.md) · Entender: [ROADMAP.md](ROADMAP.md)

Kit prático para descobrir onde você depende de RSA (e de curvas elípticas, que caem junto), medir o que já está protegido e migrar na ordem certa: **primeiro a troca de chave, depois as assinaturas**.

Sem biblioteca para instalar: usa Node 24.7+ (que traz OpenSSL 3.5, com ML-KEM e ML-DSA) e as ferramentas do sistema (`ssh`, `ssh-keygen`, `openssl`). Tudo é **só leitura**: nada muda a configuração da máquina.

> **Por que agora?** Em 02/12/2026 o governo dos EUA e oito grandes empresas de tecnologia pediram para acelerar a migração. O motivo principal é o risco "colher agora, decifrar depois": o tráfego gravado hoje pode ser aberto quando houver máquina para isso. Não está confirmado que alguma IA já tenha quebrado RSA. Contexto completo e fontes em [ROADMAP.md](ROADMAP.md).

## O que tem

| Peça | O que faz |
|---|---|
| `./pqc diagnostico` | inventário da máquina + sites + servidores SSH + código → `saida/<data>/relatorio.md` |
| `kit/inventario.mjs` | versões (OpenSSL, OpenSSH, Node), chaves de host e de usuário SSH, `authorized_keys`, `sshd_config`, certificados, chaves GPG e uso de RSA/ECDH/ECDSA no código |
| `kit/checa-tls.mjs` | o site aceita `X25519MLKEM768`? Responde `pq-hibrido`, `vulneravel` ou `nao-testado` |
| `kit/checa-ssh.sh` | qual troca de chave o servidor SSH negocia (para antes do login) |
| `kit/relatorio.mjs` | junta tudo em Markdown, por prioridade, com o que fazer |
| `kit/demo-pqc.mjs` | como trocar RSA no **seu código**: cifra híbrida X25519 + ML-KEM-768 → AES-256-GCM, assinatura ML-DSA-65 e comparação com RSA |
| `configs/` | SSH (servidor e cliente) e TLS (nginx, Apache, HAProxy, Caddy, Node) prontos para copiar |
| `modelos/plano-migracao.md` | plano em 5 fases (0 a 4) com a regra de Mosca e os prazos do NIST |
| `modelos/perguntas-fornecedor.md` | e-mail pronto para banco, nuvem, VPN e ERP, com tabela de como avaliar a resposta |
| `testes/rodar.sh` | 21 testes (19 sem rede + 2 com `--rede`) |

## Como ler o resultado

| Estado | Significa | Prioridade |
|---|---|---|
| `pq-hibrido` / `pos-quantico` | já protegido | informativo |
| `vulneravel` em **troca de chave ou cifra** | o dado de hoje pode ser aberto no futuro | 🔴 **alta** |
| `vulneravel` em **assinatura/autenticação** (RSA, ECDSA, Ed25519) | troca no ciclo normal, até 2030 | 🟡 média |
| RSA < 2048 ou DSA | fraco **hoje**, mesmo sem quântico | 🔴 alta |
| `nao-testado` | não deu para medir; nunca conta como bom nem como ruim | informativo |

## O processo, do início ao fim

🧠 sessão (você + Claude/Codex) · ⚙️ script · 🤖 `claude -p`

| # | Passo | Comando | Quem |
|---|---|---|---|
| 1 | Entender o problema e a ordem da migração | ler [ROADMAP.md](ROADMAP.md) | 🧠 |
| 2 | Conferir se o ambiente mede PQ (Node 24.7+) e se o kit funciona | `./pqc teste --rede` → `21/21 ok` | ⚙️ |
| 3 | Ver na prática o que muda no código e no tamanho das chaves | `./pqc demo` | ⚙️ |
| 4 | Fase 0: decidir que dado precisa ficar secreto, e por quanto tempo | preencher a fase 0 de `modelos/plano-migracao.md` | 🧠 |
| 5 | Diagnóstico de cada máquina, site, servidor SSH e repositório | `./pqc diagnostico --sites a.com,b.com --ssh host1,host2 --codigo ~/app` | ⚙️ |
| 6 | Mandar o questionário para os fornecedores | `modelos/perguntas-fornecedor.md` | 🧠 |
| 7 | Priorizar: copiar os itens 🔴 do relatório para a fase 2 do plano | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 8 | Atualizar OpenSSL (≥ 3.5) e OpenSSH (≥ 9.9) nos servidores | gerenciador de pacotes do sistema | 🧠 |
| 9 | Aplicar TLS e SSH híbridos (com sessão aberta de reserva) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, depois `sudo sshd -t` / `nginx -t` | 🧠 |
| 10 | Trocar a cifra RSA no código por KEM híbrido | modelo em `kit/demo-pqc.mjs` | 🧠 |
| 11 | Medir de novo: tudo que era 🔴 tem que virar `pq-hibrido` | `./pqc diagnostico …` (mesmos alvos) | ⚙️ |
| 12 | Fases 3 e 4: assinaturas, certificados automáticos e reavaliação semestral | `modelos/plano-migracao.md` + `./pqc diagnostico` a cada 6 meses | 🧠 + ⚙️ |

## Exemplo real (desta máquina, 03/12/2026)

```
$ ./pqc site cloudflare.com inema.club
pq-hibrido   cloudflare.com:443               X25519MLKEM768  · cert ecdsa-prime256v1
pq-hibrido   inema.club:443                   X25519MLKEM768  · cert rsa 2048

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
- O arquivo `.pqc` da demo é didático (JSON). Em produção, use HPKE (RFC 9180) ou a API da sua plataforma.
- Certificado pós-quântico na Web pública ainda não existe: o kit não tenta trocar certificados.

## Requisitos

Node 24.7+ · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (qualquer versão, só para os testes) · `gpg` (opcional).

# Playbook: construir o kit pós-quântico a partir de uma pasta vazia

Este manual mostra como montar, do zero, as ferramentas que encontram RSA e curvas elípticas na sua máquina, nos seus sites e no seu código, e que medem o que já está protegido. Para operar o kit pronto, use o [README](README.md). Para entender o assunto, use o [ROADMAP](ROADMAP.md).

## 1. O que você vai construir

Você vai construir dois comandos. `./pqc diagnostico` entrega um relatório de migração com as pendências em ordem de prioridade, para os alvos que você aponta. `./pqc auditoria` acha os alvos sozinho, mede só o que o escopo autoriza e compara com a rodada anterior. Os dois rodam na hora, na sua máquina, sem instalar biblioteca.

```
 ~/.ssh, portas, Docker, nginx, código ──► descobre.mjs ──► endpoints (com origem)
                                                │  lib/escopo.mjs: dentro · pendente · fora · site/ssh/codigo
                                                ▼
                                  só "dentro" ──► checa-tls.mjs (TLS e STARTTLS) / checa-ssh.sh
                                                ▼
 rodada anterior (saida/*/auditoria.json) ──► auditoria.mjs ──► auditoria.md (4 perguntas) + ALERTA.md
 máquina ──► inventario.mjs ──┐
 sites ────► checa-tls.mjs ───┼──► *.json ──► relatorio.mjs ──► relatorio.md
 SSH ──────► checa-ssh.sh ────┤        (todos usam lib/classifica.mjs)
 código ───► inventario.mjs ──┘
 demo-pqc.mjs: modelo de código para trocar RSA por X25519 + ML-KEM-768
```

Termos usados:
- **NIST:** o órgão de padrões dos EUA que escolheu os algoritmos pós-quânticos.
- **RSA:** a fechadura clássica baseada em fatorar números grandes. **Curva elíptica** (ECDH, ECDSA, X25519, Ed25519) é a outra família clássica. Um computador quântico grande quebra as duas.
- **TLS:** o protocolo do cadeado do navegador (HTTPS). **SSH:** o acesso remoto a servidores; `sshd_config` é a configuração do servidor SSH.
- **KEM:** mecanismo para combinar uma chave. "Encapsular" gera uma chave secreta e um pacote que só o dono da chave privada abre.
- **PEM:** arquivo de chave ou certificado em texto (`-----BEGIN …`). **GPG:** ferramenta de cifra e assinatura de e-mails e arquivos.
- **SLH-DSA:** assinatura pós-quântica baseada só em hash, a reserva do ML-DSA.
- **Salt:** valor público misturado na derivação da chave para amarrá-la àquela troca.
- **ML-KEM**: padrão do NIST para combinar uma chave secreta (troca de chave). Substitui RSA-OAEP e ECDH.
- **ML-DSA**: padrão do NIST para assinatura. Substitui RSA, ECDSA e Ed25519.
- **Híbrido**: clássico e pós-quântico juntos. Para abrir, o atacante precisa quebrar os dois.
- **HNDL** ("colher agora, decifrar depois"): alguém grava hoje o tráfego cifrado e abre quando tiver máquina para isso.
- **Aperto de mão (handshake):** a conversa inicial em que cliente e servidor combinam a chave da conexão. No TLS, o "grupo" é o algoritmo dessa combinação (ex.: `X25519MLKEM768`).
- **sntrup761x25519:** troca de chave híbrida do OpenSSH, mais antiga (NTRU Prime + X25519). Também é pós-quântica.
- **OAEP:** o modo padrão de cifrar com RSA. Onde aparece, há cifra RSA.
- **HKDF:** função que transforma segredos em uma chave de tamanho certo.
- **AES-256-GCM:** cifra simétrica que também detecta adulteração. Não precisa trocar.
- **HPKE (RFC 9180):** formato padronizado de "cifrar para a chave pública de alguém". Em produção, use HPKE **com KEM híbrido ou ML-KEM** no lugar do formato da demo (as suítes clássicas do HPKE, com X25519, X448 ou curvas P, não protegem contra o quântico).
- **Regra de Mosca:** se o tempo que o dado precisa ficar secreto, somado ao tempo da migração, passa do tempo até a quebra, você já está atrasado.
- **ESM:** módulo JavaScript moderno (`import`/`export`, arquivo `.mjs`).
- **stdout/stderr:** as duas saídas de texto de um comando, a normal e a de mensagens. Alguns comandos escrevem a versão na segunda.
- **CBOM:** inventário de criptografia (*Cryptography Bill of Materials*), a lista de onde cada algoritmo é usado.
- **Endpoint:** um ponto de conexão, `host:porta`, onde dá para medir a criptografia de verdade.
- **Escopo:** a lista do que o kit pode medir sozinho (`escopo.txt`). Achar não é medir.
- **STARTTLS:** quando o protocolo começa sem cifra e liga o TLS no meio da conversa (SMTP, IMAP, POP3; no Postgres, o pedido se chama SSLRequest).
- **Regressão:** um endpoint que estava protegido e voltou ao cadeado antigo. **Perda de cobertura:** era medido e agora não é.

## 2. Antes de começar

| Precisa | Versão | Conferir |
|---|---|---|
| Node | 24.7 ou mais novo (testado no 24.22.3) | `node -e 'require("crypto").generateKeyPairSync("ml-kem-768")' && echo ok` → `ok` |
| OpenSSH | qualquer (9.0+ para ver híbrido) | `ssh -Q kex \| grep -E 'mlkem\|sntrup'` |
| openssl | qualquer (só nos testes) | `openssl version` |
| bash | do sistema | `bash --version \| head -1` → `GNU bash …` |

Custo: R$ 0. Não usa API nem modelo. Testado em Ubuntu 24.04 (OpenSSL 3.0.13, OpenSSH 9.6), em 03/12/2026.

Por que Node: o Node 24 traz o próprio OpenSSL 3.5. Assim você mede TLS pós-quântico mesmo que o `openssl` do sistema seja antigo, como o 3.0 do Ubuntu 24.04.

## 3. A árvore final

```
pos-quantico/
├── pqc                         comando único: descobre, auditoria, diagnostico, site, ssh, demo, teste, versao
├── VERSION · CHANGELOG.md
├── kit/
│   ├── lib/classifica.mjs      regra de prioridade (troca de chave = alta, assinatura = média) + regra de Mosca
│   ├── lib/escopo.mjs          regras dentro/fora e linhas site/ssh/codigo do escopo.txt
│   ├── descobre.mjs            acha os endpoints da máquina e do código (sem rede)
│   ├── auditoria.mjs           mede o que está no escopo, compara, histórico, alerta
│   ├── inventario.mjs          versões, chaves SSH, sshd_config, certificados, GPG, código
│   ├── checa-tls.mjs           o site aceita X25519MLKEM768? (TLS direto e STARTTLS)
│   ├── checa-ssh.sh            qual troca de chave o servidor SSH negocia
│   ├── relatorio.mjs           junta os JSON em relatorio.md
│   └── demo-pqc.mjs            cifra híbrida, assinatura ML-DSA, comparação com RSA
├── configs/ssh/                sshd-pqc.conf, cliente-pqc.conf
├── configs/tls/nginx-pqc.conf  nginx (+ Apache, HAProxy, Caddy, Node no rodapé)
├── configs/agendamento/        pqc-auditoria.service, .timer, cron.txt
├── modelos/                    plano-migracao.md, perguntas-fornecedor.md, segredo.exemplo.txt, escopo.exemplo.txt
├── testes/rodar.sh             106 testes (4 deles com --rede)
├── testes/servidor-tls.mjs     5 servidores TLS locais para testar sem internet
├── testes/servidor-starttls.mjs SMTP, IMAP, POP3, Postgres falsos + contadores de conexão
├── saida/                      rodadas e historico.jsonl (fora do git)
├── README.md · ROADMAP.md · PLAYBOOK.md
├── README.en.md · README.es.md · guia/ · capa/ · .github/workflows/pages.yml · .nojekyll · FALHAS.md   tradução, página, publicação e registro de falhas (opcionais para o kit)
└── .gitignore
```

## 4. Passos

Há dois caminhos. Escolha um:
- **Construir com agente (padrão deste playbook):** comece pelo passo 1 e use o prompt de cada passo. O arquivo do repo serve de gabarito.
- **Copiar:** em vez do passo 1, rode `git clone https://github.com/inematds/pos-quantico && cd pos-quantico`. Pule os prompts e rode só as conferências.

Os passos 4, 5 e 8 conectam em cloudflare.com e github.com, e a conferência do passo 13 em smtp.gmail.com. Sem internet, use a conferência local do passo 10 (servidores TLS em 127.0.0.1) e, para o STARTTLS, os testes do passo 14 (servidores falsos em 127.0.0.1).

### Passo 1: criar a pasta
🧠 você

```bash
mkdir -p ~/projetos/pos-quantico/{kit/lib,configs/ssh,configs/tls,configs/agendamento,modelos,testes} && cd ~/projetos/pos-quantico
git init && printf 'saida/\nnode_modules/\nsegredo.txt\nescopo.txt\n' > .gitignore
```
Conferência: `ls` → `configs  kit  modelos  testes`

### Passo 2: a regra de prioridade
🤖 Claude Code · arquivo `kit/lib/classifica.mjs` (102 linhas, no repo)

Este é o coração do kit. Uma única função decide o estado e a prioridade de qualquer achado:

```js
if (classico) {
  if (uso === 'troca-de-chave' || uso === 'cifra')
    return { estado: 'vulneravel', prioridade: 'alta', motivo: '... (HNDL)' };
  return { estado: 'vulneravel', prioridade: 'media', motivo: '... até 2030 (NIST IR 8547)' };
}
```

Antes disso, a função já trata os casos especiais: híbrido (ML-KEM com X25519) vira `pq-hibrido`, DSA e RSA com menos de 2048 bits viram `alta`, e AES-256/SHA-256 viram `ok`.

Prompt:
> Crie `kit/lib/classifica.mjs` (ESM, sem dependências). Exporte `classifica({algoritmo, uso, bits})`, que devolve `{estado, prioridade, motivo}`. Estados: pos-quantico, pq-hibrido, vulneravel, nao-testado, ok. Regras: nome com mlkem/sntrup/kyber junto de x25519/p256 = pq-hibrido; ML-KEM/ML-DSA/SLH-DSA = pos-quantico; DSA ou RSA < 2048 = vulneravel/alta; RSA, ECDSA, ECDH, Ed25519, X25519 e DH com uso troca-de-chave ou cifra = vulneravel/alta; o mesmo com assinatura ou autenticação = vulneravel/media; AES-256/ChaCha20/SHA-2/SHA-3 = ok; o resto = nao-testado. Atenção: Ed25519 é tão vulnerável quanto RSA. Marque DSA, RSA < 2048 e Diffie-Hellman curto (group1, DH < 2048) com `fraco_hoje: true`. Exporte também `ORDEM_PRIORIDADE`.
>
> Depois, a regra de Mosca no mesmo arquivo. `lePrazos(texto)` lê linhas `<trecho do local> <anos>` (prazo do dado, tipo `dado`) e `assinatura <trecho> <anos>` (vida da chave, tipo `assinatura`), com `#` de comentário; linha sem anos ou `assinatura` sem trecho é erro; o trecho é comparado sem diferenciar maiúsculas (exporte `casa(item, regra)`) e ordena do trecho mais comprido para o mais curto. `aplicaMosca(item, regras, {migracao, quebra, anoAtual})` só mexe em item `vulneravel`, sem `fraco_hoje`, com uso troca-de-chave ou cifra, cujo `local` contém o trecho de uma regra do tipo `dado`. Com X = anos do trecho, Y = migracao e Z = quebra − anoAtual: se X + Y > Z, fica alta com `mosca: 'atrasado'`; senão desce para media com `mosca: 'no-prazo'`. Com uso assinatura ou autenticação, só vale regra do tipo `assinatura` (o prazo do dado nunca sobe chave), e X é o tempo que a chave precisa valer: X + Y > Z sobe para alta com `mosca: 'atrasado'`; senão não muda (assinatura nunca desce). Escreva a conta no `motivo`. Não testado e já protegido nunca mudam.

Conferência:
```bash
node -e 'import("./kit/lib/classifica.mjs").then(m=>console.log(m.classifica({algoritmo:"ed25519",uso:"assinatura"}).prioridade, m.classifica({algoritmo:"X25519MLKEM768",uso:"troca-de-chave"}).estado))'
```
→ `media pq-hibrido`

```bash
node -e 'import("./kit/lib/classifica.mjs").then(m=>{const i={local:"a.com:443",uso:"troca-de-chave",...m.classifica({algoritmo:"x25519",uso:"troca-de-chave"})};const r=m.lePrazos("a.com 1");console.log(m.aplicaMosca(i,r,{migracao:2,quebra:2030,anoAtual:2026}).prioridade, m.aplicaMosca(i,m.lePrazos("a.com 25"),{migracao:2,quebra:2030,anoAtual:2026}).mosca)})'
```
→ `media atrasado`

### Passo 3: o inventário
🤖 Claude Code · arquivo `kit/inventario.mjs` (190 linhas, no repo)

Prompt:
> Crie `kit/inventario.mjs` (Node 24, sem dependências, só leitura). Opções: `--ssh-dir`, `--certs DIR` (repetível), `--codigo DIR` (repetível), `--sem-sistema`, `--saida arq.json`. Com sistema: versão do openssl (ML-KEM só a partir de 3.5), `ssh -V` e `ssh -Q kex` (escreve no stderr: junte stdout e stderr), suporte a ML-KEM no Node, host keys em /etc/ssh via `ssh-keygen -lf`, linha KexAlgorithms do sshd_config e do sshd_config.d, chaves GPG (`--with-colons`, o campo 12 com "e" quer dizer cifra), certificados em /etc/letsencrypt/live, /etc/nginx, /etc/apache2 e /etc/caddy. Sempre: chaves .pub e authorized_keys do --ssh-dir. Certificados com `crypto.X509Certificate`. Código: busca por padrões (publicEncrypt/OAEP = cifra; createECDH/DiffieHellman = troca de chave; RS256/generateKeyPair rsa = assinatura; ES256/Ed25519 = assinatura; ml-kem/liboqs = já PQ), pulando node_modules, .git, dist, build, vendor e venv. Classifique cada item com `classifica()`, ordene por prioridade e grave `{kit:"pos-quantico", tipo:"inventario", capacidade, resumo, itens}`.

O trecho que mais pega:
```js
// o `ssh -V` escreve no stderr: sem isso o OpenSSH some do relatório
const roda = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', timeout: 15000 });
  if (r.error) return null; return ((r.stdout || '') + (r.stderr || '')) || null; };
```

Conferência: `node kit/inventario.mjs --saida /tmp/inv.json` → `inventário: N itens · alta X · média Y → /tmp/inv.json`

### Passo 4: checagem de TLS
🤖 Claude Code · arquivo `kit/checa-tls.mjs` (neste passo, uns 60; no repo, 108 com o STARTTLS do passo 13)

A ideia é oferecer **só** o grupo híbrido. Se o aperto de mão fechar, o servidor é pós-quântico. Se não fechar, tente o clássico para separar "servidor clássico" de "sem conexão".

```js
const pq = await aperto(host, porta, 'X25519MLKEM768:SecP256r1MLKEM768:SecP384r1MLKEM1024'); // 1) só híbridos
if (pq.ok) → pq-hibrido
const cl = await aperto(host, porta, 'X25519:P-256:P-384:P-521:ffdhe2048:ffdhe3072');   // 2) clássico
cl.ok ? → vulneravel : → nao-testado
```

Prompt:
> Crie `kit/checa-tls.mjs` (Node 24, sem dependências). Uso: `host[:porta] ... [--saida arq.json]`. Para cada alvo: 1) `tls.connect` com `ecdhCurve: 'X25519MLKEM768:SecP256r1MLKEM768:SecP384r1MLKEM1024'`, `servername`, timeout de 8 s e `rejectUnauthorized:false` (só medimos, não confiamos); se conectar, leia `getEphemeralKeyInfo().name`, `getProtocol()`, `getCipher().name` e a chave de `getPeerX509Certificate()`. 2) Se falhar, tente `'X25519:P-256:P-384:P-521:ffdhe2048:ffdhe3072'`; se conectar, é clássico. No TLS 1.2 o grupo pode vir vazio: cifra `DHE-` = `dh`, `ECDHE-` = `ecdh`, e sem chave efêmera = `rsa (transporte de chave)`, o pior caso. 3) Se nada conectar, é `nao-testado`. Se o Node não tiver ML-KEM (`generateKeyPairSync('ml-kem-768')` falha), responda `nao-testado` para todos. Classifique com `classifica()`, imprima uma linha por alvo no stderr e grave `{kit:"pos-quantico", tipo:"tls", itens}`.

O grupo negociado vem de `socket.getEphemeralKeyInfo().name`. Se o Node não tiver ML-KEM, responda `nao-testado` e nunca `vulneravel`, para não acusar um site sem ter medido.

Conferência: `node kit/checa-tls.mjs cloudflare.com nao-existe.invalid >/dev/null`
→
```
pq-hibrido   cloudflare.com:443               X25519MLKEM768  · cert ecdsa-prime256v1
nao-testado  nao-existe.invalid:443           ?
```

### Passo 5: checagem de SSH
🤖 Claude Code · arquivo `kit/checa-ssh.sh` (41 linhas, no repo)

O script roda `ssh -vv` com `PreferredAuthentications=none`, `BatchMode=yes` e `UserKnownHostsFile=/dev/null`. Assim ele para antes do login e não grava nada. Depois lê a linha `kex: algorithm:`.

Prompt:
> Crie `kit/checa-ssh.sh` (bash). Uso: `host[:porta] ... [--saida arq.json]`. Para cada alvo, rode `timeout 15 ssh -vv -p PORTA -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o GlobalKnownHostsFile=/dev/null -o PreferredAuthentications=none HOST true`. Extraia `kex: algorithm:` e `kex: host key algorithm:`. Sem kex = `nao-testado` (com o motivo: refused, timed out ou resolve). Kex com mlkem ou sntrup = `pq-hibrido`/info. Outro kex = `vulneravel`/alta, e se `ssh -Q kex` local não tiver mlkem768x25519, avise que o servidor pode ter. Imprima uma linha por alvo no stderr e grave JSON `{kit:"pos-quantico", tipo:"ssh", itens}`.

O trecho que mais pega: o log do ssh traz `\r`, que quebra o JSON. Limpe na entrada.
```bash
log=$(timeout 15 ssh -vv ... "$host" true 2>&1 | tr -d '\r\"')
```

Conferência: `kit/checa-ssh.sh github.com >/dev/null` → `pq-hibrido   github.com:22   sntrup761x25519-sha512@openssh.com …`

### Passo 6: o relatório
🤖 Claude Code · arquivo `kit/relatorio.mjs` (108 linhas, no repo)

Prompt:
> Crie `kit/relatorio.mjs`. Ele lê N arquivos JSON com `kit:"pos-quantico"`, junta os `itens` e gera Markdown com: placar (alta, média, já PQ/híbrido, não testado), "como ler", ferramentas da máquina (de `capacidade`), uma tabela por prioridade (tipo, onde, algoritmo, estado, por quê) e "O que fazer", com uma ação por tipo de achado (ferramenta, tls, ssh, sshd-kex, ssh-host-key, ssh-chave-usuario, ssh-authorized-keys, certificado, gpg, codigo). Use a opção `--saida`. Com `--segredo arq` (mais `--migracao`, padrão 2, e `--quebra`, padrão 2030), aplique `aplicaMosca` em cada item antes de ordenar, ponha os atrasados e os `fraco_hoje` primeiro dentro da alta e escreva uma linha de resumo com X, Y, Z e as contagens, mais um aviso com as linhas do arquivo de prazos que não casaram com nenhum alvo. Sem `--segredo`, a saída fica igual à de antes.

Conferência: `node kit/relatorio.mjs /tmp/inv.json | head -3` → `# Relatório de migração pós-quântica`

### Passo 7: a demo de código
🤖 Claude Code · arquivo `kit/demo-pqc.mjs` (103 linhas, no repo)

Esta é a peça que mostra como trocar RSA **no seu código**. A cifra híbrida em 4 linhas:
```js
const { sharedKey: ssK, ciphertext: ctK } = crypto.encapsulate(pubMlkem);        // ML-KEM-768
const ssX = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: pubX }); // X25519
const k = crypto.hkdfSync('sha256', Buffer.concat([ssX, ssK]), Buffer.concat([ctK, ephPub]), 'inema-pqc-demo-v1', 32);
// k → AES-256-GCM
```
A assinatura usa `crypto.sign(null, dados, chaveMlDsa65)`.

Prompt:
> Crie `kit/demo-pqc.mjs` (Node 24.7+, sem dependências) com os subcomandos: `gerar <dir>` (pares ML-KEM-768, X25519 e ML-DSA-65 em PEM; chave privada com permissão 600); `cifrar <dir> <arq> <saida>` (encapsulate ML-KEM + X25519 efêmero; HKDF-SHA256 sobre os dois segredos, com salt = ciphertext ML-KEM + chave pública efêmera; AES-256-GCM; grava JSON com eph, ct_kem, iv, tag e dados em base64); `decifrar <dir> <entrada> <saida>`; `assinar` e `verificar` com ML-DSA-65 (verificar sai com código 1 se a assinatura for inválida); `comparar` (tabela Markdown de RSA-3072 OAEP × ML-KEM-768 e Ed25519 × ML-DSA-65, com tamanho da chave pública, do cifrado/assinatura e tempos). Sem ML-KEM no Node, saia com código 3 e uma mensagem.

Conferência:
```bash
node kit/demo-pqc.mjs gerar /tmp/ch && echo oi > /tmp/a && node kit/demo-pqc.mjs cifrar /tmp/ch /tmp/a /tmp/a.pqc \
 && node kit/demo-pqc.mjs decifrar /tmp/ch /tmp/a.pqc /tmp/b && cmp /tmp/a /tmp/b && echo IGUAL
```
→ última linha `IGUAL`

### Passo 8: o comando único
🤖 Claude Code · arquivo `pqc` (96 linhas no repo; neste passo, uns 55)

Prompt:
> Crie o script bash `pqc` na raiz. Subcomandos: `diagnostico [--sites a,b] [--ssh h1,h2] [--codigo DIR] [--certs DIR] [--ssh-dir DIR]`, `site`, `ssh`, `demo` (gera chaves numa pasta temporária, cifra, decifra, assina, verifica e compara) e `teste`. Avise no stderr se o Node não tiver ML-KEM. Sem subcomando, mostre a ajuda.

O subcomando `diagnostico` cria `saida/AAAAMMDD-HHMM/`, roda o inventário (repassando `--codigo`, `--certs` e `--ssh-dir`), roda `checa-tls` com `--sites a,b` e `checa-ssh` com `--ssh h1,h2`, e no fim roda o relatório.

Conferência: `chmod +x pqc kit/*.sh kit/*.mjs && ./pqc diagnostico --sites cloudflare.com` → `pronto: …/saida/…/relatorio.md`

### Passo 9: configs e modelos
🧠 você · arquivos `configs/` e `modelos/` (no repo)

- `configs/ssh/sshd-pqc.conf` e `configs/ssh/cliente-pqc.conf` têm uma linha para OpenSSH 9.9 ou mais novo e outra para 9.0 a 9.8. A linha com `mlkem768x25519-sha256` **quebra** o OpenSSH antigo.
- `configs/tls/nginx-pqc.conf` usa `ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;`, que só funciona com OpenSSL 3.5 ou mais novo.
- `modelos/plano-migracao.md` traz as fases 0 a 4 e a regra de Mosca. `modelos/perguntas-fornecedor.md` traz 8 perguntas e como avaliar as respostas.

Conferência (OpenSSH 9.6):
```bash
printf 'Host *\n KexAlgorithms mlkem768x25519-sha256\n' > /tmp/c && ssh -G -F /tmp/c x
```
→ `Bad SSH2 KexAlgorithms`. Isso prova que a escolha da linha certa importa.

### Passo 10: os testes
🤖 Claude Code · arquivo `testes/rodar.sh` (neste passo, uns 110; no repo, 278 com os testes dos passos 11 a 14)

Os testes geram exemplos numa pasta temporária: chaves SSH RSA-1024, RSA-3072, Ed25519 e ECDSA, certificados RSA e EC, e código com `publicEncrypt`, `createECDH`, `RS256` e `ML-KEM`. Depois conferem a classificação, os casos `nao-testado`, a cifra de ida e volta, a recusa de arquivo adulterado, a assinatura e o relatório.

Prompt:
> Crie `testes/rodar.sh`. Use `mktemp -d` com `trap` para apagar a pasta no fim. Gere chaves SSH RSA-1024, RSA-3072, Ed25519 e ECDSA, certificados autoassinados RSA-2048 e EC P-256, e um código JS com publicEncrypt, createECDH e RS256, um .py com ML-KEM e um node_modules/ que deve ser ignorado. Rode o inventário com `--sem-sistema` e confira a prioridade de cada item. Confira também `nao-testado` em host inexistente (TLS e SSH), a cifra de ida e volta, a recusa de arquivo adulterado, a assinatura válida, a assinatura de arquivo alterado e as seções do relatório. Com `--rede`, confira que cloudflare.com e github.com dão `pq-hibrido`. Separe em seções com `echo "== nome"`: inventário (11 testes), checagens sem rede (2: TLS e SSH em host inexistente dão `nao-testado`), TLS contra servidores locais (5, um por servidor do `servidor-tls.mjs`), demo pós-quântica (4), relatório (2) e regra de Mosca (13: dado de prazo curto cai para média, dado de prazo longo sobe e fica "já atrasado", assinatura de vida longa sobe, assinatura de prazo curto nunca desce, o prazo do dado não sobe assinatura, fraco hoje não cai com X = 0). Imprima `N/T ok` e saia com código diferente de zero se algo falhar.

Antes, crie os servidores TLS locais (`testes/servidor-tls.mjs`, 20 linhas, no repo). Prompt:
> Crie `testes/servidor-tls.mjs <cert.pem> <key.pem> <porta>`. Ele sobe 5 servidores `tls.createServer` em 127.0.0.1, nas portas porta+0 a porta+4: `ecdhCurve:'X25519MLKEM768'`, `ecdhCurve:'SecP256r1MLKEM768'`, `ecdhCurve:'X25519'`, `{maxVersion:'TLSv1.2', ciphers:'AES256-GCM-SHA384'}` (RSA transporta a chave) e `{maxVersion:'TLSv1.2', ciphers:'DHE-RSA-AES256-GCM-SHA384', dhparam:'auto'}`. Imprime `pronto` quando os 5 estiverem ouvindo e sai sozinho em 60 s.

Conferência sem internet do checa-tls:
```bash
openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k.pem -subj /CN=localhost -days 2 -out /tmp/c.pem 2>/dev/null
node testes/servidor-tls.mjs /tmp/c.pem /tmp/k.pem 28440 & sleep 1
node kit/checa-tls.mjs 127.0.0.1:28440 127.0.0.1:28442 127.0.0.1:28443 >/dev/null
```
→ `pq-hibrido … X25519MLKEM768`, `vulneravel … X25519`, `vulneravel … rsa (transporte de chave)`

Conferência sem internet: `./pqc teste` → `37/37 ok` neste ponto. Com internet: `./pqc teste --rede` → `39/39 ok`. Os passos 11 a 14 acrescentam testes; no fim, `79/79` e `82/82`.

### Passo 11: o escopo
🤖 Claude Code · arquivo `kit/lib/escopo.mjs` (106 linhas, no repo)

Prompt:
> Crie `kit/lib/escopo.mjs` com `leEscopo(texto)` e `noEscopo(endpoint, regras)`. Cada linha do arquivo é `dentro <alvo>` ou `fora <alvo>`, e `#` é comentário. O alvo pode ser `dominio.com` (o domínio e os subdomínios), `*.dominio.com` (só os subdomínios), um IP, `localhost`, uma faixa IPv4 `/NN` ou `host:porta`. `fora` vence `dentro`. Sem regra que case, devolva `pendente`, e sem arquivo, tudo é `pendente`. Linha inválida gera erro com a linha no texto. Compare os nomes como texto, sem consultar DNS. Acrescente ao `testes/rodar.sh` a seção `== escopo` com 5 testes: domínio e subdomínio, `*.` só subdomínio, faixa IPv4, `fora` vencendo `dentro` e linha inválida dando erro. Desde a 1.2.2, o mesmo arquivo também aceita `site <alvo>` (domínio, `host:porta` ou `smtp://`, `imap://`, `pop3://`, `postgres://`; outro esquema é linha inválida), `ssh <servidor[:porta]>` e `codigo <pasta>` (o resto da linha; pasta relativa ao `escopo.txt`, `~` vale). `leEscopo` continua devolvendo só as regras; as linhas novas saem à parte em `leAlvos(texto, base)`. Exporte também `endpointInformado(alvo, ssh)` → `{endpoint, protocolo}` (porta padrão 443, 587, 143, 110, 5432 ou 22), que o `--sites` também usa.

Conferência:
```bash
node -e 'import("./kit/lib/escopo.mjs").then(m=>{const r=m.leEscopo("dentro 10.0.0.0/24\nfora 10.0.0.9");console.log(m.noEscopo("10.0.0.5:22",r),m.noEscopo("10.0.0.9:22",r),m.noEscopo("a.com:443",r))})'
```
→ `dentro fora pendente`

### Passo 12: a descoberta
🤖 Claude Code · arquivo `kit/descobre.mjs` (223 linhas, no repo)

Prompt:
> Crie `kit/descobre.mjs`, só leitura e sem rede, que exporta `descobre({escopo, codigo, sshDir, web, sistema})` e também roda como CLI (`--escopo`, `--codigo DIR`, `--ssh-dir`, `--web DIR`, `--sem-sistema`, `--saida`). Fontes: `~/.ssh/config` (Host, HostName, Port; pule os curingas), `known_hosts` (em texto e `[host]:porta`; conte as linhas com hash `|1|` e avise), `ss -Htln`, `docker ps` (porta publicada → protocolo pela porta de dentro do container), `server_name` do nginx com `listen … ssl`, `ServerName` do Apache com SSL, os sites do Caddyfile, e as URLs do código e do `.env`. Da URL guarde só protocolo, host e porta. Se a parte antes do host tiver mais de um `@`, ou se houver um `@` depois de `/`, `?` ou `#` que não venha logo depois de uma `/`, descarte a URL e conte num aviso, sem gravar nada dela (é a senha com `@`, `/` ou `#` dentro). Um `@` logo depois de `/` é caminho e vale: `registry.npmjs.org/@escopo/pacote`, `site.com/@nome`. Mapeie porta e esquema para `tls`, `ssh`, `smtp`, `imap`, `pop3`, `postgres` ou `nao-suportado:<nome>`, e guarde à parte as portas sem protocolo conhecido. Cada endpoint leva a lista de origens (fonte e arquivo:linha, nunca o conteúdo da linha) e o escopo. Leia o escopo no começo: as pastas `codigo` entram junto com as do `--codigo` (pasta que não existe vira aviso), e cada `site`/`ssh` entra como endpoint com origem `escopo` (`escopo.txt:linha`) e escopo `dentro`, a não ser que uma regra `fora` case. Acrescente ao `testes/rodar.sh` a seção `== descoberta local` com 10 testes, com `--ssh-dir` numa pasta de teste: `.env` com senha não vaza (`grep` da senha na saída dá vazio), URL ambígua vira aviso, `@` de caminho continua listado, `known_hosts` com hash vira aviso, nginx/Caddy acham o site, porta conhecida ganha protocolo e porta desconhecida fica à parte.

Conferência (o `--ssh-dir` vazio deixa de fora o seu `~/.ssh`, que a descoberta lê mesmo com `--sem-sistema`):
```bash
mkdir -p /tmp/sshvazio /tmp/d && printf 'DB=postgres://u:Segredo1@db.interno:5432/x\n' > /tmp/d/.env
node kit/descobre.mjs --sem-sistema --ssh-dir /tmp/sshvazio --codigo /tmp/d --saida /tmp/d.json; grep -c Segredo1 /tmp/d.json
```
→ na tela, entre outras linhas, `pendente  postgres  db.interno:5432  env`; no `grep`, `0`

### Passo 13: STARTTLS no checa-tls
🤖 Claude Code · `kit/checa-tls.mjs` (mudança)

Prompt:
> No `checa-tls.mjs`, aceite `smtp://`, `imap://`, `pop3://` e `postgres://`, e use o STARTTLS sozinho nas portas 25/587, 143, 110 e 5432 quando o alvo vier sem esquema. Antes do aperto de mão, converse o mínimo: no SMTP, a saudação 220, `EHLO`, a resposta 250 completa (ela pode chegar em vários pedaços: só limpe o buffer quando chegar a última linha, `250 `), `STARTTLS` e 220. No IMAP, `a1 STARTTLS` e `a1 OK`. No POP3, `STLS` e `+OK`. No Postgres, os 8 bytes do SSLRequest e a resposta `S`. Depois, `tls.connect({socket})`. Se o servidor não oferecer TLS (sem STARTTLS no EHLO, ou `N` no Postgres), responda `vulneravel`, algoritmo "sem TLS", `fraco_hoje`. Nenhum login.

Conferência: `node kit/checa-tls.mjs smtp://smtp.gmail.com:587 >/dev/null` → `pq-hibrido  smtp.gmail.com:587  X25519MLKEM768`

### Passo 14: a auditoria
🤖 Claude Code · arquivo `kit/auditoria.mjs` (211 linhas, no repo) e subcomandos no `pqc`

Prompt:
> Crie `kit/auditoria.mjs --pasta saida/<data>` que: (1) chama `descobre()`, soma o que vier em `--sites` e `--ssh` (com `endpointInformado`) como autorizado (mas uma regra `fora` continua vencendo) e grava `descoberta.json`; (2) mede só os endpoints `dentro`, até 8 processos ao mesmo tempo, com `PQC_SSH_SEM_CONFIG=1` (no `checa-ssh.sh`, com essa variável, acrescente `-F none` ao `ssh`, para um ProxyJump do `~/.ssh/config` não levar a conexão a outro host); (3) dá a cada endpoint os três eixos: escopo, cobertura (`medido`, `nao-mensuravel`, `indisponivel`, `descoberto`) e resultado por uso (`troca_de_chave` e `autenticacao`, a partir do certificado ou da chave de host); (4) acha a rodada anterior (a pasta mais recente de `saida/` que tem `auditoria.json`), guarda em `memoria` o último estado MEDIDO de cada endpoint e compara com ele, para que uma queda no meio não esconda a regressão; (5) separa regressão (nível de proteção caiu) de perda de cobertura (era medido e agora não é); o que está na `memoria` e sumiu da rodada continua como perda de cobertura em toda rodada, até voltar ou ganhar uma regra `fora`; (6) grava `auditoria.json`, `auditoria.md` com as 4 perguntas (O que eu tenho? O que está vulnerável? O que não consegui verificar? O que mudou desde a última auditoria?) e o aviso "nenhuma exposição detectada não quer dizer ambiente protegido", acrescenta uma linha em `saida/historico.jsonl`, escreve `ALERTA.md` e sai com código 3 se houver regressão; (7) manda aviso pelo Telegram só se `PQC_TELEGRAM_TOKEN` e `PQC_TELEGRAM_CHAT` existirem (a URL da API muda com `PQC_TELEGRAM_API`, que os testes usam). No `pqc`, crie `descobre`, `auditoria` e `versao` (lê o `VERSION`). O `pqc auditoria` aceita `--escopo` (auditoria e inventário: no `kit/inventario.mjs`, `--escopo` lê as linhas `codigo` como `--codigo`, para o comando agendado não repetir nada), `--web`, `--sites`, `--ssh` (só para a auditoria), `--codigo`, `--ssh-dir`, `--sem-sistema` (auditoria e inventário), `--certs` (só inventário) e `--segredo`, `--migracao`, `--quebra` (só relatório); opção desconhecida sai com código 2. Cada rodada grava numa pasta nova `saida/AAAAMMDD-HHMMSS`, com sufixo `-2`, `-3`… se já existir (duas rodadas no mesmo segundo não podem se misturar); a pasta de saída muda com `PQC_SAIDA`. Ele roda auditoria, inventário e relatório e repassa o código 3. Use `escopo.txt` e `segredo.txt` da raiz quando existirem.

Antes, crie `testes/servidor-starttls.mjs` (31 linhas, no repo). Prompt:
> Crie servidores falsos em 127.0.0.1: SMTP (a resposta do EHLO em dois pedaços), IMAP, POP3, Postgres com `S`, Postgres com `N`, SMTP sem STARTTLS e TLS direto, todos com `X25519MLKEM768` ou, com o argumento `classico`, só `X25519`. Em 127.0.0.2 e 127.0.0.3, um servidor que só anota cada conexão num arquivo: é a prova de que o que está fora do escopo não recebe conexão.

Testes (prompt):
> Acrescente ao `testes/rodar.sh` duas seções. `== auditoria: escopo, STARTTLS, cobertura (servidores locais)`, 13 testes: SMTP, IMAP, POP3 e Postgres `S` dão `pq-hibrido`; Postgres `N` e SMTP sem STARTTLS dão "sem TLS"; o contador de conexões de 127.0.0.2 e 127.0.0.3 fica em 0 (pendente e `fora`); `fora` vence `--sites`; endpoint sem protocolo conhecido fica `nao-mensuravel`; o `auditoria.md` tem as 4 perguntas e o aviso de cobertura. `== auditoria: regressão e perda de cobertura`, 8 testes: híbrido que vira clássico (`servidor-starttls.mjs … classico`) gera `ALERTA.md` e código 3; servidor desligado vira perda de cobertura, sem `ALERTA.md`; queda numa rodada e clássico na seguinte ainda é regressão; `historico.jsonl` ganha uma linha por rodada; o Telegram vai para um servidor HTTP falso local (`PQC_TELEGRAM_API`); duas rodadas no mesmo segundo ficam em pastas diferentes; `./pqc versao` imprime o `VERSION`; um site medido só com `--sites` e depois omitido continua cobrado como perda de cobertura nas duas rodadas seguintes. Por fim, 6 testes dos alvos do escopo, com a rodada saindo de outra pasta (`cd /`, como no timer): `site` do `escopo.txt` medido sem `--sites`; na 2ª rodada, sem perda de cobertura; pasta `codigo` relativa achada pela descoberta e pelo inventário; `site` e `ssh` com regra `fora` não recebem conexão; `site ftp://…` sai com código 2; `./pqc descobre` lista o site com origem `escopo`.

Arquivos que acompanham (🧠 você, no repo):
- `VERSION` com `1.3.2` e `CHANGELOG.md` com o que mudou em cada versão.
- `modelos/escopo.exemplo.txt`: explica as regras `dentro`/`fora` e as linhas `site`, `ssh` e `codigo`, e traz exemplos comentados (com `#`), para ninguém medir a rede local por copiar sem ler.
- `configs/agendamento/pqc-auditoria.service` (`Type=oneshot`, `WorkingDirectory=/CAMINHO/DO/KIT`, `ExecStart=/CAMINHO/DO/KIT/pqc auditoria`, com os sites, servidores e pastas no `escopo.txt`, `OnFailure=` comentado em `[Unit]`, Telegram comentado), `pqc-auditoria.timer` (`OnCalendar=Mon *-*-* 06:00`, `Persistent=true`) e `cron.txt` (a mesma rodada numa linha de cron).

Conferência: `./pqc teste` → `79/79 ok`, com as seções `escopo`, `descoberta local`, `auditoria: escopo, STARTTLS, cobertura` e `auditoria: regressão e perda de cobertura`. Com internet: `82/82 ok`.

### Passo 15: CHROME-2027, a cadeia de certificados
🤖 Claude Code · `kit/lib/classifica.mjs`, `kit/checa-tls.mjs`, `kit/auditoria.mjs` e `kit/relatorio.mjs` (mudança)

Prompt:
> No `checa-tls.mjs`, leia a cadeia inteira com `getPeerCertificate(true)`, seguindo `issuerCertificate` até repetir a impressão digital. Para cada certificado, monte `new crypto.X509Certificate(raw)` e guarde `{assunto (CN), chave (ecdsa-<curva> ou o tipo), bits, ca, vence}`, o do site primeiro. Em `classifica.mjs`, exporte `chrome2027(cadeia, hoje, {completa, publica})`. Sem autoridade na cadeia, é `nao-testado`. Pare a leitura na raiz autoassinada (`subject === issuer` e `verify`). Pare também na primeira peça (depois do site) que tem o mesmo nome e a mesma chave de uma raiz de `tls.rootCertificates` (raiz pública, inclusive a versão cruzada). Se a última peça não for raiz, procure quem a emitiu nesse repositório (`checkIssued` + `verify`). `publica` = a raiz está no repositório (true), é autoassinada fora dele (false) ou não se sabe (null); `PQC_RAIZES_EXTRA` soma raízes tratadas como públicas. Raiz P-256 própria (`publica` false) fica média, com o aviso de PKI interna. A regra vale só para HTTPS: STARTTLS e as portas 465, 993, 995 e afins saem `nao-se-aplica`. Compare a curva pelo nome exato (`prime256v1`/`secp256r1`). Alguma autoridade (do 2º certificado em diante) com `prime256v1` é `incompativel`, prioridade alta, com prazo `2027-03-15` e a lista das autoridades P-256, mesmo que o certificado do site vença antes do prazo (a renovação automática costuma sair da mesma autoridade; o texto diz isso). Autoassinado e cadeia incompleta são `nao-testado`, com motivos diferentes. Só a cadeia completa sem autoridade P-256 é `compativel`. `PQC_HOJE` fixa a data. A chave P-256 do próprio site não conta. O motivo diz quantos dias faltam, manda pedir à CA uma cadeia RSA ou P-384 e avisa que P-384 não é pós-quântico. Na auditoria, `chrome_2027` vira um eixo próprio por endpoint, ao lado de troca de chave e autenticação: coluna na tabela, bloco na seção 2, memória entre rodadas e regressão quando passa de `compativel` para `incompativel`. No relatório, cada `incompativel` vira um item `chrome-2027` com o que fazer.

Testes (prompt):
> Acrescente ao `testes/rodar.sh` a seção `== CHROME-2027`. Monte seis cadeias com o `openssl` (raiz → intermediária com `basicConstraints=CA:TRUE` → site P-256): intermediária P-256 com o site valendo 800 dias, intermediária P-256 com o site valendo 20 dias (as duas alta), tudo P-384 (compatível), só a raiz P-256 pública (alta), só a raiz P-256 própria (média, PKI interna) e CA própria com intermediária P-256 servida sem a raiz (alta, com a saída da PKI interna). Sirva também a cadeia pública sem a raiz (achada no repositório, via `PQC_RAIZES_EXTRA`). Sirva também a cadeia sem a raiz P-256 e só o certificado do site (as duas `nao-testado`). Use `PQC_HOJE=2026-12-10`. Sirva cada uma com `servidor-tls.mjs`, passando a cadeia concatenada como certificado. Confira também: o autoassinado sai `nao-testado`; o híbrido e o Chrome saem separados; com a data depois do prazo, o motivo diz que o Chrome já recusa; o relatório traz `chrome-2027` em alta; na mesma porta, a auditoria com a cadeia boa e depois com a ruim sai com código 3; uma auditoria anterior sem o campo `chrome_2027` não quebra a comparação; a cadeia que passa a vir incompleta entra em perda de cobertura e na seção 3; e compatível → não avaliado → P-256 é regressão (a memória guarda o último resultado conhecido do Chrome). Teste também raiz P-256 pública (alta) e própria (média), `secp256k1`, o dia 15/03/2027 e o SMTP `nao-se-aplica`.

Conferência: `./pqc teste` → `102/102 ok`. Com internet, `node kit/checa-tls.mjs google.com` mostra `CHROME-2027: CA P-256 na cadeia` (intermediária WE2, medido em 10/12/2026).

## 5. Agendamento e monitoramento

A auditoria foi feita para rodar sozinha, sem IA: é só código, sempre o mesmo resultado para o mesmo ambiente. Os modelos estão em `configs/agendamento/`. O kit não instala nada sozinho.

```bash
mkdir -p ~/.config/systemd/user
cp configs/agendamento/pqc-auditoria.service configs/agendamento/pqc-auditoria.timer ~/.config/systemd/user/
# troque /CAMINHO/DO/KIT no .service; os sites, servidores SSH e pastas de código
# ficam no escopo.txt da pasta do kit (linhas site, ssh e codigo), e a rodada agendada usa sozinha
# o systemd --user não herda o PATH do seu shell: com Node do nvm, ponha Environment=PATH=<pasta do node 24>:/usr/bin:/bin no .service
systemctl --user daemon-reload && systemctl --user enable --now pqc-auditoria.timer
loginctl enable-linger $USER     # para rodar mesmo sem ninguém logado
```

O timer roda toda segunda às 06:00. Código 3 = regressão: o systemd marca a unidade como falha, e o `OnFailure=` (na seção `[Unit]` do `.service`, já comentado no modelo) pode disparar o seu aviso. Sem systemd, use a linha de `configs/agendamento/cron.txt` (rode `mkdir -p saida` antes, porque a linha grava em `saida/cron.log`; o cron também tem PATH mínimo, então, com Node do nvm, ponha a linha `PATH=` do modelo). Códigos de saída: 0 = rodou sem regressão, 2 = erro de uso (opção desconhecida, linha inválida no `escopo.txt`, pasta não criada), 3 = regressão.

Conferência: `systemctl --user list-timers pqc-auditoria.timer` → a próxima segunda, 06:00. Para ver as rodadas: `tail -3 saida/historico.jsonl` e `ls saida/*/ALERTA.md`. Para ver a última: `journalctl --user -u pqc-auditoria`. Para parar: `systemctl --user disable --now pqc-auditoria.timer`.

Telegram (opcional, desligado): descomente `PQC_TELEGRAM_TOKEN` e `PQC_TELEGRAM_CHAT` no `.service`, com o seu bot. O aviso local continua valendo se o Telegram falhar.

## 6. Quando der errado

Estes erros aconteceram de verdade na construção:

| Sintoma | Causa | Correção |
|---|---|---|
| OpenSSH some do relatório | `ssh -V` escreve no stderr, e o código lia só o stdout | juntar stdout e stderr (`spawnSync`) |
| `SyntaxError: Bad control character` no JSON do SSH | o log do `ssh -vv` traz `\r` | `tr -d '\r\"'` no log |
| todo site aparece "clássico" | o `openssl` do sistema é 3.0, sem ML-KEM | medir pelo Node 24 (OpenSSL 3.5 embutido); sem ML-KEM, responder `nao-testado` |
| `Bad SSH2 KexAlgorithms` | linha do OpenSSH 9.9+ usada num 9.6 | usar a linha 9.0–9.8 da config |
| regex marca "spec" como curva elíptica | padrão `ec` sem limite de palavra | `\bec\b` e `\bdh\b` |
| site TLS 1.2 com RSA aparece `nao-testado` | `getEphemeralKeyInfo()` vem sem nome quando não há chave efêmera | deduzir pelo nome da cifra (`DHE-`, `ECDHE-`, senão RSA) |
| servidor com híbrido de curva NIST aparece clássico | só `X25519MLKEM768` era oferecido | oferecer também `SecP256r1MLKEM768` e `SecP384r1MLKEM1024` |
| Postgres do Docker em porta alta dá `ECONNRESET` | sem esquema, a porta 54422 virou TLS direto | a auditoria passa `postgres://` pelo protocolo descoberto |
| SMTP com STARTTLS aparece "sem TLS" | a resposta do EHLO chegou em dois pacotes e o buffer era limpo antes da última linha | só limpar o buffer na resposta completa (`250 `) |
| senha com `@` aparece como host no relatório | a regex parava no primeiro `@` | descartar URL ambígua e avisar |
| servidor clássico depois de uma queda não gera alerta | a comparação olhava só a rodada anterior, em que ele estava fora do ar | guardar o último estado medido (`memoria`) |
| teste falha às vezes | a porta aleatória já estava aberta na máquina | `porta_livre()` no `rodar.sh` |

## 7. Próximos passos

- **Limites conhecidos da 1.1:** o `Include` do `~/.ssh/config` não é lido; o escopo só entende faixas IPv4; endereço IPv6 literal fica como indisponível; entradas do `known_hosts` com hash não dão para ler. Cada um é um bom próximo passo.
- **Escala:** rode `./pqc auditoria` em cada servidor, copie a última pasta de rodada de cada um para `srv1/`, `srv2/`… e junte num relatório só: `node kit/relatorio.mjs srv1/inventario.json srv1/tls.json srv1/ssh.json srv2/inventario.json … --saida junto.md`. Passe só `inventario.json`, `tls.json` e `ssh.json` (os dois últimos só existem se algo foi medido); `auditoria.json` e `descoberta.json` têm outro formato e o relatório não os lê.
- **Descoberta externa (fora da 1.1):** Certificate Transparency, DNS e varredura de rede ficaram de fora de propósito: são APIs de terceiros ou sondagem ativa. Se entrarem, cada uma vai atrás de uma flag própria e do escopo.
- **CI:** rode `node kit/inventario.mjs --sem-sistema --codigo . --saida cbom.json` no pipeline e falhe o build se surgir `prioridade: "alta"`.
- **Produção:** troque o formato didático da demo por HPKE (RFC 9180) quando a sua plataforma tiver.
- **Assinaturas:** quando as autoridades públicas emitirem certificados ML-DSA, inclua a checagem do algoritmo de assinatura em `checa-tls.mjs`.

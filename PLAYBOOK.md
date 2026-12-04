# Playbook: construir o kit pós-quântico a partir de uma pasta vazia

Este manual mostra como montar, do zero, as ferramentas que encontram RSA e curvas elípticas na sua máquina, nos seus sites e no seu código, e que medem o que já está protegido. Para operar o kit pronto, use o [README](README.md). Para entender o assunto, use o [ROADMAP](ROADMAP.md).

## 1. O que você vai construir

Você vai construir um comando, `./pqc diagnostico`, que entrega um relatório de migração com as pendências em ordem de prioridade. Ele roda na hora, na sua máquina, sem instalar biblioteca.

```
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
├── pqc                         comando único: diagnostico, site, ssh, demo, teste
├── kit/
│   ├── lib/classifica.mjs      regra de prioridade (troca de chave = alta, assinatura = média) + regra de Mosca
│   ├── inventario.mjs          versões, chaves SSH, sshd_config, certificados, GPG, código
│   ├── checa-tls.mjs           o site aceita X25519MLKEM768?
│   ├── checa-ssh.sh            qual troca de chave o servidor SSH negocia
│   ├── relatorio.mjs           junta os JSON em relatorio.md
│   └── demo-pqc.mjs            cifra híbrida, assinatura ML-DSA, comparação com RSA
├── configs/ssh/                sshd-pqc.conf, cliente-pqc.conf
├── configs/tls/nginx-pqc.conf  nginx (+ Apache, HAProxy, Caddy, Node no rodapé)
├── modelos/                    plano-migracao.md, perguntas-fornecedor.md, segredo.exemplo.txt
├── testes/rodar.sh             39 testes (2 deles com --rede)
├── testes/servidor-tls.mjs     5 servidores TLS locais para testar sem internet
├── saida/                      relatórios gerados (fora do git)
├── README.md · ROADMAP.md · PLAYBOOK.md
└── .gitignore
```

## 4. Passos

Há dois caminhos. Escolha um:
- **Construir com agente (padrão deste playbook):** comece pelo passo 1 e use o prompt de cada passo. O arquivo do repo serve de gabarito.
- **Copiar:** em vez do passo 1, rode `git clone <URL-do-repo> pos-quantico && cd pos-quantico`. Pule os prompts e rode só as conferências.

Os passos 4, 5 e 8 conectam em cloudflare.com e github.com. Sem internet, use a conferência local do passo 10 (servidores TLS em 127.0.0.1).

### Passo 1: criar a pasta
🧠 você

```bash
mkdir -p ~/projetos/pos-quantico/{kit/lib,configs/ssh,configs/tls,modelos,testes} && cd ~/projetos/pos-quantico
git init && printf 'saida/\nnode_modules/\n' > .gitignore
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
🤖 Claude Code · arquivo `kit/checa-tls.mjs` (60 linhas, no repo)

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
🤖 Claude Code · arquivo `kit/checa-ssh.sh` (38 linhas, no repo)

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
🤖 Claude Code · arquivo `pqc` (53 linhas, no repo)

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
🤖 Claude Code · arquivo `testes/rodar.sh` (90 linhas, no repo)

Os testes geram exemplos numa pasta temporária: chaves SSH RSA-1024, RSA-3072, Ed25519 e ECDSA, certificados RSA e EC, e código com `publicEncrypt`, `createECDH`, `RS256` e `ML-KEM`. Depois conferem a classificação, os casos `nao-testado`, a cifra de ida e volta, a recusa de arquivo adulterado, a assinatura e o relatório.

Prompt:
> Crie `testes/rodar.sh`. Use `mktemp -d` com `trap` para apagar a pasta no fim. Gere chaves SSH RSA-1024, RSA-3072, Ed25519 e ECDSA, certificados autoassinados RSA-2048 e EC P-256, e um código JS com publicEncrypt, createECDH e RS256, um .py com ML-KEM e um node_modules/ que deve ser ignorado. Rode o inventário com `--sem-sistema` e confira a prioridade de cada item. Confira também `nao-testado` em host inexistente (TLS e SSH), a cifra de ida e volta, a recusa de arquivo adulterado, a assinatura válida, a assinatura de arquivo alterado e as seções do relatório. Com `--rede`, confira que cloudflare.com e github.com dão `pq-hibrido`. Imprima `N/T ok` e saia com código diferente de zero se algo falhar.

Antes, crie os servidores TLS locais (`testes/servidor-tls.mjs`, 20 linhas, no repo). Prompt:
> Crie `testes/servidor-tls.mjs <cert.pem> <key.pem> <porta>`. Ele sobe 5 servidores `tls.createServer` em 127.0.0.1, nas portas porta+0 a porta+4: `ecdhCurve:'X25519MLKEM768'`, `ecdhCurve:'SecP256r1MLKEM768'`, `ecdhCurve:'X25519'`, `{maxVersion:'TLSv1.2', ciphers:'AES256-GCM-SHA384'}` (RSA transporta a chave) e `{maxVersion:'TLSv1.2', ciphers:'DHE-RSA-AES256-GCM-SHA384', dhparam:'auto'}`. Imprime `pronto` quando os 5 estiverem ouvindo e sai sozinho em 60 s.

Conferência sem internet do checa-tls:
```bash
openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k.pem -subj /CN=localhost -days 2 -out /tmp/c.pem 2>/dev/null
node testes/servidor-tls.mjs /tmp/c.pem /tmp/k.pem 28440 & sleep 1
node kit/checa-tls.mjs 127.0.0.1:28440 127.0.0.1:28442 127.0.0.1:28443 >/dev/null
```
→ `pq-hibrido … X25519MLKEM768`, `vulneravel … X25519`, `vulneravel … rsa (transporte de chave)`

Conferência sem internet: `./pqc teste` → `37/37 ok`. Com internet: `./pqc teste --rede` → `39/39 ok`.

## 5. Agendamento e monitoramento

Rode o diagnóstico a cada 6 meses, ou depois de atualizar o servidor. Exemplo com timer do systemd (usuário):

```ini
# ~/.config/systemd/user/pqc.service
[Service]
Type=oneshot
WorkingDirectory=%h/projetos/pos-quantico
ExecStart=%h/projetos/pos-quantico/pqc diagnostico --sites seusite.com.br --ssh seu-servidor

# ~/.config/systemd/user/pqc.timer
[Timer]
OnCalendar=*-01,07-01 09:00
Persistent=true
[Install]
WantedBy=timers.target
```
Para ligar: `systemctl --user daemon-reload && systemctl --user enable --now pqc.timer`. Para o timer rodar mesmo sem ninguém logado: `loginctl enable-linger $USER`.

Conferência: `systemctl --user list-timers pqc.timer` → uma linha com a próxima execução em 01/01 ou 01/07, às 09:00. Para ver se rodou: `ls saida/` e `journalctl --user -u pqc`. Para parar: `systemctl --user disable --now pqc.timer`.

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

## 7. Próximos passos

- **Escala:** rode `./pqc diagnostico` em cada servidor e junte os JSON num relatório só: `node kit/relatorio.mjs srv1/*.json srv2/*.json`.
- **CI:** rode `node kit/inventario.mjs --sem-sistema --codigo . --saida cbom.json` no pipeline e falhe o build se surgir `prioridade: "alta"`.
- **Produção:** troque o formato didático da demo por HPKE (RFC 9180) quando a sua plataforma tiver.
- **Assinaturas:** quando as autoridades públicas emitirem certificados ML-DSA, inclua a checagem do algoritmo de assinatura em `checa-tls.mjs`.

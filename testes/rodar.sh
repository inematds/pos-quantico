#!/usr/bin/env bash
# Testes do kit. Gera exemplos numa pasta temporária e confere a classificação.
#   testes/rodar.sh          só local (sem rede)
#   testes/rodar.sh --rede   também checa cloudflare.com (TLS), github.com (SSH) e smtp.gmail.com:587 (STARTTLS)
set -uo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
falhas=0; total=0
confere() { total=$((total+1)); if eval "$2"; then echo "  ok   $1"; else echo "  FALHA $1"; falhas=$((falhas+1)); fi; }
# base de N portas seguidas livres, abaixo da faixa efêmera (32768+), para os servidores locais de teste
porta_livre() { local usadas b i ok; usadas=" $(ss -Htln 2>/dev/null | awk '{n=split($4,a,":"); printf "%s ", a[n]}') "
  for _ in $(seq 200); do b=$((20000 + RANDOM % 12000)); ok=1; for i in $(seq 0 $(($1-1))); do [[ "$usadas" == *" $((b+i)) "* ]] && { ok=0; break; }; done; [ $ok = 1 ] && { echo $b; return; }; done; echo $b; }
campo() { node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const i=j.itens.find(i=>i.local.includes(process.argv[2]));console.log(i?i[process.argv[3]]:"AUSENTE")' "$1" "$2" "$3"; }

echo "== exemplos"
mkdir -p "$T/ssh" "$T/certs" "$T/codigo/node_modules"
ssh-keygen -q -t rsa -b 1024 -N '' -f "$T/ssh/rsa1024" 2>/dev/null || openssl genrsa 1024 2>/dev/null | ssh-keygen -y -f /dev/stdin > "$T/ssh/rsa1024.pub"
ssh-keygen -q -t rsa -b 3072 -N '' -f "$T/ssh/rsa3072"
ssh-keygen -q -t ed25519 -N '' -f "$T/ssh/ed"
ssh-keygen -q -t ecdsa -b 256 -N '' -f "$T/ssh/ec"
openssl req -x509 -newkey rsa:2048 -nodes -keyout /dev/null -subj /CN=site-rsa -days 30 -out "$T/certs/rsa.pem" 2>/dev/null
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout /dev/null -subj /CN=site-ec -days 30 -out "$T/certs/ec.pem" 2>/dev/null
cat > "$T/codigo/cofre.js" <<'EOF'
const enc = crypto.publicEncrypt(pub, segredo);          // RSA-OAEP: cifra
const ecdh = crypto.createECDH('prime256v1');             // troca de chave
const t = jwt.sign(dados, chave, { algorithm: 'RS256' }); // assinatura
EOF
cat > "$T/codigo/novo.py" <<'EOF'
kem = oqs.KeyEncapsulation("ML-KEM-768")
EOF
echo "const x = crypto.publicEncrypt(a, b)" > "$T/codigo/node_modules/ignorar.js"

echo "== inventário"
node "$RAIZ/kit/inventario.mjs" --sem-sistema --ssh-dir "$T/ssh" --certs "$T/certs" --codigo "$T/codigo" --saida "$T/inv.json" 2>/dev/null
confere "RSA-1024 é alta"                  '[ "$(campo $T/inv.json rsa1024.pub prioridade)" = alta ]'
confere "RSA-3072 (autenticação) é média"  '[ "$(campo $T/inv.json rsa3072.pub prioridade)" = media ]'
confere "Ed25519 também é vulnerável"      '[ "$(campo $T/inv.json ed.pub estado)" = vulneravel ]'
confere "ECDSA é média"                    '[ "$(campo $T/inv.json ec.pub prioridade)" = media ]'
confere "certificado RSA lido, 2048 bits"  '[ "$(campo $T/inv.json rsa.pem bits)" = 2048 ]'
confere "certificado EC lido"              '[ "$(campo $T/inv.json ec.pem algoritmo)" = ecdsa-prime256v1 ]'
confere "publicEncrypt no código é alta"   '[ "$(node -e "const j=require(\"$T/inv.json\");console.log(j.itens.find(i=>i.detalhe&&i.detalhe.startsWith(\"cifra com RSA\")).prioridade)")" = alta ]'
confere "createECDH no código é alta"      '[ "$(node -e "const j=require(\"$T/inv.json\");console.log(j.itens.find(i=>i.detalhe&&i.detalhe.startsWith(\"troca de chave\")).prioridade)")" = alta ]'
confere "RS256 no código é média"          '[ "$(node -e "const j=require(\"$T/inv.json\");console.log(j.itens.find(i=>i.detalhe&&i.detalhe.startsWith(\"chave/assinatura RSA\")).prioridade)")" = media ]'
confere "ML-KEM no código conta como PQ"   '[ "$(campo $T/inv.json novo.py estado)" = pos-quantico ]'
confere "node_modules é ignorado"          '[ "$(campo $T/inv.json ignorar.js estado)" = AUSENTE ]'

echo "== checagens sem rede"
node "$RAIZ/kit/checa-tls.mjs" nao-existe.invalid --saida "$T/tls.json" 2>/dev/null
confere "TLS sem conexão = nao-testado"    '[ "$(campo $T/tls.json nao-existe prioridade)" = info ] && [ "$(campo $T/tls.json nao-existe estado)" = nao-testado ]'
"$RAIZ/kit/checa-ssh.sh" nao-existe.invalid --saida "$T/ssh.json" 2>/dev/null
confere "SSH sem conexão = nao-testado"    '[ "$(campo $T/ssh.json nao-existe estado)" = nao-testado ]'

echo "== TLS contra servidores locais (sem internet)"
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$T/srv.key" -subj /CN=localhost -days 2 -out "$T/srv.crt" 2>/dev/null
P=$(porta_livre 5)
node "$RAIZ/testes/servidor-tls.mjs" "$T/srv.crt" "$T/srv.key" $P > "$T/srv.log" 2>&1 & SRV=$!
for _ in $(seq 50); do grep -q pronto "$T/srv.log" 2>/dev/null && break; sleep 0.1; done
node "$RAIZ/kit/checa-tls.mjs" 127.0.0.1:$P 127.0.0.1:$((P+1)) 127.0.0.1:$((P+2)) 127.0.0.1:$((P+3)) 127.0.0.1:$((P+4)) --saida "$T/tlsl.json" 2>/dev/null
kill $SRV 2>/dev/null
confere "X25519MLKEM768 = pq-hibrido"            '[ "$(campo $T/tlsl.json :$P estado)" = pq-hibrido ]'
confere "SecP256r1MLKEM768 = pq-hibrido"         '[ "$(campo $T/tlsl.json :$((P+1)) estado)" = pq-hibrido ]'
confere "X25519 sozinho = vulnerável/alta"       '[ "$(campo $T/tlsl.json :$((P+2)) prioridade)" = alta ]'
confere "TLS 1.2 RSA = vulnerável/alta"          '[ "$(campo $T/tlsl.json :$((P+3)) prioridade)" = alta ]'
confere "TLS 1.2 DHE = vulnerável/alta"          '[ "$(campo $T/tlsl.json :$((P+4)) prioridade)" = alta ]'
confere "autoassinado: CHROME-2027 não avaliado" '[ "$(node -e "const j=require(\"$T/tlsl.json\");console.log(j.itens[0].chrome_2027.estado)")" = nao-testado ] && [[ "$(node -e "const j=require(\"$T/tlsl.json\");console.log(j.itens[0].chrome_2027.motivo)")" == *"autoassinado"* ]]'

echo "== CHROME-2027: autoridade P-256 na cadeia (servidores locais)"
# cadeia = raiz <curva> → intermediária <curva> → site P-256 com <dias> de validade
cadeia() { local d="$T/ch-$1"; mkdir -p "$d"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:$2 -nodes -keyout "$d/raiz.key" -subj "/CN=Raiz $1" -days 3650 -out "$d/raiz.crt" 2>/dev/null
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:$3 -nodes -keyout "$d/int.key" -subj "/CN=Inter $1" -out "$d/int.csr" 2>/dev/null
  printf 'basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign,cRLSign\n' > "$d/ca.ext"
  openssl x509 -req -in "$d/int.csr" -CA "$d/raiz.crt" -CAkey "$d/raiz.key" -CAcreateserial -days 3650 -extfile "$d/ca.ext" -out "$d/int.crt" 2>/dev/null
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout "$d/site.key" -subj /CN=localhost -out "$d/site.csr" 2>/dev/null
  openssl x509 -req -in "$d/site.csr" -CA "$d/int.crt" -CAkey "$d/int.key" -CAcreateserial -days $4 -out "$d/site.crt" 2>/dev/null
  cat "$d/site.crt" "$d/int.crt" "$d/raiz.crt" > "$d/cadeia.pem"; cat "$d/site.crt" "$d/int.crt" > "$d/sem-raiz.pem"; }
cadeia ruim P-384 P-256 800      # intermediária P-256, site vale depois do prazo
cadeia curta P-384 P-256 20      # intermediária P-256, site vence antes do prazo
cadeia boa P-384 P-384 800       # nenhuma autoridade P-256 (o site é P-256 e tudo bem)
cadeia raiz P-256 P-384 800      # só a raiz é P-256, raiz própria (fora do repositório público: PKI interna)
cadeia rpub P-256 P-384 800      # só a raiz é P-256, raiz "pública"
cadeia interna P-384 P-256 800   # CA própria (raiz fora do repositório) com intermediária P-256
export PQC_HOJE=2026-12-10   # data fixa: o teste não muda de resultado com o relógio
# simula o repositório público: estas raízes contam como de CA pública (a 'raiz' fica de fora, como PKI interna)
cat "$T"/ch-{ruim,curta,boa,rpub}/raiz.crt > "$T/raizes-publicas.pem"; export PQC_RAIZES_EXTRA="$T/raizes-publicas.pem"
# <nome> <diretório da cadeia> <arquivo servido>
for t in "ruim ruim cadeia.pem" "curta curta cadeia.pem" "boa boa cadeia.pem" "raiz raiz cadeia.pem" "rpub rpub cadeia.pem" "rpub-sem-raiz rpub sem-raiz.pem" "interna interna sem-raiz.pem" "incompleta raiz sem-raiz.pem" "so-site boa site.crt"; do
  read -r nome dir arq <<< "$t"; PC=$(porta_livre 5)   # (sem 'set --': ele apagaria o --rede)
  node "$RAIZ/testes/servidor-tls.mjs" "$T/ch-$dir/$arq" "$T/ch-$dir/site.key" $PC > "$T/srv-$nome.log" 2>&1 & S=$!
  for _ in $(seq 50); do grep -q pronto "$T/srv-$nome.log" 2>/dev/null && break; sleep 0.1; done
  node "$RAIZ/kit/checa-tls.mjs" 127.0.0.1:$PC --saida "$T/ch-$nome.json" 2>/dev/null; kill $S 2>/dev/null
done
chr() { node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const c=j.itens[0].chrome_2027||{};console.log(c[process.argv[2]])' "$T/ch-$1.json" "$2"; }
confere "cadeia inteira lida (site, inter, raiz)" '[ "$(node -e "console.log(require(\"$T/ch-ruim.json\").itens[0].cadeia.length)")" = 3 ]'
confere "intermediária P-256 = incompatível/alta" '[ "$(chr ruim estado)" = incompativel ] && [ "$(chr ruim prioridade)" = alta ] && [[ "$(chr ruim motivo)" == *"Inter ruim"* ]]'
confere "site vence antes do prazo continua alta" '[ "$(chr curta estado)" = incompativel ] && [ "$(chr curta prioridade)" = alta ] && [[ "$(chr curta motivo)" == *"renovação automática"* ]]'
confere "raiz P-256 que não veio: não diz compatível" '[ "$(chr incompleta estado)" = nao-testado ] && [[ "$(chr incompleta motivo)" == *"cadeia incompleta"* ]]'
confere "só o site, emitido por CA: falta a intermediária" '[ "$(chr so-site estado)" = nao-testado ] && [[ "$(chr so-site motivo)" == *"intermediária"* ]] && [[ "$(chr so-site motivo)" != *"autoassinado"* ]]'
confere "site P-256 com autoridades P-384 = ok"   '[ "$(chr boa estado)" = compativel ]'
confere "raiz pública P-256 também conta (alta)"  '[ "$(chr rpub estado)" = incompativel ] && [ "$(chr rpub prioridade)" = alta ] && [[ "$(chr rpub motivo)" == *"Raiz rpub"* ]]'
confere "raiz pública P-256 que não veio: achada no repositório" '[ "$(chr rpub-sem-raiz estado)" = incompativel ] && [ "$(chr rpub-sem-raiz prioridade)" = alta ] && [[ "$(chr rpub-sem-raiz motivo)" == *"Raiz rpub"* ]]'
confere "CA própria sem a raiz: alta, com a saída da PKI interna" '[ "$(chr interna prioridade)" = alta ] && [[ "$(chr interna motivo)" == *"PKI interna"* ]]'
confere "raiz P-256 própria (PKI interna) = média" '[ "$(chr raiz estado)" = incompativel ] && [ "$(chr raiz prioridade)" = media ] && [[ "$(chr raiz motivo)" == *"PKI interna"* ]]'
confere "secp256k1 não é confundida com P-256"   '[ "$(node -e "import(\"$RAIZ/kit/lib/classifica.mjs\").then(m=>console.log(m.chrome2027([{vence:\"2030-01-01\"},{assunto:\"X\",chave:\"ecdsa-secp256k1\"}],new Date(\"2026-12-10\"),{completa:true,publica:true}).estado))")" = compativel ]'
confere "no dia 15/03/2027 diz 'a partir de hoje'" '[[ "$(node -e "import(\"$RAIZ/kit/lib/classifica.mjs\").then(m=>console.log(m.chrome2027([{vence:\"2030-01-01\"},{assunto:\"X\",chave:\"ecdsa-prime256v1\"}],new Date(\"2027-03-15T10:00:00Z\")).motivo))")" == *"a partir de hoje"* ]]'
confere "híbrido e Chrome são eixos separados"    '[ "$(campo $T/ch-ruim.json 127.0.0.1 estado)" = pq-hibrido ] && [ "$(chr ruim estado)" = incompativel ]'
confere "prazo passado diz que o Chrome já recusa" '[[ "$(node -e "import(\"$RAIZ/kit/lib/classifica.mjs\").then(m=>console.log(m.chrome2027([{vence:\"2030-01-01\"},{assunto:\"X\",chave:\"ecdsa-prime256v1\"}],new Date(\"2027-04-01\")).motivo))")" == *"já recusa"* ]]'
node "$RAIZ/kit/relatorio.mjs" "$T/ch-ruim.json" "$T/ch-boa.json" --saida "$T/rel-chrome.md" 2>/dev/null
confere "relatório traz CHROME-2027 em alta"      'grep -A4 "Prioridade alta" "$T/rel-chrome.md" | grep -q "chrome-2027" && grep -q "\*\*chrome-2027:\*\*" "$T/rel-chrome.md"'
# auditoria: mesma porta, cadeia boa na 1ª rodada e cadeia com intermediária P-256 na 2ª → regressão
PC=$(porta_livre 5); mkdir -p "$T/cr/saida" "$T/cr/vazio"
for c in boa ruim; do
  node "$RAIZ/testes/servidor-tls.mjs" "$T/ch-$c/cadeia.pem" "$T/ch-$c/site.key" $PC > "$T/cr/$c.log" 2>&1 & S=$!
  for _ in $(seq 50); do grep -q pronto "$T/cr/$c.log" 2>/dev/null && break; sleep 0.1; done
  PQC_SAIDA="$T/cr/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/cr/vazio" --sites 127.0.0.1:$PC > "$T/cr/r-$c.log" 2>&1; echo $? > "$T/cr/c-$c"
  kill $S 2>/dev/null; wait $S 2>/dev/null
done
CR=$(ls -d "$T"/cr/saida/2* | tail -1)
confere "auditoria: coluna e seção CHROME-2027"   'grep -q "Chrome 15/03/2027" "$CR/auditoria.md" && grep -q "CHROME-2027: autoridade P-256" "$CR/auditoria.md"'
confere "cadeia que passa a ter P-256 = regressão" '[ "$(cat $T/cr/c-ruim)" = 3 ] && grep -q "chrome 2027" "$CR/ALERTA.md" && [ "$(cat $T/cr/c-boa)" = 0 ]'
# auditoria anterior de uma versão sem o campo chrome_2027: a comparação não quebra nem inventa regressão
node "$RAIZ/testes/servidor-tls.mjs" "$T/ch-ruim/cadeia.pem" "$T/ch-ruim/site.key" $PC > "$T/cr/v.log" 2>&1 & S=$!
for _ in $(seq 50); do grep -q pronto "$T/cr/v.log" 2>/dev/null && break; sleep 0.1; done
mkdir -p "$T/cv/saida"; PQC_SAIDA="$T/cv/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/cr/vazio" --sites 127.0.0.1:$PC > /dev/null 2>&1
node -e 'const f=process.argv[1],j=JSON.parse(require("fs").readFileSync(f));for(const e of j.endpoints)delete e.chrome_2027;for(const m of Object.values(j.memoria))delete m.chrome_2027;require("fs").writeFileSync(f,JSON.stringify(j))' "$(ls -d "$T"/cv/saida/2*)/auditoria.json"
PQC_SAIDA="$T/cv/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/cr/vazio" --sites 127.0.0.1:$PC > /dev/null 2>&1; CV=$?
kill $S 2>/dev/null; wait $S 2>/dev/null
confere "auditoria antiga sem chrome_2027 não quebra" '[ $CV = 0 ] && grep -q "\"chrome_2027\"" "$(ls -d "$T"/cv/saida/2* | tail -1)/auditoria.json"'
# a cadeia passa a vir incompleta: o resultado do Chrome deixa de ser conhecido → perda de cobertura, não silêncio
node "$RAIZ/testes/servidor-tls.mjs" "$T/ch-raiz/sem-raiz.pem" "$T/ch-raiz/site.key" $PC > "$T/cr/i.log" 2>&1 & S=$!
for _ in $(seq 50); do grep -q pronto "$T/cr/i.log" 2>/dev/null && break; sleep 0.1; done
PQC_SAIDA="$T/cr/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/cr/vazio" --sites 127.0.0.1:$PC > /dev/null 2>&1
kill $S 2>/dev/null; wait $S 2>/dev/null
confere "cadeia sem avaliação aparece na seção 3" 'grep -q "sem avaliação do Chrome" "$(ls -d "$T"/cr/saida/2* | tail -1)/auditoria.md"'
confere "Chrome que deixa de ser medido = perda de cobertura" 'node -e "const j=require(\"$(ls -d "$T"/cr/saida/2* | tail -1)/auditoria.json\");process.exit(j.mudancas.perda_cobertura.some(x=>/chrome 2027/.test(x.antes))?0:1)"'
# compatível → não avaliado (só o site) → P-256: a memória guarda o último resultado conhecido, então é regressão
mkdir -p "$T/cm/saida"
for c in "boa cadeia.pem" "boa site.crt" "ruim cadeia.pem"; do
  read -r dir arq <<< "$c"
  node "$RAIZ/testes/servidor-tls.mjs" "$T/ch-$dir/$arq" "$T/ch-$dir/site.key" $PC > "$T/cm/s.log" 2>&1 & S=$!
  for _ in $(seq 50); do grep -q pronto "$T/cm/s.log" 2>/dev/null && break; sleep 0.1; done
  PQC_SAIDA="$T/cm/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/cr/vazio" --sites 127.0.0.1:$PC > /dev/null 2>&1; CM=$?
  kill $S 2>/dev/null; wait $S 2>/dev/null; : > "$T/cm/s.log"
done
confere "compatível → não avaliado → P-256 = regressão" '[ $CM = 3 ] && grep -q "chrome 2027" "$(ls -d "$T"/cm/saida/2* | tail -1)/ALERTA.md"'
unset PQC_HOJE PQC_RAIZES_EXTRA

echo "== demo pós-quântica"
node "$RAIZ/kit/demo-pqc.mjs" gerar "$T/ch" >/dev/null
head -c 5000 /dev/urandom > "$T/dado.bin"
node "$RAIZ/kit/demo-pqc.mjs" cifrar "$T/ch" "$T/dado.bin" "$T/dado.pqc" >/dev/null
node "$RAIZ/kit/demo-pqc.mjs" decifrar "$T/ch" "$T/dado.pqc" "$T/volta.bin" >/dev/null
confere "cifra híbrida ida e volta"        'cmp -s "$T/dado.bin" "$T/volta.bin"'
node -e 'const f=process.argv[1],j=JSON.parse(require("fs").readFileSync(f));const d=Buffer.from(j.dados,"base64");d[0]^=1;j.dados=d.toString("base64");require("fs").writeFileSync(f,JSON.stringify(j))' "$T/dado.pqc"
confere "arquivo adulterado é recusado"    '! node "$RAIZ/kit/demo-pqc.mjs" decifrar "$T/ch" "$T/dado.pqc" "$T/x.bin" >/dev/null 2>&1'
node "$RAIZ/kit/demo-pqc.mjs" assinar "$T/ch" "$T/dado.bin" "$T/dado.sig" >/dev/null
confere "assinatura ML-DSA válida"         'node "$RAIZ/kit/demo-pqc.mjs" verificar "$T/ch" "$T/dado.bin" "$T/dado.sig" >/dev/null'
echo x >> "$T/dado.bin"
confere "assinatura de arquivo mudado falha" '! node "$RAIZ/kit/demo-pqc.mjs" verificar "$T/ch" "$T/dado.bin" "$T/dado.sig" >/dev/null'

echo "== relatório"
node "$RAIZ/kit/relatorio.mjs" "$T/inv.json" "$T/tls.json" "$T/ssh.json" --saida "$T/rel.md" 2>/dev/null
confere "relatório tem seção alta"         'grep -q "Prioridade alta" "$T/rel.md"'
confere "relatório diz o que fazer"        'grep -q "## O que fazer" "$T/rel.md"'

echo "== regra de Mosca (X + Y > Z)"
Q=$(( $(date +%Y) + 4 ))   # Z = 4 anos, fixo em relação a hoje: o teste não vence
cat > "$T/segredo.txt" <<EOS
# comentário
127.0.0.1:$((P+2)) 1
127.0.0.1:$((P+3)) 25
assinatura RSA3072.pub 50
site-que-nao-existe.com.br 5
ec.pub 30
assinatura ed.pub 1
rsa1024.pub 0
EOS
node "$RAIZ/kit/relatorio.mjs" "$T/inv.json" "$T/tlsl.json" --segredo "$T/segredo.txt" --migracao 2 --quebra $Q --saida "$T/relm.md" 2>/dev/null
linha() { grep -F "$1" "$T/relm.md" | head -1; }
secao() { awk -v a="$1" '/^## /{s=$0} index($0,a){print s; exit}' "$T/relm.md"; }
confere "dado de 1 ano (1+2 ≤ 4) cai para média"   '[[ "$(secao ":$((P+2))\`")" == *"média"* ]] && [[ "$(linha ":$((P+2))\`")" == *"cabe no ciclo normal"* ]]'
confere "dado de 25 anos (25+2 > 4) fica alta e atrasado" '[[ "$(secao ":$((P+3))\`")" == *"alta"* ]] && [[ "$(linha ":$((P+3))\`")" == *"já atrasado"* ]]'
confere "atrasado ou fraco hoje vem primeiro na alta" '[[ "$(grep -A4 "Prioridade alta" "$T/relm.md" | tail -1)" == *@(já atrasado|fraco hoje)* ]]'
confere "assinatura de vida longa (50+2 > 4) sobe, trecho sem diferenciar maiúsculas" '[[ "$(secao rsa3072.pub)" == *"alta"* ]] && [[ "$(linha rsa3072.pub)" == *"vida longa"* ]]'
confere "assinatura de prazo curto nunca desce"    '[[ "$(secao ed.pub)" == *"média"* ]] && [[ "$(linha ed.pub)" != *"Mosca"* ]]'
confere "prazo do dado não sobe assinatura"        '[[ "$(secao ec.pub)" == *"média"* ]] && [[ "$(linha ec.pub)" != *"Mosca"* ]]'
confere "DH de 1024 bits (group1) é fraco hoje"     '[ "$(node -e "import(\"$RAIZ/kit/lib/classifica.mjs\").then(m=>{const c=m.classifica({algoritmo:\"diffie-hellman-group1-sha1\",uso:\"troca-de-chave\"});console.log(c.prioridade+(c.fraco_hoje?1:0))})")" = alta1 ]'
confere "fraco hoje (RSA-1024) não cai com X = 0"  '[[ "$(secao rsa1024.pub)" == *"alta"* ]] && [[ "$(linha rsa1024.pub)" != *"Mosca"* ]]'
confere "resumo da regra no topo"                  'grep -q "2\*\* já atrasado" "$T/relm.md"'
node "$RAIZ/kit/relatorio.mjs" "$T/inv.json" "$T/tlsl.json" --saida "$T/rel0.md" 2>/dev/null
confere "sem --segredo nada muda"                  '! grep -q "Mosca" "$T/rel0.md" && [ "$(grep -c "| vulneravel |" "$T/rel0.md")" = "$(grep -c "| vulneravel |" "$T/relm.md")" ]'
confere "linha que não casa com nada é avisada"    'grep -q "não casaram.*site-que-nao-existe" "$T/relm.md"'
echo "assinatura 15" > "$T/ruim2.txt"
confere "'assinatura' sem trecho é recusada"         '! node "$RAIZ/kit/relatorio.mjs" "$T/inv.json" --segredo "$T/ruim2.txt" >/dev/null 2>&1'
echo "linha sem anos" > "$T/ruim.txt"
confere "arquivo de prazos inválido é recusado"    '! node "$RAIZ/kit/relatorio.mjs" "$T/inv.json" --segredo "$T/ruim.txt" >/dev/null 2>&1'


echo "== escopo"
esc() { node -e 'import(process.argv[1]).then(m=>{const r=m.leEscopo(process.argv[2].replace(/;/g,"\n"));console.log(m.noEscopo(process.argv[3],r))})' "$RAIZ/kit/lib/escopo.mjs" "$1" "$2"; }
confere "domínio cobre subdomínio"                '[ "$(esc "dentro inema.club" api.inema.club:443)" = dentro ] && [ "$(esc "dentro inema.club" xinema.club:443)" = pendente ]'
confere "faixa /24 e 'fora' vence 'dentro'"       '[ "$(esc "dentro 10.0.0.0/24;fora 10.0.0.9" 10.0.0.5:22)" = dentro ] && [ "$(esc "dentro 10.0.0.0/24;fora 10.0.0.9" 10.0.0.9:22)" = fora ] && [ "$(esc "dentro 10.0.0.0/24" 10.0.1.5:22)" = pendente ]'
confere "regra com porta só vale para a porta"    '[ "$(esc "dentro db.interno:5432" db.interno:5432)" = dentro ] && [ "$(esc "dentro db.interno:5432" db.interno:22)" = pendente ]'
confere "sem escopo, tudo é pendente"             '[ "$(esc "" a.com:443)" = pendente ]'
echo "talvez a.com" > "$T/esc-ruim.txt"
confere "escopo com linha inválida é recusado"    '! node "$RAIZ/kit/descobre.mjs" --sem-sistema --escopo "$T/esc-ruim.txt" --saida /dev/null 2>/dev/null'

echo "== descoberta local"
mkdir -p "$T/d/ssh" "$T/d/web" "$T/d/app/node_modules"
cat > "$T/d/ssh/config" <<'EOC'
Host producao
  HostName srv.interno
  Port 2222
Host *
  ServerAliveInterval 30
EOC
cat > "$T/d/ssh/known_hosts" <<'EOK'
git.interno.com.br ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIA
[bastion.interno]:2200 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIA
|1|abcdefghijklmnopqrstuvwxyz0=|abcdefghijklmnopqrstuvwxyz0= ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIA
EOK
cat > "$T/d/web/loja.conf" <<'EON'
server {
  listen 443 ssl;
  server_name loja.interno www.loja.interno;
}
EON
cat > "$T/d/app/.env" <<'EOE'
DATABASE_URL=postgres://admin:SuperSecreta123@db.interno:5432/app?sslmode=require
API_KEY=sk-live-XYZ987
SMTP_URL=smtp://usuario:Senha456@mail.interno:587
URL2=postgres://Usr2:Xp@ssw0rd.2024@host2.interno:5432/db
URL3=postgres://Usr3:Pa/ssLeak3@host3.interno/db
URL4=postgres://Usr4:Pa#ssLeak4@host4.interno/db
EOE
cat > "$T/d/app/cliente.js" <<'EOJ'
const r = await fetch('https://api.parceiro.com.br/v1/pagar?token=TokenSecreto789');
const doc = 'https://example.com/docs';
const lib = 'https://cdn.jsdelivr.net/npm/@escopo/pacote';
const banco = 'mysql://root:RaizSecreta@legado.interno/erp';
EOJ
echo "x = 'https://nao-ler.interno'" > "$T/d/app/node_modules/lib.js"
node "$RAIZ/kit/descobre.mjs" --sem-sistema --ssh-dir "$T/d/ssh" --web "$T/d/web" --codigo "$T/d/app" --saida "$T/d/desc.json" 2> "$T/d/desc.err"
dep() { node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const e=j.endpoints.find(e=>e.endpoint===process.argv[2]);console.log(e?e[process.argv[3]]+(process.argv[4]?"|"+e.origens.map(o=>o.fonte).join(","):""):"AUSENTE")' "$T/d/desc.json" "$@"; }
confere "ssh config: HostName e Port"             '[ "$(dep srv.interno:2222 protocolo)" = ssh ]'
confere "known_hosts em texto e com [host]:porta" '[ "$(dep git.interno.com.br:22 protocolo)" = ssh ] && [ "$(dep bastion.interno:2200 protocolo)" = ssh ]'
confere "known_hosts com hash vira aviso"         'grep -q "1 entrada(s) com hash" "$T/d/desc.err"'
confere "nginx: server_name com TLS"              '[ "$(dep loja.interno:443 protocolo)" = tls ] && [ "$(dep www.loja.interno:443 protocolo)" = tls ]'
confere ".env: postgres e smtp com a origem"      '[ "$(dep db.interno:5432 protocolo x)" = "postgres|env" ] && [ "$(dep mail.interno:587 protocolo)" = smtp ]'
confere "código: https, @ no caminho e mysql"     '[ "$(dep api.parceiro.com.br:443 protocolo x)" = "tls|codigo" ] && [ "$(dep cdn.jsdelivr.net:443 protocolo)" = tls ] && [ "$(dep legado.interno:3306 protocolo)" = nao-suportado:mysql ]'
confere "example.com e node_modules ignorados"    '[ "$(dep example.com:443 protocolo)" = AUSENTE ] && [ "$(dep nao-ler.interno:443 protocolo)" = AUSENTE ]'
confere "sem escopo, nada fica 'dentro'"          '! grep -q "\"escopo\": \"dentro\"" "$T/d/desc.json"'
confere "nenhum segredo do .env e do código vaza" '! grep -rqE "SuperSecreta123|sk-live|XYZ987|Senha456|usuario|admin|TokenSecreto789|RaizSecreta|sslmode|pagar|ssw0rd|2024|Usr[234]|Leak|Xp" "$T/d/desc.json" "$T/d/desc.err"'
confere "senha com @ / # descarta a URL e avisa"  'grep -q "3 endereço(s) no código descartados" "$T/d/desc.err" && [ "$(dep host2.interno:5432 protocolo)" = AUSENTE ]'

echo "== auditoria: escopo, STARTTLS, cobertura (servidores locais)"
Q=$(porta_livre 10); : > "$T/conexoes.log"
node "$RAIZ/testes/servidor-starttls.mjs" "$T/srv.crt" "$T/srv.key" $Q "$T/conexoes.log" > "$T/st.log" 2>&1 & ST=$!
for _ in $(seq 50); do grep -q pronto "$T/st.log" 2>/dev/null && break; sleep 0.1; done
mkdir -p "$T/a/app" "$T/a/saida"
cat > "$T/a/app/config.yml" <<EOA
smtp: smtp://127.0.0.1:$Q
imap: imap://127.0.0.1:$((Q+1))
pop: pop3://127.0.0.1:$((Q+2))
banco: postgres://app:SegredoDoBanco@127.0.0.1:$((Q+3))/app
banco_velho: postgres://127.0.0.1:$((Q+4))/app
correio_velho: smtp://127.0.0.1:$((Q+5))
api: https://127.0.0.1:$((Q+6))
cache: redis://127.0.0.1:6379
caido: https://127.0.0.1:$((Q+8))
proibido: https://127.0.0.2:$((Q+7))
sem_autorizacao: https://127.0.0.3:$((Q+7))
EOA
printf 'dentro 127.0.0.1\nfora 127.0.0.2\n' > "$T/a/escopo.txt"
PQC_SAIDA="$T/a/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/a/escopo.txt" --codigo "$T/a/app" > "$T/a/r1.log" 2>&1; C1=$?
A1=$(ls -d "$T"/a/saida/2* | tail -1)
aud() { node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const e=j.endpoints.find(e=>e.endpoint===process.argv[2]);const v=process.argv[3].split(".").reduce((o,k)=>o&&o[k],e);console.log(e?v:"AUSENTE")' "$1/auditoria.json" "$2" "$3"; }
confere "auditoria roda e gera as 4 perguntas"    '[ $C1 = 0 ] && grep -q "## 1. O que tenho" "$A1/auditoria.md" && grep -q "## 4. O que mudou" "$A1/auditoria.md" && [ -s "$A1/relatorio.md" ]'
confere "STARTTLS SMTP mede o híbrido"            '[ "$(aud $A1 127.0.0.1:$Q troca_de_chave.estado)" = pq-hibrido ]'
confere "regra do Chrome não vale para e-mail"    '[ "$(aud $A1 127.0.0.1:$Q chrome_2027.estado)" = nao-se-aplica ]'
confere "STARTTLS IMAP e POP3 medidos"            '[ "$(aud $A1 127.0.0.1:$((Q+1)) troca_de_chave.estado)" = pq-hibrido ] && [ "$(aud $A1 127.0.0.1:$((Q+2)) troca_de_chave.estado)" = pq-hibrido ]'
confere "Postgres com TLS (SSLRequest) medido"    '[ "$(aud $A1 127.0.0.1:$((Q+3)) troca_de_chave.estado)" = pq-hibrido ]'
confere "Postgres e SMTP sem TLS = sem cifra"     '[ "$(aud $A1 127.0.0.1:$((Q+4)) troca_de_chave.algoritmo)" = "sem TLS" ] && [ "$(aud $A1 127.0.0.1:$((Q+5)) troca_de_chave.algoritmo)" = "sem TLS" ]'
confere "dois eixos: troca híbrida, cert RSA"     '[ "$(aud $A1 127.0.0.1:$((Q+6)) troca_de_chave.estado)" = pq-hibrido ] && [ "$(aud $A1 127.0.0.1:$((Q+6)) autenticacao.estado)" = vulneravel ]'
confere "redis = não mensurável"                  '[ "$(aud $A1 127.0.0.1:6379 cobertura)" = nao-mensuravel ]'
confere "sem resposta = indisponível, não seguro" '[ "$(aud $A1 127.0.0.1:$((Q+8)) cobertura)" = indisponivel ] && [ "$(aud $A1 127.0.0.1:$((Q+8)) troca_de_chave)" = undefined ]'
confere "fora e pendente: listados, não medidos"  '[ "$(aud $A1 127.0.0.2:$((Q+7)) escopo)" = fora ] && [ "$(aud $A1 127.0.0.3:$((Q+7)) cobertura)" = descoberto ]'
confere "fora/pendente não recebem conexão"       '[ ! -s "$T/conexoes.log" ]'
confere "aviso de cobertura no topo"              'grep -q "Nenhuma exposição detectada não quer dizer ambiente protegido" "$A1/auditoria.md" && grep -q "Primeira auditoria" "$A1/auditoria.md"'
confere "segredo da URL não vai para a saída"     '! grep -rq "SegredoDoBanco" "$T/a/saida" "$T/a/r1.log"'
mkdir -p "$T/f/saida"
PQC_SAIDA="$T/f/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/a/escopo.txt" --sites https://127.0.0.2:$((Q+7)) > "$T/f/r.log" 2>&1
confere "'fora' do escopo vence o --sites"        '[ "$(aud $(ls -d "$T"/f/saida/2*) 127.0.0.2:$((Q+7)) escopo)" = fora ] && [ ! -s "$T/conexoes.log" ]'
kill $ST 2>/dev/null; wait $ST 2>/dev/null

echo "== auditoria: regressão e perda de cobertura"
# rodada 2: o SMTP (porta Q) cai e o Postgres (porta Q+3) volta só com troca de chave clássica
node -e '
const [cert,key,P,log]=process.argv.slice(1);const fs=require("fs"),tls=require("tls"),net=require("net");
const ctx={cert:fs.readFileSync(cert),key:fs.readFileSync(key),ecdhCurve:"X25519"};
net.createServer(s=>{s.on("error",()=>{});s.once("data",()=>s.write("S",()=>{const t=new tls.TLSSocket(s,{isServer:true,secureContext:tls.createSecureContext(ctx)});t.on("error",()=>{});t.on("secure",()=>t.end())}))}).listen(+P+3,"127.0.0.1",()=>console.log("pronto"));
setTimeout(()=>process.exit(0),60000)' "$T/srv.crt" "$T/srv.key" $Q "$T/conexoes.log" > "$T/st3.log" 2>&1 & ST=$!
for _ in $(seq 50); do grep -q pronto "$T/st3.log" 2>/dev/null && break; sleep 0.1; done
node -e 'require("http").createServer((q,r)=>{let b="";q.on("data",d=>b+=d);q.on("end",()=>{require("fs").writeFileSync(process.argv[1],q.url+"\n"+b);r.end("{\"ok\":true}")})}).listen(+process.argv[2],"127.0.0.1",()=>console.log("pronto"));setTimeout(()=>process.exit(0),60000)' "$T/telegram.txt" $((Q+9)) > "$T/tg.log" 2>&1 & TG=$!
for _ in $(seq 50); do grep -q pronto "$T/tg.log" 2>/dev/null && break; sleep 0.1; done
PQC_SAIDA="$T/a/saida" PQC_TELEGRAM_TOKEN=tok PQC_TELEGRAM_CHAT=123 PQC_TELEGRAM_API=http://127.0.0.1:$((Q+9)) "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/a/escopo.txt" --codigo "$T/a/app" > "$T/a/r2.log" 2>&1; C2=$?
kill $ST $TG 2>/dev/null; wait $ST $TG 2>/dev/null
A2=$(ls -d "$T"/a/saida/2* | tail -1)
confere "híbrido → clássico = regressão, código 3" '[ $C2 = 3 ] && [ -s "$A2/ALERTA.md" ] && grep -q "127.0.0.1:$((Q+3))" "$A2/ALERTA.md"'
confere "servidor que caiu = perda de cobertura"  'node -e "const j=require(\"$A2/auditoria.json\");const p=j.mudancas.perda_cobertura.map(x=>x.endpoint),r=j.mudancas.regressoes.map(x=>x.endpoint);process.exit(p.includes(\"127.0.0.1:$Q\")&&!r.includes(\"127.0.0.1:$Q\")?0:1)"'
confere "histórico guarda as duas rodadas"        '[ "$(wc -l < "$T/a/saida/historico.jsonl")" = 2 ] && [ -s "$A1/auditoria.json" ]'
# rodada 3: o SMTP volta, agora clássico. Na rodada 2 ele estava fora do ar: a regressão tem que aparecer mesmo assim
sleep 1
node "$RAIZ/testes/servidor-starttls.mjs" "$T/srv.crt" "$T/srv.key" $Q "$T/conexoes.log" classico > "$T/st4.log" 2>&1 & ST=$!
for _ in $(seq 50); do grep -q pronto "$T/st4.log" 2>/dev/null && break; sleep 0.1; done
PQC_SAIDA="$T/a/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/a/escopo.txt" --codigo "$T/a/app" > "$T/a/r3.log" 2>&1; C3=$?
kill $ST 2>/dev/null; wait $ST 2>/dev/null
A3=$(ls -d "$T"/a/saida/2* | tail -1)
confere "queda no meio não esconde a regressão"   '[ $C3 = 3 ] && grep -q "127.0.0.1:$Q\`" "$A3/ALERTA.md" && grep -q "última medida" "$A3/ALERTA.md"'
confere "Telegram só com as variáveis definidas"  'grep -q "REGRESSÃO" "$T/telegram.txt" && grep -q "/bottok/sendMessage" "$T/telegram.txt" && ! grep -q Telegram "$T/a/r1.log"'
mkdir -p "$T/g/saida"; for _ in 1 2; do PQC_SAIDA="$T/g/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" > /dev/null 2>&1; done
confere "duas rodadas no mesmo segundo não se misturam" '[ "$(ls -d "$T"/g/saida/2* | wc -l)" = 2 ] && grep -q "comparada com" "$(ls -d "$T"/g/saida/2* | tail -1)/auditoria.md"'
# site informado só com --sites numa rodada: nas duas seguintes, sem --sites, continua cobrado como perda de cobertura
node "$RAIZ/testes/servidor-starttls.mjs" "$T/srv.crt" "$T/srv.key" $Q "$T/conexoes.log" > "$T/st5.log" 2>&1 & ST=$!
for _ in $(seq 50); do grep -q pronto "$T/st5.log" 2>/dev/null && break; sleep 0.1; done
mkdir -p "$T/h/saida"; PQC_SAIDA="$T/h/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --sites 127.0.0.1:$((Q+6)) > /dev/null 2>&1
kill $ST 2>/dev/null; wait $ST 2>/dev/null
for _ in 1 2; do PQC_SAIDA="$T/h/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" > /dev/null 2>&1; done
H1=$(ls -d "$T"/h/saida/2* | head -1); H3=$(ls -d "$T"/h/saida/2* | tail -1)
confere "site medido some da lista e segue cobrado nas rodadas seguintes" 'grep -q "pq-hibrido" "$H1/auditoria.md" && node -e "const j=require(\"$H3/auditoria.json\");process.exit(j.mudancas.perda_cobertura.some(x=>x.endpoint===\"127.0.0.1:$((Q+6))\")?0:1)"'
# 1.2.2: o escopo.txt guarda site, ssh e codigo; a rodada (de outra pasta, como no timer) não precisa repetir nada
mkdir -p "$T/i/saida" "$T/i/app"; : > "$T/conexoes.log"
echo "const x = crypto.publicEncrypt(a, b) // https://api.app-do-escopo.com.br" > "$T/i/app/cofre.js"
printf 'site 127.0.0.1:%s\nsite 127.0.0.2:%s\nfora 127.0.0.2\nssh 127.0.0.2:%s\ncodigo app\n' $((Q+6)) $((Q+7)) $((Q+7)) > "$T/i/escopo.txt"
node "$RAIZ/testes/servidor-starttls.mjs" "$T/srv.crt" "$T/srv.key" $Q "$T/conexoes.log" > "$T/st6.log" 2>&1 & ST=$!
for _ in $(seq 50); do grep -q pronto "$T/st6.log" 2>/dev/null && break; sleep 0.1; done
for _ in 1 2; do (cd / && PQC_SAIDA="$T/i/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/i/escopo.txt" > /dev/null 2>&1); done
kill $ST 2>/dev/null; wait $ST 2>/dev/null
I1=$(ls -d "$T"/i/saida/2* | head -1); I2=$(ls -d "$T"/i/saida/2* | tail -1)
confere "site do escopo.txt medido sem --sites"   '[ "$(aud $I1 127.0.0.1:$((Q+6)) troca_de_chave.estado)" = pq-hibrido ] && grep -q "\"fonte\": \"escopo\"" "$I1/auditoria.json"'
confere "site do escopo.txt não vira perda na 2ª rodada" 'node -e "const j=require(\"$I2/auditoria.json\");process.exit(j.mudancas.perda_cobertura.length===0&&j.endpoints.find(e=>e.endpoint===\"127.0.0.1:$((Q+6))\").cobertura===\"medido\"?0:1)"'
confere "pasta codigo do escopo.txt: descoberta e inventário" '[ "$(aud $I1 api.app-do-escopo.com.br:443 escopo)" = pendente ] && grep -q "cofre.js" "$I1/inventario.json"'
confere "site e ssh do escopo.txt com 'fora' não recebem conexão" '[ "$(aud $I1 127.0.0.2:$((Q+7)) escopo)" = fora ] && [ ! -s "$T/conexoes.log" ]'
printf 'site ftp://arquivos.com.br\n' > "$T/i/ruim.txt"
PQC_SAIDA="$T/i/saida" "$RAIZ/pqc" auditoria --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/i/ruim.txt" > /dev/null 2>&1; CI=$?
confere "linha site com esquema que o kit não mede sai com 2" '[ $CI = 2 ]'
confere "./pqc descobre lista o site do escopo.txt" '"$RAIZ/pqc" descobre --sem-sistema --ssh-dir "$T/a/vazio" --escopo "$T/i/escopo.txt" 2>&1 | grep -q "dentro .*127.0.0.1:$((Q+6)) .*escopo"'
confere "./pqc versao lê o VERSION"               '[ "$("$RAIZ/pqc" versao)" = "$(cat "$RAIZ/VERSION")" ]'

if [ "${1:-}" = "--rede" ]; then
  echo "== com rede"
  node "$RAIZ/kit/checa-tls.mjs" cloudflare.com --saida "$T/tls2.json" 2>/dev/null
  confere "cloudflare.com negocia X25519MLKEM768" '[ "$(campo $T/tls2.json cloudflare estado)" = pq-hibrido ]'
  # o resultado tem de bater com a cadeia lida: autoridade P-256 ⇔ incompativel (a cadeia real pode mudar até março)
  confere "cloudflare.com: CHROME-2027 bate com a cadeia" '[ "$(node -e "const i=require(\"$T/tls2.json\").itens[0];const p=i.cadeia.slice(1).some(c=>c.chave===\"ecdsa-prime256v1\");console.log(i.cadeia_completa&&i.chrome_2027.estado===(p?\"incompativel\":\"compativel\"))")" = true ]'
  "$RAIZ/kit/checa-ssh.sh" github.com --saida "$T/ssh2.json" 2>/dev/null
  confere "github.com SSH é híbrido"       '[ "$(campo $T/ssh2.json github estado)" = pq-hibrido ]'
  node "$RAIZ/kit/checa-tls.mjs" smtp://smtp.gmail.com:587 --saida "$T/tls3.json" 2>/dev/null
  confere "STARTTLS num SMTP real (smtp.gmail.com:587) mede" '[ "$(campo $T/tls3.json gmail estado)" != nao-testado ] && [ "$(campo $T/tls3.json gmail estado)" != AUSENTE ]'
fi

echo; echo "$((total-falhas))/$total ok"
[ $falhas -eq 0 ]

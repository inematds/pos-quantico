#!/usr/bin/env bash
# Testes do kit. Gera exemplos numa pasta temporária e confere a classificação.
#   testes/rodar.sh          só local (sem rede)
#   testes/rodar.sh --rede   também checa cloudflare.com (TLS) e github.com (SSH)
set -uo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
falhas=0; total=0
confere() { total=$((total+1)); if eval "$2"; then echo "  ok   $1"; else echo "  FALHA $1"; falhas=$((falhas+1)); fi; }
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
P=$((20000 + RANDOM % 20000))
node "$RAIZ/testes/servidor-tls.mjs" "$T/srv.crt" "$T/srv.key" $P > "$T/srv.log" 2>&1 & SRV=$!
for _ in $(seq 50); do grep -q pronto "$T/srv.log" 2>/dev/null && break; sleep 0.1; done
node "$RAIZ/kit/checa-tls.mjs" 127.0.0.1:$P 127.0.0.1:$((P+1)) 127.0.0.1:$((P+2)) 127.0.0.1:$((P+3)) 127.0.0.1:$((P+4)) --saida "$T/tlsl.json" 2>/dev/null
kill $SRV 2>/dev/null
confere "X25519MLKEM768 = pq-hibrido"            '[ "$(campo $T/tlsl.json :$P estado)" = pq-hibrido ]'
confere "SecP256r1MLKEM768 = pq-hibrido"         '[ "$(campo $T/tlsl.json :$((P+1)) estado)" = pq-hibrido ]'
confere "X25519 sozinho = vulnerável/alta"       '[ "$(campo $T/tlsl.json :$((P+2)) prioridade)" = alta ]'
confere "TLS 1.2 RSA = vulnerável/alta"          '[ "$(campo $T/tlsl.json :$((P+3)) prioridade)" = alta ]'
confere "TLS 1.2 DHE = vulnerável/alta"          '[ "$(campo $T/tlsl.json :$((P+4)) prioridade)" = alta ]'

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

if [ "${1:-}" = "--rede" ]; then
  echo "== com rede"
  node "$RAIZ/kit/checa-tls.mjs" cloudflare.com --saida "$T/tls2.json" 2>/dev/null
  confere "cloudflare.com negocia X25519MLKEM768" '[ "$(campo $T/tls2.json cloudflare estado)" = pq-hibrido ]'
  "$RAIZ/kit/checa-ssh.sh" github.com --saida "$T/ssh2.json" 2>/dev/null
  confere "github.com SSH é híbrido"       '[ "$(campo $T/ssh2.json github estado)" = pq-hibrido ]'
fi

echo; echo "$((total-falhas))/$total ok"
[ $falhas -eq 0 ]

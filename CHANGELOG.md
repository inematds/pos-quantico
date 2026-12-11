# Mudanças do kit

Versão do kit instalado: `./pqc versao`. Para atualizar: `git pull` e depois `./pqc teste`.

## 1.3.2 (10/12/2026): CHROME-2027, a cadeia de certificados

**Novo**
- O `checa-tls` lê a cadeia inteira de certificados (site, intermediárias e raiz), não só o certificado do site.
- Regra **CHROME-2027**: a partir de 15/03/2027 o Chrome deixa de confiar em cadeias com autoridade (raiz ou intermediária) de chave P-256. Autoridade P-256 na cadeia = `incompativel`, prioridade alta, mesmo quando o certificado atual vence antes do prazo (a renovação automática costuma sair da mesma autoridade). A chave P-256 do próprio site não conta.
- Cadeia incompleta (falta a intermediária, ou a raiz não veio e o Node não a conhece) e certificado autoassinado saem `nao-testado`: sem a cadeia inteira, o kit não afirma que está compatível. Raiz cruzada com a mesma chave de uma raiz conhecida conta como raiz.
- A regra vale só para HTTPS: e-mail (STARTTLS, 465, 993, 995), Postgres e outras portas que o navegador não abre saem `nao-se-aplica`.
- Raiz P-256 própria, fora do repositório público (PKI interna), sai `incompativel` com prioridade média e o aviso de conferir com quem cuida da raiz.
- Cadeia que deixa de ser avaliada (passa a vir incompleta) entra em "perda de cobertura" na auditoria, e a memória guarda o último resultado conhecido do Chrome: compatível → não avaliado → P-256 continua sendo regressão. Cadeia sem avaliação aparece na seção 3 da auditoria e no relatório.
- CA própria servida sem a raiz: continua alta, e o texto inclui a saída para PKI interna (reemitir a intermediária pela CA interna).
- A curva é comparada pelo nome exato (`secp256k1` não é P-256).
- O relatório lembra a recomendação do Google: tirar a chave do site de P-256 e preferir CA CNSA 1.0.
- `PQC_HOJE=AAAA-MM-DD` fixa a data da regra e `PQC_RAIZES_EXTRA=<arquivo.pem>` soma raízes tratadas como públicas (os testes usam os dois).
- O resultado sai separado da troca de chave: a auditoria ganhou a coluna "Chrome 15/03/2027" e um bloco próprio na seção 2. O relatório ganhou o item `chrome-2027`, com o que fazer.
- Cadeia que passa de compatível para P-256 entre duas rodadas é regressão (`ALERTA.md`, código 3).

**Igual a antes**
- O estado pós-quântico (`pq-hibrido`, `vulneravel`) não muda. P-384 resolve o Chrome, mas não é pós-quântico.

**Testes:** 106 no total, 102 sem internet e 4 com `--rede`.

## 1.2.2 (05/12/2026): o escopo.txt guarda o que procurar

**Novo**
- O `escopo.txt` aceita três linhas novas, e toda rodada usa sozinha, inclusive a agendada:
  - `site inema.club`: um site que a descoberta não acha (num provedor, por exemplo). Também `site loja.com.br:8443` e, para e-mail e banco, `site smtp://…`, `imap://…`, `pop3://…` e `postgres://…`.
  - `ssh servidor.com.br`: um servidor de acesso remoto (outra porta: `ssh servidor.com.br:2222`).
  - `codigo /srv/app`: uma pasta de código para procurar endereços e uso de RSA. Caminho relativo vale a partir da pasta do `escopo.txt`.
- Uma linha `site` ou `ssh` já autoriza medir aquele endereço, como o `--sites` e o `--ssh`. Uma regra `fora` continua vencendo.
- O `./pqc descobre` lista esses alvos com a origem `escopo`, e o inventário procura também nas pastas `codigo`.
- Os modelos de agendamento ficam só com `./pqc auditoria`: os nomes moram no `escopo.txt`.

**Igual a antes**
- `--sites`, `--ssh` e `--codigo` continuam funcionando. Quem agendou com eles pode passar os nomes para o `escopo.txt` ou deixar como está.
- Linha `site` com esquema que o kit não mede (`ftp://`, por exemplo) é linha inválida: a auditoria sai com código 2.

**Testes:** 82 no total, 79 sem internet e 3 com `--rede`.

## 1.1.2 (05/12/2026)

- O pedido para copiar agora pergunta pelos sites e servidores que a descoberta não acha (um site num provedor, um servidor na nuvem) e os passa com `--sites` e `--ssh` na auditoria. Antes eles ficavam de fora sem aviso. Quem já media um site com o kit antigo diz o nome e ele volta para a medição.
- Um site ou servidor que já foi medido e sumiu da rodada (por exemplo, passado com `--sites` uma vez e esquecido depois) continua como **perda de cobertura** em toda rodada, até voltar ou ganhar uma regra `fora`. Antes ele aparecia uma vez e sumia sem aviso.
- Os modelos de agendamento (`configs/agendamento/`) trazem `--sites` e `--ssh`: o que fica fora da máquina e do código precisa ir em toda rodada, inclusive na agendada.
- Modelo do systemd: o `OnFailure=` estava em `[Service]`, onde o systemd o ignora; agora fica em `[Unit]`. O `cron.txt` avisa do PATH mínimo do cron.
- `escopo.txt` com linha inválida faz a auditoria sair com código 2 e uma mensagem curta, sem o erro longo do Node.
- `modelos/escopo.exemplo.txt` vem com os exemplos comentados (`#`), para ninguém medir a máquina ou a rede local por copiar o modelo sem ler.
- PLAYBOOK: o passo 12 segue a regra da 1.1.1 (`@` logo depois de `/` vale), cada passo pede os seus testes, o `.gitignore` inclui `segredo.txt` e `escopo.txt`, e o passo 14 traz as opções do `pqc auditoria`, a pasta única por rodada e os arquivos de versão, escopo e agendamento.

**Testes:** 76 no total, 73 sem internet e 3 com `--rede`.

## 1.1.1 (05/12/2026)

- A descoberta deixava de listar URL com `@` logo depois de `/` (pacote npm `@escopo`, perfil `/@nome`), como se fosse senha. Agora lista. URL com senha que tenha `@`, `/` ou `#` continua descartada.
- Limites anotados no README: `Include` do `~/.ssh/config` não é lido, o escopo só entende faixas IPv4 e endereço IPv6 literal ainda fica como indisponível.

## 1.1.0 (05/12/2026): o kit acha sozinho e avisa quando algo piora

**Novo**
- `./pqc descobre`: lista os endpoints sem medir nada e sem usar a rede. Procura em `~/.ssh/config`, no `known_hosts` (as entradas com hash não dão para ler e viram aviso), nas portas abertas da máquina, nas portas publicadas do Docker, no nginx, no Apache, no Caddy e nas URLs do código e do `.env`. Cada endpoint diz de onde veio.
- `./pqc auditoria`: descobre, mede só o que o escopo autoriza, roda o inventário e compara com a rodada anterior. Responde quatro perguntas em `auditoria.md`: o que tenho, o que está vulnerável, o que não consegui verificar e o que mudou.
- `escopo.txt` (modelo em `modelos/escopo.exemplo.txt`), com regras `dentro` e `fora`. Sem regra que case, o endpoint fica **pendente**: aparece no relatório e não recebe conexão. Uma regra `fora` vence até o `--sites`.
- Três eixos por endpoint: **escopo** (dentro, pendente, fora), **cobertura** (medido, não mensurável, indisponível, só descoberto) e **resultado por uso** (troca de chave e autenticação, separados).
- Histórico: cada rodada fica em `saida/<data-hora>/` e ganha uma linha em `saida/historico.jsonl`.
- Regressão: um endpoint que estava protegido e voltou ao cadeado antigo gera `ALERTA.md` e sai com código 3. Isso vale mesmo que ele tenha ficado fora do ar no meio. Servidor que caiu conta como **perda de cobertura**, com aviso separado, e nunca como seguro.
- STARTTLS: SMTP (25/587), IMAP (143), POP3 (110) e Postgres (SSLRequest). Servidor sem TLS aparece como "sem TLS", vulnerável já hoje.
- Modelos de agendamento em `configs/agendamento/` (systemd e cron), sem IA. O kit não instala nada sozinho.
- Aviso local sempre. O Telegram é opcional e vem desligado: só funciona com `PQC_TELEGRAM_TOKEN` e `PQC_TELEGRAM_CHAT`.
- `./pqc versao` e o arquivo `VERSION`.

**Proteção**
- De URL e de `.env` só sai protocolo, host e porta. Se a senha tiver `@`, `/` ou `#`, a URL fica ambígua: o kit descarta o endereço e avisa, sem gravar nada dela.
- Na auditoria, o SSH ignora o `~/.ssh/config` (`-F none`), para que um ProxyJump não leve a conexão a um host fora do escopo.

**Igual a antes**
- `./pqc diagnostico`, `site`, `ssh`, `demo` e `teste` aceitam as mesmas opções. A pasta `saida/`, o `segredo.txt` e o `escopo.txt` ficam fora do git, e o `git pull` não mexe neles.
- A primeira auditoria depois da atualização vira a base. A comparação começa na segunda.

**Testes:** 75 no total, 72 sem internet e 3 com `--rede`. Na 1.0.0 eram 39 (37 e 2).

## 1.0.0 (04/12/2026)

Diagnóstico (`./pqc diagnostico`), inventário da máquina e do código, checagem de TLS e SSH, relatório por prioridade, regra de Mosca alvo por alvo (`segredo.txt`), demo de cifra híbrida e ML-DSA, configs de SSH e TLS, guia em PT, EN e ES.

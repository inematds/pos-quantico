# FALHAS

| data | o que quebrou | menor correção | prompt \| infra |
|---|---|---|---|
| 2026-12-11 | CHROME-2027: memória da auditoria gravava 'nao-testado' por cima do último resultado conhecido (compatível → incompleta → P-256 não era regressão); cadeia incompleta não aparecia na seção 3 (revisor 7) | memória guarda só o último chrome_2027 conhecido; grupo próprio na seção 3 e item no relatório | prompt |
| 2026-12-11 | CHROME-2027 valia para e-mail e Postgres (smtp.gmail.com:587 dava alerta alto falso), e a regex p-?256 casava secp256k1 (revisor 7) | regra só para HTTPS (nao-se-aplica no resto) e nome exato da curva | prompt |
| 2026-12-10 | CHROME-2027: cadeia incompleta (raiz P-256 que não veio) saía 'compativel', e certificado vencendo antes do prazo caía para média (revisor 6) | só afirma compatível com cadeia completa até a raiz (repositório do Node, raiz cruzada pela chave); P-256 é sempre alta; PQC_HOJE nos testes | prompt |
| 2026-12-05 | OnFailure= do modelo systemd estava em [Service] (ignorado): aviso de regressão nunca dispararia (revisor PLAYBOOK 7,5) | movido para [Unit], conferido com systemd-analyze verify | prompt |
| 2026-12-05 | site medido só com --sites sumia sem aviso na 2ª rodada sem ele (revisor guia 7) | memoria cobra perda de cobertura em toda rodada + teste de 3 rodadas | prompt |
| 2026-12-05 | pedido do guia não perguntava pelos sites fora da máquina (site num provedor): ficavam sem medição e sem aviso (revisor 7,5) | pedido pergunta e passa --sites/--ssh; 'já tem o kit' avisa | prompt |
| 2026-12-05 | PLAYBOOK ficou na 1.1.0 (regra do @), prompts sem os testes, .gitignore sem segredo/escopo (revisor 6,5) | passos 1, 10–14 e seção 5 corrigidos; 1.1.2 | prompt |
| 2026-12-05 | duas auditorias no mesmo segundo caíam na mesma pasta e a segunda não tinha com quem comparar (teste intermitente) | pasta única por rodada (sufixo -2, -3…) e teste | infra |
| 2026-12-05 | URL com @ no caminho (npm @escopo) era descartada como se tivesse senha | '@' logo depois de '/' é caminho; teste com cdn.jsdelivr.net | prompt |
| 2026-12-05 | teste novo falhava às vezes: porta aleatória caía em porta já aberta na máquina | `porta_livre()` no rodar.sh escolhe portas livres abaixo da faixa efêmera | infra |
| 2026-12-05 | revisão pegou 4 furos antes de publicar: queda no meio escondia regressão; senha com @ / # na URL vazava como host; EHLO em dois pacotes dava falso "sem TLS"; --sites passava por cima de 'fora' | memória do último estado medido; descartar URL ambígua; só limpar o buffer na resposta inteira; 'fora' vence; 1 teste para cada | prompt |
| 2026-12-04 | regra de Mosca: mesmo X para dado e chave (certificado de 90 dias subiu como vida longa); tradução deixou "assinatura"/"asignatura" na tabela EN/ES | linha `assinatura` separada no segredo.txt; no pedido de tradução, nunca mandar manter palavra em PT entre aspas | prompt |
| 2026-12-03 | checa-tls dava `nao-testado` para TLS 1.2 com RSA/DHE e chamava de clássico o híbrido de curva NIST | deduzir a troca de chave pelo nome da cifra; oferecer SecP256r1MLKEM768/SecP384r1MLKEM1024; 5 servidores TLS locais nos testes | prompt |
| 2026-12-03 | JSON do checa-ssh inválido (`Bad control character`) | `tr -d '\r"'` no log do `ssh -vv` | infra |
| 2026-12-03 | OpenSSH sumia do inventário | `ssh -V` escreve no stderr: juntar stdout+stderr (`spawnSync`) | prompt |

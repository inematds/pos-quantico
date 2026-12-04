# FALHAS

| data | o que quebrou | menor correção | prompt \| infra |
|---|---|---|---|
| 2026-12-04 | regra de Mosca: mesmo X para dado e chave (certificado de 90 dias subiu como vida longa); tradução deixou "assinatura"/"asignatura" na tabela EN/ES | linha `assinatura` separada no segredo.txt; no pedido de tradução, nunca mandar manter palavra em PT entre aspas | prompt |
| 2026-12-03 | checa-tls dava `nao-testado` para TLS 1.2 com RSA/DHE e chamava de clássico o híbrido de curva NIST | deduzir a troca de chave pelo nome da cifra; oferecer SecP256r1MLKEM768/SecP384r1MLKEM1024; 5 servidores TLS locais nos testes | prompt |
| 2026-12-03 | JSON do checa-ssh inválido (`Bad control character`) | `tr -d '\r"'` no log do `ssh -vv` | infra |
| 2026-12-03 | OpenSSH sumia do inventário | `ssh -V` escreve no stderr: juntar stdout+stderr (`spawnSync`) | prompt |

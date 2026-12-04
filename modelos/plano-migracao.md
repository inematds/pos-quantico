# Plano de migração RSA → pós-quântico

> Modelo para preencher. Uma cópia por empresa/projeto. O relatório do `./pqc diagnostico` alimenta a fase 1.

**Organização:** ____________ · **Responsável:** ____________ · **Início:** ___/___/______ · **Revisão:** a cada 6 meses

---

## Fase 0: Decidir o que precisa ficar secreto, e por quanto tempo

A pergunta que define a urgência é **por quanto tempo o dado precisa ficar secreto**, mais do que quando o computador quântico chega.

Regra de Mosca: se **X + Y > Z**, você já está atrasado.
- **X** = anos que o dado precisa ficar secreto
- **Y** = anos que a migração vai levar
- **Z** = anos até alguém conseguir quebrar RSA/ECC (ninguém sabe; planeje com 2030–2035, o prazo do NIST)

Exemplos com Y = 2 anos e quebra em 2030 (em 2026, Z = 4), a mesma conta que o relatório faz:

| Dado | Exemplo | Secreto por (X) | X + Y > Z? | No relatório |
|---|---|---|---|---|
| Prontuário, processo judicial, segredo industrial | clínica, advocacia, P&D | 20+ anos | 22 > 4 | 🔴 já atrasado |
| Dados pessoais (LGPD), contratos, folha | quase todo mundo | 5–10 anos | 7 a 12 > 4 | 🔴 já atrasado |
| Sessão de login, cache, logs de 30 dias | sites | dias | 2 ≤ 4 | 🟡 ciclo normal |

Preencha para o seu caso:

| Dado | Onde fica | Por onde trafega | X (anos) | Prioridade |
|---|---|---|---|---|
| | | | | |

Leve o X para o diagnóstico: copie `modelos/segredo.exemplo.txt` para `segredo.txt` (na raiz do kit, fora do git) com uma linha por site, servidor ou pasta, no formato `<trecho do local> <anos>`. O `./pqc diagnostico` aplica a regra alvo por alvo: troca de chave com X + Y > Z vai para o topo como "já atrasado", e a de dado de vida curta (X + Y ≤ Z) desce para média. Para chave de assinatura (CA interna, firmware), o X é o tempo que ela precisa continuar valendo, numa linha própria, `assinatura <trecho> <anos>` (o prazo do dado nunca vale para chave): se passar, sobe para alta; assinatura nunca desce. O Y padrão é 2 anos e a quebra padrão é 2030; mude com `--migracao` e `--quebra`.

## Fase 1: Inventário (o que usa RSA/ECC hoje)

```bash
./pqc diagnostico --sites seusite.com.br,api.seusite.com.br --ssh servidor1,servidor2 --codigo ~/codigo/app
```

- [ ] Rodar em cada servidor (o inventário é local: rode em cada máquina)
- [ ] Rodar contra todos os domínios e todos os hosts SSH
- [ ] Rodar contra cada repositório de código
- [ ] Listar serviços de terceiros (banco, gateway de pagamento, e-mail, nuvem, VPN, ERP) → **mandar `perguntas-fornecedor.md`**
- [ ] Juntar tudo numa planilha: item · dono · prioridade · prazo

## Fase 2: Troca de chave primeiro (protege contra "colher agora, decifrar depois")

É aqui que o dado de hoje fica protegido. Quase tudo vem da **atualização de software**, sem reescrever nada.

| Item | Ação | Pronto quando |
|---|---|---|
| Sites/APIs (TLS) | OpenSSL ≥ 3.5 no servidor, `configs/tls/nginx-pqc.conf` | `./pqc site dominio` → `pq-hibrido` |
| SSH | OpenSSH ≥ 9.9 (melhor 10.x), `configs/ssh/sshd-pqc.conf` | `./pqc ssh host` → `pq-hibrido` |
| VPN | WireGuard: usar chave pré-compartilhada (PSK) por par, ou Rosenpass. IPsec/OpenVPN: ver suporte ML-KEM do fornecedor | fornecedor confirma por escrito |
| Código que cifra com RSA | trocar por KEM híbrido (ver `kit/demo-pqc.mjs`) ou HPKE | `./pqc diagnostico --codigo` sem "cifra com RSA" |
| Backups cifrados com chave RSA/GPG | recifrar com chave simétrica AES-256 guardada fora, ou KEM híbrido | nenhum backup de longo prazo depende de RSA |
| Atrás de CDN (Cloudflare etc.) | conferir também a conexão CDN → origem | origem também `pq-hibrido` |

## Fase 3: Assinaturas e certificados (ciclo normal, até 2030)

Assinatura não sofre o "colher agora": só cai se o atacante tiver a máquina no momento. Não precisa correr, mas precisa estar **pronto para trocar rápido**.

- [ ] Certificados com renovação automática (ACME/Let's Encrypt) e validade curta: quando ML-DSA chegar na Web pública, a troca é só mais uma renovação
- [ ] Chaves SSH de usuário: RSA < 3072 e DSA fora agora; Ed25519 como ponte
- [ ] JWT/tokens: isolar o algoritmo numa configuração (não espalhar `RS256` pelo código), para trocar por ML-DSA quando as bibliotecas tiverem
- [ ] Assinatura de software/documentos de vida longa: avaliar ML-DSA-65 ou SLH-DSA já

## Fase 4: Agilidade criptográfica (para a próxima troca não doer)

- [ ] Algoritmo é configuração, não código
- [ ] Campos de banco e protocolos aceitam chaves/assinaturas maiores (ML-KEM-768: 1.184 B de chave pública; ML-DSA-65: 3.309 B de assinatura)
- [ ] Inventário rodando a cada 6 meses (`./pqc diagnostico`)
- [ ] Alguém dono do assunto

## Prazos de referência

| Quem | O quê | Quando |
|---|---|---|
| NIST IR 8547 (final, out/2026) | RSA, ECDSA, ECDH, DH **depreciados** | após 2030 |
| NIST IR 8547 | os mesmos **proibidos** (uso federal EUA) | após 2035 |
| Governo dos EUA (sistemas críticos) | troca de chave PQ / assinatura PQ | 31/12/2030 · 31/12/2031 |
| Mercado | Chrome, Firefox, Cloudflare, Google, Signal, iMessage, OpenSSH 10 | **já é PQ híbrido** |

## Cuidados

- **Golpe:** "atualize sua segurança pós-quântica, clique aqui" vai virar isca. Nenhum banco pede isso por mensagem.
- **Não existe "produto à prova de quântico" para comprar.** A migração vem de atualização e configuração.
- **Não trocar RSA por Ed25519 e chamar de migração:** curva elíptica cai do mesmo jeito.

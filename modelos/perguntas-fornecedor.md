# Perguntas para fornecedores sobre criptografia pós-quântica

> Mandar para banco, gateway de pagamento, provedor de nuvem/hospedagem, e-mail, VPN, ERP, CRM e qualquer serviço que guarde ou transporte dado sensível. Pedir resposta por escrito.

Olá, estamos fazendo o plano de migração para criptografia pós-quântica (padrões NIST FIPS 203/204/205), seguindo o cronograma do NIST IR 8547. Poderiam responder:

1. **Conexões:** as conexões TLS com o serviço de vocês já usam troca de chave híbrida pós-quântica (X25519MLKEM768)? Se não, qual a previsão?
2. **Interno:** e as conexões internas entre os seus sistemas (datacenter, banco de dados, filas, backup)?
3. **Dados guardados:** como as chaves de cifra dos nossos dados guardados são protegidas? Há RSA ou ECC envolvido no envelope de chaves (KMS/HSM)?
4. **Assinaturas:** quando pretendem suportar assinatura ML-DSA (certificados, tokens, assinatura de documentos)?
5. **VPN/acesso remoto:** a VPN que vocês fornecem/usam tem modo pós-quântico?
6. **Plano:** vocês têm um plano de migração documentado, com prazos? Podem compartilhar o resumo?
7. **Inventário:** já fizeram inventário criptográfico (onde usam RSA/ECC)?
8. **Agilidade:** se um algoritmo precisar ser trocado às pressas, quanto tempo levam?

Obrigado.

---

**Como avaliar a resposta**

| Resposta | Leitura |
|---|---|
| "Já usamos X25519MLKEM768" + data/versão | 🟢 ok, confira com `./pqc site dominio-deles` |
| "Está no roadmap para 20XX" com data até 2028 | 🟡 acompanhar |
| "Usamos AES-256, então estamos protegidos" | 🔴 não respondeu: AES é o simétrico; o risco está na troca de chave |
| "Somos à prova de quântico" sem detalhe | 🔴 pedir detalhe |
| Sem resposta em 30 dias | 🔴 risco de fornecedor |

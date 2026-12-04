# Kit poscuántico: cómo salir de RSA

[![Kit poscuántico: salga de RSA](guia/assets/banner-es.jpg)](https://inematds.github.io/pos-quantico/guia/es/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## Qué es

RSA y las curvas elípticas son los candados que protegen casi todo internet, y un computador cuántico grande abrirá ambos. Quien graba el tráfico hoy podrá leerlo todo después. Este kit gratuito busca dónde usa usted esos candados (sitios, acceso remoto a los servidores, archivos y código), mide qué está ya protegido por el candado nuevo, el poscuántico, y ordena qué cambiar primero. Solo lee. Para usarlo basta Claude Code o Codex: usted pega un pedido y la IA hace el resto.

## 📖 Guía de uso

Guía completa (qué es, para quién, cómo empezar): **https://inematds.github.io/pos-quantico/guia/es/**

## Para empezar, pegue este pedido en su IA

Abra Claude Code o Codex en cualquier carpeta y pegue:

```text
Clona el repositorio https://github.com/inematds/pos-quantico y lee el README y el ROADMAP. Ejecuta la prueba del kit (./pqc teste) y dime si la medición funciona en esta máquina. Luego pregúntame cuáles son mis sitios, mis servidores SSH y las carpetas de mi código, por cuántos años el dato que pasa por cada uno necesita seguir siendo secreto y por cuántos años cada clave de firma necesita seguir valiendo (guárdalo en segredo.txt, con líneas "assinatura" separadas para las claves, a partir de modelos/segredo.exemplo.txt, para que el informe aplique la regla de Mosca). Ejecuta el diagnóstico (solo lee) y explícame el informe en lenguaje sencillo: qué es urgente (cambio de clave y de cifrado), qué puede esperar (firmas, salvo las claves de vida larga), qué ya está protegido y qué no se pudo medir. No cambies ninguna configuración ni código antes de mi sí. Con mi sí: arma mi plan a partir de modelos/plano-migracao.md, prepara un cambio a la vez con copia de seguridad y pruébalo antes de aplicarlo, y ejecuta el diagnóstico de nuevo al final para probar que cada ítem pasó a ser poscuántico.
```

Construir desde cero: [PLAYBOOK.md](PLAYBOOK.md) (en portugués) · Entender el tema: [ROADMAP.md](ROADMAP.md) (en portugués)

> **¿Por qué ahora?** El 02/12/2026 el gobierno de EE. UU. y ocho grandes empresas de tecnología pidieron acelerar la migración. El motivo principal es el riesgo "cosechar ahora, descifrar después": el tráfico grabado hoy podrá abrirse cuando exista una máquina para ello. No está confirmado que alguna IA ya haya roto RSA. Contexto completo y fuentes en [ROADMAP.md](ROADMAP.md) (en portugués).

## Lo que pide el gobierno, cómo será en la práctica y lo que el kit no hace

**¿El banco va a avisar?** Probablemente no, y no hace falta: el cambio llega en una actualización de su app, del navegador o de su servidor. Un mensaje que te pide "activar protección cuántica" es una estafa.

**No existe un kit oficial para descargar.** El gobierno de EE. UU. publicó órdenes para sí mismo y listas de lo que debe comprar:

- **Orden ejecutiva 14412 (22/06/2026):** los sistemas de alto valor de los órganos federales cambian el intercambio de claves hasta 31/12/2030 y las firmas hasta 31/12/2031. Para los proveedores del gobierno, la orden manda crear una regla de contratación (FAR) que exija los estándares poscuánticos hasta 31/12/2030, todavía en propuesta. Nada de esto vale para empresas brasileñas.
- **OMB M-26-15 (24/06/2026), el memorando que pone la orden en práctica:** cada órgano hace el inventario automático de dónde usa criptografía (la "lista de materiales criptográficos", CBOM). El kit hace esto a pequeña escala.
- **Lista de la CISA (23/01/2026, por la orden anterior, EO 14306 de 2025):** tipos de producto que ya tienen opción poscuántica (nube, software web, red, protección de computadores). En esos tipos, el gobierno solo compra lo que sea poscuántico.
- **Declaración de 02/12/2026** (NSA, CISA, Casa Blanca y las 8 empresas): pide acelerar. No trae una regla nueva.
- **Lo que aún viene:** la guía oficial del contenido mínimo del CBOM (NIST y CISA, prevista para alrededor de marzo de 2027) y una lista de la CISA con productos específicos.
- **Brasil:** en 03/2026 el Banco Central dijo que estudia el tema; no encontramos ninguna norma hasta 04/12/2026.

**En la práctica:**

| Quién | Qué pasa | Qué haces tú |
|---|---|---|
| Banco, grandes sitios, navegador, celular, nube | cambian de su lado, por actualización y, en general, sin aviso al cliente (Google y Cloudflare ya usan el híbrido) | mantener todo actualizado; ignorar el mensaje que pide "activar protección cuántica" (es una estafa) |
| Tu empresa | servidor propio, VPN, acceso remoto, sistemas internos y proveedores **no** cambian solos | inventario (el kit), plan, y exigir a los proveedores |

**Lo que el kit no hace:**

- no cambia nada solo: solo lee, y cada cambio pasa por tu sí;
- no descubre solo todo lo que existe en la red: mide lo que tú señalas;
- no ve por dentro de aparatos y programas cerrados (VPN de fábrica, firewall, HSM, firmware, sistema de terceros): para esos, usa el correo de `modelos/perguntas-fornecedor.md` (en portugués);
- mide TLS directo en cualquier puerto (sitios, correo 993/465, VPN SSL en la 443) y SSH; no mide STARTTLS (587/25/143) ni VPN IPsec, WireGuard u OpenVPN;
- en SSH, usa el cliente de tu máquina: con OpenSSH < 9.9 (Ubuntu 24.04 trae el 9.6), un servidor que solo ofrezca `mlkem768x25519` aparece como vulnerable; mide desde un cliente 9.9+;
- no cambia certificados (el certificado poscuántico para la Web pública está previsto para 2027);
- no es una certificación de conformidad con la orden estadounidense ni con el FIPS;
- no protege lo que ya fue grabado: protege de ahora en adelante.

Fuentes: [CISA, lista de categorías](https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president) · [plazos de la orden (Cybersecurity Dive)](https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/) · [OMB M-26-15 (PDF oficial)](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf) · [la orden (Center for Cybersecurity Policy)](https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography) · [Cloudflare sobre la orden](https://blog.cloudflare.com/post-quantum-eo-2026) · [el Banco Central estudia el tema (Finsiders)](https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/)

---

## Instalación técnica

Sin bibliotecas que instalar: usa Node 24.7+ (que trae OpenSSL 3.5, con ML-KEM y ML-DSA) y las herramientas del sistema (`ssh`, `ssh-keygen`, `openssl`). Todo es **solo lectura**: nada cambia la configuración de la máquina.

```bash
git clone https://github.com/inematds/pos-quantico && cd pos-quantico
./pqc teste          # → 37/37 ok (con --rede: 39/39)
./pqc diagnostico --sites seusite.com.br --ssh seu-servidor --codigo ~/seu-app
```

## Qué incluye

| Pieza | Qué hace |
|---|---|
| `./pqc diagnostico` | inventario de la máquina + sitios + servidores SSH + código → `saida/<data>/relatorio.md` |
| `kit/inventario.mjs` | versiones (OpenSSL, OpenSSH, Node), claves de host y de usuario SSH, `authorized_keys`, `sshd_config`, certificados, claves GPG y uso de RSA/ECDH/ECDSA en el código |
| `kit/checa-tls.mjs` | ¿el sitio acepta `X25519MLKEM768`? Responde `pq-hibrido`, `vulneravel` o `nao-testado` |
| `kit/checa-ssh.sh` | qué intercambio de claves negocia el servidor SSH (se detiene antes del login) |
| `kit/relatorio.mjs` | junta todo en Markdown, por prioridad, con lo que hay que hacer. Con `--segredo` aplica la regla de Mosca objetivo por objetivo |
| `kit/demo-pqc.mjs` | cómo cambiar RSA en **su código**: cifrado híbrido X25519 + ML-KEM-768 → AES-256-GCM, firma ML-DSA-65 y comparación con RSA |
| `configs/` | SSH (servidor y cliente) y TLS (nginx, Apache, HAProxy, Caddy, Node) listos para copiar (en portugués) |
| `modelos/plano-migracao.md` | plan en 5 fases (0 a 4) con la regla de Mosca y los plazos del NIST (en portugués) |
| `modelos/segredo.exemplo.txt` | modelo de `segredo.txt`: por cuántos años el dato de cada sitio, servidor o carpeta necesita permanecer secreto (la X de la regla de Mosca; comentarios en portugués) |
| `modelos/perguntas-fornecedor.md` | correo listo para banco, nube, VPN y ERP, con tabla para evaluar la respuesta (en portugués) |
| `testes/rodar.sh` | 39 pruebas: 37 sin internet (incluyendo 5 servidores TLS locales: híbrido, híbrido NIST, X25519, TLS 1.2 RSA y DHE; más 12 de la regla de Mosca) + 2 con `--rede` |

## Cómo leer el resultado

| Estado | Significa | Prioridad |
|---|---|---|
| `pq-hibrido` / `pos-quantico` | ya protegido | informativo |
| `vulneravel` en **intercambio de claves o cifrado** | el dato de hoy podría abrirse en el futuro | 🔴 **alta** |
| `vulneravel` en **firma/autenticación** (RSA, ECDSA, Ed25519) | cambio en el ciclo normal, hasta 2030 | 🟡 media |
| RSA < 2048, DSA o DH de 1024 bits | débil **hoy**, incluso sin cuántica | 🔴 alta |
| con `segredo.txt`: cambio de clave con **X + Y > Z** | ya va tarde según la regla de Mosca; sube al tope | 🔴 alta, primero |
| con `segredo.txt`: cambio de clave con **X + Y ≤ Z** | el dato es de vida corta; cabe en el ciclo normal | 🟡 media |
| línea `assinatura <trecho> <anos>` en `segredo.txt`, con **X + Y > Z** (CA interna, firmware) | la clave seguirá siendo válida cuando caiga el candado antiguo; una firma nunca baja | 🔴 alta, primero |
| `nao-testado` | no se pudo medir; nunca cuenta como bueno ni como malo | informativo |

## El proceso, de principio a fin

🧠 sesión (usted + Claude/Codex) · ⚙️ script · 🤖 `claude -p`

| # | Paso | Comando | Quién |
|---|---|---|---|
| 1 | Entender el problema y el orden de la migración | leer [ROADMAP.md](ROADMAP.md) (en portugués) | 🧠 |
| 2 | Comprobar si el entorno mide PQ (Node 24.7+) y si el kit funciona | `./pqc teste` → `37/37 ok` (con `--rede`: `39/39`) | ⚙️ |
| 3 | Ver en la práctica qué cambia en el código y en el tamaño de las claves | `./pqc demo` | ⚙️ |
| 4 | Fase 0: decidir qué dato necesita permanecer secreto, y por cuánto tiempo | completar la fase 0 de `modelos/plano-migracao.md` y copiar `modelos/segredo.exemplo.txt` a `segredo.txt`, con la X de cada objetivo | 🧠 |
| 5 | Diagnóstico de cada máquina, sitio, servidor SSH y repositorio | `./pqc diagnostico --sites a.com,b.com --ssh host1,host2 --codigo ~/app` (usa `segredo.txt` automáticamente; `--migracao` y `--quebra` cambian la Y y el año de la ruptura) | ⚙️ |
| 6 | Enviar el cuestionario a los proveedores | `modelos/perguntas-fornecedor.md` | 🧠 |
| 7 | Priorizar: el informe ya viene ordenado por la regla de Mosca; copiar los ítems 🔴 (los atrasados primero) a la fase 2 del plan | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 8 | Actualizar OpenSSL (≥ 3.5) y OpenSSH (≥ 9.9) en los servidores. En Ubuntu 24.04 `apt` no llega hasta allí (se queda en 3.0 y 9.6); las rutas están en "Cómo actualizar cuando el sistema es antiguo" más abajo | `do-release-upgrade` (→ 26.04) o proxy al frente | 🧠 |
| 9 | Aplicar TLS y SSH híbridos (con una sesión abierta de reserva) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, luego `sudo sshd -t` / `nginx -t` | 🧠 |
| 10 | Cambiar el cifrado RSA en el código por KEM híbrido | modelo en `kit/demo-pqc.mjs` | 🧠 |
| 11 | Medir de nuevo: todo lo que era 🔴 debe pasar a `pq-hibrido` | `./pqc diagnostico …` (mismos objetivos) | ⚙️ |
| 12 | Fases 3 y 4: firmas, certificados automáticos y reevaluación semestral | `modelos/plano-migracao.md` + `./pqc diagnostico` cada 6 meses | 🧠 + ⚙️ |

## Ejemplo real (de esta máquina, 03/12/2026)

```
$ ./pqc site cloudflare.com inema.club google.com example.com
pq-hibrido   cloudflare.com:443               X25519MLKEM768  · cert ecdsa-prime256v1
pq-hibrido   inema.club:443                   X25519MLKEM768  · cert rsa 2048
pq-hibrido   google.com:443                   X25519MLKEM768  · cert ecdsa-prime256v1
pq-hibrido   example.com:443                  X25519MLKEM768  · cert ecdsa-prime256v1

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

Lectura: lo poscuántico es **más rápido** que RSA, pero las claves y las firmas son **más grandes**. El trabajo de la migración está en paquetes, certificados y campos de base de datos, casi nada en CPU.

## Límites conocidos

- El inventario es **local**: ejecútelo en cada servidor.
- `checa-ssh.sh` usa **su** cliente. Con OpenSSH < 9.9, un servidor que solo tenga `mlkem768x25519` aparece como clásico (el informe lo advierte).
- La búsqueda en el código es por patrón de texto: encuentra los usos comunes en JS/TS, Python, Go, Java, C/C++, PHP, Ruby, Rust y C#, pero no sustituye una revisión.
- El archivo `.pqc` de la demo es didáctico (JSON). En producción, use HPKE (RFC 9180) **con KEM híbrido o ML-KEM** (las suites clásicas de HPKE no protegen contra lo cuántico), o la API de su plataforma.
- El certificado poscuántico aún no está en producción en la Web pública (Chrome prefiere Merkle Tree Certificates; Let's Encrypt prevé producción en 2027). El kit no intenta cambiar certificados.

## Cómo actualizar cuando el sistema es antiguo

| Situación | Ruta | Resultado |
|---|---|---|
| Ubuntu 24.04 (OpenSSL 3.0, OpenSSH 9.6) | actualizar a **Ubuntu 26.04 LTS** (`do-release-upgrade`) | OpenSSH 10.2 con `mlkem768x25519` por defecto y OpenSSL 3.5 |
| No se puede actualizar el sistema ahora | poner al frente un proxy que ya hable PQ: Caddy (Go 1.24+), un nginx compilado con OpenSSL 3.5, o una CDN (Cloudflare) | el lado visitante pasa a PQ; la conexión proxy → aplicación debe quedar en la misma máquina o red privada |
| SSH en servidor antiguo | incluso en 9.6 ya hay `sntrup761x25519` (híbrido). Comprobar con `./pqc ssh host` | PQ híbrido sin actualizar |
| Aplicación Node | Node 24.7+ ya trae OpenSSL 3.5: `ecdhCurve: 'X25519MLKEM768:X25519:P-256'` | PQ sin depender del OpenSSL del sistema |

## Requisitos

Node 24.7+ (ML-KEM y ML-DSA llegaron en 24.7.0; probado en 24.22.3) · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (cualquier versión, solo para las pruebas) · `gpg` (opcional).

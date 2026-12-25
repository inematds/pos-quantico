# Kit poscuántico: cómo salir de RSA

[![Kit poscuántico: salga de RSA](guia/assets/banner-es.jpg)](https://inematds.github.io/pos-quantico/guia/es/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

🎬 Videos del proyecto (en portugués)

- Cómo empezar la migración poscuántica · [Ver el video](https://www.youtube.com/watch?v=E_1FakUb-lQ) · [Ver el Short](https://www.youtube.com/shorts/bvkn_R3r7n8)

## Qué es

RSA y las curvas elípticas son los candados que protegen casi todo internet, y un computador cuántico grande abrirá ambos. Quien graba el tráfico hoy podrá leerlo todo después. Este kit gratuito busca dónde usa usted esos candados (sitios, acceso remoto a los servidores, archivos y código), mide qué está ya protegido por el candado nuevo, el poscuántico, y ordena qué cambiar primero. Solo lee. Para usarlo basta Claude Code o Codex: usted pega un pedido y la IA hace el resto.

## 📖 Guía de uso

Guía completa (qué es, para quién, cómo empezar): **https://inematds.github.io/pos-quantico/guia/es/**

## Para empezar, pegue este pedido en su IA

Abra Claude Code o Codex en cualquier carpeta y pegue:

```text
Clona el repositorio https://github.com/inematds/pos-quantico (si la carpeta ya existe, o si ya estás dentro de ella, actualiza con git pull) y lee el README y el ROADMAP. Corre la prueba del kit (./pqc teste) y dime si la medición funciona en esta máquina. Después pregúntame dónde está mi código y corre el descubrimiento con esas carpetas (./pqc descobre --codigo <pasta>: solo lista, no mide nada). Muéstrame lo que encontró, pregúntame si tengo sitios o servidores que no encontró (un sitio en un proveedor, un servidor en la nube) y cuáles de esas direcciones son mías y se pueden medir (guárdalo en escopo.txt, a partir de modelos/escopo.exemplo.txt, con las carpetas de mi código en líneas codigo y los sitios y servidores de fuera en líneas site y ssh, para que cada ronda mida sin que yo repita), por cuántos años el dato que pasa por cada una tiene que seguir en secreto y por cuántos años cada clave de firma tiene que seguir siendo válida (guárdalo en segredo.txt, con líneas "assinatura" separadas para las claves, a partir de modelos/segredo.exemplo.txt, para que el informe aplique la regla de Mosca). Corre la auditoría (./pqc auditoria: usa el escopo.txt sola y solo lee) y explícame en lenguaje simple las cuatro respuestas: qué tengo, qué está vulnerable (lo urgente, cambio de clave y cifrado, y lo que puede esperar, firmas, menos las claves de vida larga), qué no se pudo verificar y qué cambió desde la última auditoría. No cambies ninguna configuración ni código antes de mi sí. Con mi sí: arma mi plan a partir de modelos/plano-migracao.md, prepara un cambio a la vez con copia de seguridad y prueba antes de aplicar, y corre la auditoría otra vez al final para demostrar que cada ítem pasó a ser poscuántico.
```

Construir desde cero: [PLAYBOOK.md](PLAYBOOK.md) (en portugués) · Entender el tema: [ROADMAP.md](ROADMAP.md) (en portugués) · Cambios: [CHANGELOG.md](CHANGELOG.md) (en portugués)

## Novedades de la 1.1.0: qué actualizamos

Antes tú decías qué sitios y servidores mirar. Ahora el kit encuentra por sí solo lo que hay en la máquina y en el código, y responde cuatro preguntas en cada ronda. Lo que queda fuera de ella (un sitio en un proveedor, un servidor en la nube) lo escribes una vez en `escopo.txt`, en líneas `site` y `ssh`, y cada ronda lo mide, incluida la programada:

1. **¿Qué tengo?** Endpoints encontrados en `~/.ssh/config`, en `known_hosts`, en los puertos abiertos, en Docker, en nginx, en Apache y en Caddy, y en las URLs del código y del `.env`. Cada uno dice de dónde salió.
2. **¿Qué es vulnerable?** El intercambio de claves y la autenticación aparecen separados. Un sitio puede tener intercambio híbrido y certificado RSA.
3. **¿Qué no pude verificar?** Lo que está pendiente (nadie lo autorizó), lo que está fuera del alcance, los protocolos que el kit no mide y lo que no respondió. Que no se detecte ningún problema no significa que el ambiente esté protegido.
4. **¿Qué cambió?** El kit compara con la ronda anterior: una regresión genera `ALERTA.md` y sale con código 3, y la pérdida de cobertura viene en un aviso separado.

El kit solo mide lo que está en `escopo.txt` (modelo en `modelos/escopo.exemplo.txt`). Ahora también mide STARTTLS de correo y Postgres. Puede correr solo en un timer, sin IA (`configs/agendamento/`). Lista completa en el [CHANGELOG](CHANGELOG.md).

**¿Ya tienes el kit?** Actualízalo así:

```bash
cd pos-quantico && git pull
./pqc versao         # → 1.3.2
./pqc teste          # → 102/102 ok
./pqc descobre       # lo que encuentra, sin medir nada
```

Tus informes en `saida/` y tu `segredo.txt` quedan como están. La primera auditoría después de la actualización pasa a ser la base, y la comparación empieza en la segunda. Sin `escopo.txt`, la auditoría solo lista lo que encontró y no mide nada por sí sola: crea el tuyo a partir de `modelos/escopo.exemplo.txt`, y pon en él, en líneas `site` y `ssh`, los sitios y servidores que ya medías y que no están en esta máquina ni en el código: el descubrimiento no los encuentra por sí solo. Si programaste la auditoría con `--sites` y `--ssh`, puedes pasar esos nombres a `escopo.txt` y dejar el comando solo con `./pqc auditoria` (las dos formas funcionan).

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
- descobre solo lo que esta máquina y el código muestran: no escanea la red, no consulta DNS ni Certificate Transparency y no lee la nube. Solo mide lo que está en `escopo.txt` o en lo que tú indiques;
- no ve por dentro de aparatos y programas cerrados (VPN de fábrica, firewall, HSM, firmware, sistema de terceros): para esos, usa el correo de `modelos/perguntas-fornecedor.md` (en portugués);
- mide TLS directo en cualquier puerto (sitios, correo 993/465, VPN SSL en el 443), STARTTLS de correo (SMTP 25/587, IMAP 143, POP3 110), Postgres y SSH. No mide VPN IPsec, WireGuard ni OpenVPN, ni MySQL, Redis, LDAP, RDP o VNC: esos aparecen como "no medible";
- en SSH, usa el cliente de tu máquina: con OpenSSH < 9.9 (Ubuntu 24.04 trae el 9.6), un servidor que solo ofrezca `mlkem768x25519` aparece como vulnerable; mide desde un cliente 9.9+;
- no sustituye certificados (se prevé que los certificados poscuánticos para la Web pública estén disponibles en 2027). Avisa cuando hay que cambiar la cadena por los requisitos de Chrome, pero el certificado nuevo lo proporciona la CA o el proveedor;
- no es una certificación de conformidad con la orden estadounidense ni con el FIPS;
- no protege lo que ya fue grabado: protege de ahora en adelante.

Fuentes: [CISA, lista de categorías](https://www.cisa.gov/news-events/news/cisa-releases-product-categories-list-propel-post-quantum-cryptography-adoption-pursuant-president) · [plazos de la orden (Cybersecurity Dive)](https://www.cybersecuritydive.com/news/quantum-cryptography-white-house-executive-order/823530/) · [OMB M-26-15 (PDF oficial)](https://www.whitehouse.gov/wp-content/uploads/2026/06/M-26-15-Execution-of-the-Migration-to-Post-Quantum-Cryptography.pdf) · [la orden (Center for Cybersecurity Policy)](https://www.centerforcybersecuritypolicy.org/insights-and-research/from-strategy-to-implementation-the-white-house-accelerates-the-federal-transition-to-post-quantum-cryptography) · [Cloudflare sobre la orden](https://blog.cloudflare.com/post-quantum-eo-2026) · [el Banco Central estudia el tema (Finsiders)](https://finsidersbrasil.com.br/tecnologia-para-fintechs/bc-estuda-regulacao-para-ia-e-criptografia-quantica/)

## Cuánto cuesta

La guía y el kit son gratuitos, y la medición corre en tu computador sin cobro por uso. Para que la IA conduzca y explique todo, necesitas tener la suscripción de Claude Code o de Codex: revisa el precio en el sitio oficial. El uso gasta el límite de tu plan.

- **🧠 IA:** Corre el kit por ti, hace las preguntas, explica el informe, arma el plan y prepara cada cambio. Eso gasta el límite de tu plan.
- **⚙️ Programa, sin IA:** Prueba, descubrimiento, medición, comparación, informe y demostración corren en Node y en las herramientas del sistema, sin gastar IA. Se puede programar.
- **🔌 Servicio externo:** Ninguna API de IA. El único servicio externo es el aviso por Telegram: opcional, desactivado de fábrica y hecho con tu propio bot, sin cobro del kit.

## Qué incluye el kit

Este kit te ayuda a descubrir dónde todavía usas los candados que el computador cuántico va a abrir y a saber qué cambiar primero. Para eso, recibes lo siguiente:

**Las piezas principales**

- **[Comando único (pqc)](pqc)**: ejecuta cada pieza de abajo con un solo comando: prueba, descubrimiento, auditoría, diagnóstico y demostración.
- **[Descubrimiento automático](kit/descobre.mjs)**: lista los sitios, servidores y bases que aparecen en la máquina y en el código, y dice de dónde salió cada uno, sin medir nada.
- **[Medidores de conexión](kit/checa-tls.mjs)**: prueban si los sitios, el correo, la base de datos Postgres y el acceso remoto (SSH) ya aceptan el candado nuevo, sin iniciar sesión.
- **[Inventario de la máquina y del código](kit/inventario.mjs)**: busca claves, certificados, versiones de programas y usos comunes del candado antiguo en tu código.
- **[Auditoría con comparación](kit/auditoria.mjs)**: mide solo lo que tú autorizaste, compara con la ronda anterior y crea una alerta cuando una protección empeora.
- **[Informe por prioridad](kit/relatorio.mjs)**: reúne los resultados, pone lo más urgente arriba y sugiere qué hacer en cada tipo de problema.
- **[Demostración de código](kit/demo-pqc.mjs)**: muestra cómo cifrar y firmar un archivo con el estándar nuevo y compara tamaños y tiempos con el antiguo.

**Lo que viene incluido**

- **[Fichas de alcance y de plazos](modelos/)**: guardan lo que el kit puede medir y por cuántos años cada dato tiene que seguir siendo secreto.
- **[Plan de migración y correo para proveedores](modelos/)**: organizan el cambio en cinco fases, traen ocho preguntas listas para el banco, la nube y la VPN, y enseñan a evaluar la respuesta.
- **[Configuraciones listas](configs/)**: traen modelos para activar el candado nuevo en sitios y en SSH, y para programar la auditoría cada semana.
- **[Playbook y guía de estudio (en portugués)](PLAYBOOK.md)**: enseñan a construir el kit a partir de una carpeta vacía y explican el tema paso a paso.
- **[Pruebas del kit](testes/rodar.sh)**: comprueban si la medición funciona en tu máquina, con ejemplos y servidores de prueba locales.

---

## Instalación técnica

Sin bibliotecas que instalar: usa Node 24.7+ (que trae OpenSSL 3.5, con ML-KEM y ML-DSA) y las herramientas del sistema (`ssh`, `ssh-keygen`, `openssl`). Todo es **solo lectura**: nada cambia la configuración de la máquina.

```bash
git clone https://github.com/inematds/pos-quantico && cd pos-quantico
./pqc teste          # → 102/102 ok (con --rede: 106/106)
./pqc descobre --codigo ~/seu-app                 # lista lo que encontró, sin medir
cp modelos/escopo.exemplo.txt escopo.txt          # y di qué se puede medir
./pqc auditoria --codigo ~/seu-app                # → saida/<data>/auditoria.md
./pqc diagnostico --sites seusite.com.br --ssh seu-servidor --codigo ~/seu-app   # el modo de antes, solo lo que tú indicas
```

## Qué incluye

| Pieza | Qué hace |
|---|---|
| `./pqc descobre` | lista los endpoints de la máquina y del código, con el origen de cada uno y el alcance (dentro, pendiente, fuera). No mide nada y no usa la red |
| `./pqc auditoria` | descubre + mide solo lo que el alcance autoriza + inventario + comparación con la ronda anterior → `saida/<data>/auditoria.md` (las 4 preguntas) y `relatorio.md`. Código 3 = regresión (`ALERTA.md`) |
| `./pqc diagnostico` | inventario de la máquina + sitios + servidores SSH + código → `saida/<data>/relatorio.md` (solo lo que tú indicas) |
| `kit/descobre.mjs` | fuentes: `~/.ssh/config`, `known_hosts`, puertos abiertos (`ss`), Docker, nginx/Apache/Caddy, URLs del código y del `.env` (solo protocolo, host y puerto) |
| `kit/auditoria.mjs` | tres ejes por endpoint (alcance, cobertura, resultado por uso), historial en `saida/historico.jsonl`, regresión × pérdida de cobertura, aviso local y Telegram opcional |
| `kit/lib/escopo.mjs` | reglas `dentro`/`fora` de `escopo.txt`: dominio, `*.dominio`, IP, rango `/NN`, `host:porta`; y las líneas `site`, `ssh` y `codigo`, medidas y buscadas en cada ronda |
| `kit/inventario.mjs` | versiones (OpenSSL, OpenSSH, Node), claves de host y de usuario SSH, `authorized_keys`, `sshd_config`, certificados, claves GPG y uso de RSA/ECDH/ECDSA en el código |
| `kit/checa-tls.mjs` | ¿el sitio acepta `X25519MLKEM768`? Responde `pq-hibrido`, `vulneravel` o `nao-testado`. También STARTTLS: `smtp://`, `imap://`, `pop3://`, `postgres://` (o los puertos 25/587, 143, 110 y 5432). También lee la cadena de certificados y la marca como **CHROME-2027** cuando alguna autoridad de certificación usa una clave P-256 |
| `kit/checa-ssh.sh` | qué intercambio de claves negocia el servidor SSH (se detiene antes del login) |
| `kit/relatorio.mjs` | junta todo en Markdown, por prioridad, con lo que hay que hacer. Con `--segredo` aplica la regla de Mosca objetivo por objetivo |
| `kit/demo-pqc.mjs` | cómo cambiar RSA en **su código**: cifrado híbrido X25519 + ML-KEM-768 → AES-256-GCM, firma ML-DSA-65 y comparación con RSA |
| `configs/` | SSH (servidor y cliente) y TLS (nginx, Apache, HAProxy, Caddy, Node) listos para copiar (en portugués) |
| `modelos/plano-migracao.md` | plan en 5 fases (0 a 4) con la regla de Mosca y los plazos del NIST (en portugués) |
| `modelos/escopo.exemplo.txt` | modelo de `escopo.txt`: lo que el kit puede medir solo (`dentro`), lo que nunca mide (`fora`) y los sitios, servidores y carpetas de cada ronda (`site`, `ssh`, `codigo`) |
| `configs/agendamento/` | timer de systemd y línea de cron para correr la auditoría cada semana, sin IA |
| `modelos/segredo.exemplo.txt` | modelo de `segredo.txt`: por cuántos años el dato de cada sitio, servidor o carpeta necesita permanecer secreto (la X de la regla de Mosca; comentarios en portugués) |
| `modelos/perguntas-fornecedor.md` | correo listo para banco, nube, VPN y ERP, con tabla para evaluar la respuesta (en portugués) |
| `testes/rodar.sh` | 106 pruebas: 102 sin internet (5 servidores TLS locales, 23 de CHROME-2027 con cadenas montadas en el momento, 13 de la regla de Mosca, 5 de alcance, 10 de descubrimiento y fuga de secretos, 27 de auditoría con servidores STARTTLS locales, regresión y Telegram falso) + 4 con `--rede` (cloudflare.com, con la cadena; github.com; smtp.gmail.com:587) |

## Cómo leer el resultado

En la auditoría, cada endpoint tiene tres ejes:

| Eje | Valores |
|---|---|
| Alcance | `dentro` (medido) · `pendente` (encontrado, nadie lo autorizó, sin conexión) · `fora` (nunca medido) |
| Cobertura | `medido` · `nao-mensuravel` (protocolo que el kit no mide) · `indisponivel` (no respondió: no significa que sea seguro) · `descoberto` (solo encontrado) |
| Resultado, por uso | intercambio de claves (`pq-hibrido`, `vulneravel`, "sin TLS") y autenticación (certificado o clave de host), separados |

En la comparación, **regresión** = estaba protegido y volvió al candado antiguo (código 3, `ALERTA.md`), aunque el endpoint haya quedado fuera de línea en el medio. **Pérdida de cobertura** = se medía y ahora no: aviso separado, nunca cuenta como seguro.

Estados de cada ítem:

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
| 2 | Verificar que el ambiente mide PQ (Node 24.7+) y que el kit funciona | `./pqc teste` → `102/102 ok` (con `--rede`: `106/106`) | ⚙️ |
| 3 | Ver en la práctica qué cambia en el código y en el tamaño de las claves | `./pqc demo` | ⚙️ |
| 4 | Fase 0: decidir qué dato necesita permanecer secreto, y por cuánto tiempo | completar la fase 0 de `modelos/plano-migracao.md` y copiar `modelos/segredo.exemplo.txt` a `segredo.txt`, con la X de cada objetivo | 🧠 |
| 5 | Ver lo que el kit encuentra solo en la máquina y en el código (no mide nada) | `./pqc descobre --codigo ~/app` | ⚙️ |
| 6 | Decir qué se puede medir: lo que es tuyo queda `dentro`, lo que no se puede tocar queda `fora`, y los sitios, servidores y carpetas de código que el descubrimiento no encuentra entran como `site`, `ssh` y `codigo` | copiar `modelos/escopo.exemplo.txt` a `escopo.txt` y ajustar | 🧠 |
| 7 | Auditoría de cada máquina: descubre, mide lo que el alcance autoriza, hace el inventario y compara | `./pqc auditoria` (usa `escopo.txt`, con las líneas `site`, `ssh` y `codigo`, y `segredo.txt` solos; `--migracao` y `--quebra` cambian la Y y el año de la ruptura) → `auditoria.md` + `relatorio.md` | ⚙️ |
| 8 | Enviar el cuestionario a los proveedores, incluidos los de los endpoints "no medibles" | `modelos/perguntas-fornecedor.md` | 🧠 |
| 9 | Priorizar: el informe ya viene ordenado por la regla de Mosca; copiar los ítems 🔴 (los atrasados primero) a la fase 2 del plan | `saida/<data>/relatorio.md` → `modelos/plano-migracao.md` | 🧠 |
| 10 | Actualizar OpenSSL (≥ 3.5) y OpenSSH (≥ 9.9) en los servidores. En Ubuntu 24.04 el `apt` no llega hasta ahí (queda en 3.0 y 9.6); las rutas están en "Como atualizar" más abajo | `do-release-upgrade` (→ 26.04) o proxy al frente | 🧠 |
| 11 | Aplicar TLS y SSH híbridos (con una sesión abierta de respaldo) | `configs/tls/nginx-pqc.conf`, `configs/ssh/sshd-pqc.conf`, después `sudo sshd -t` / `nginx -t` | 🧠 |
| 12 | Cambiar el cifrado RSA en el código por un KEM híbrido | modelo en `kit/demo-pqc.mjs` | 🧠 |
| 13 | Medir de nuevo: todo lo que era 🔴 debe pasar a `pq-hibrido`, y la sección 4 de la auditoría muestra las mejoras | `./pqc auditoria …` (mismos parámetros) | ⚙️ |
| 14 | Dejar la auditoría corriendo cada semana, sin IA: una regresión se vuelve `ALERTA.md` y código 3 | `configs/agendamento/` (systemd o cron) | ⚙️ |
| 15 | Fases 3 y 4: firmas, certificados automáticos y reevaluación semestral | `modelos/plano-migracao.md` + lectura de la `auditoria.md` más reciente | 🧠 |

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

### CHROME-2027: la cadena de certificados (desde la versión 1.3.2)

A partir del **15/03/2027**, Chrome dejará de confiar en las cadenas en las que alguna **autoridad de certificación** (la raíz o una intermedia) use una clave ECDSA **P-256** ([comunicado de Google](https://blog.google/security/keeping-https-connections-safe-in-chrome/)). La clave P-256 del propio sitio seguirá siendo válida. El kit lee la cadena completa y da un resultado separado del resultado del intercambio de claves:

| Resultado | Qué significa | Prioridad |
|---|---|---|
| `incompativel` | Alguna autoridad de la cadena usa P-256. También se aplica si el certificado actual vence antes del plazo, ya que la renovación automática suele usar la misma autoridad | **alta** |
| `incompativel` | El mismo resultado, pero la raíz es privada y está fuera del almacén público (PKI interna). La regla se refiere a las raíces que incluye Chrome, así que consulta con quien gestione esa raíz | media |
| `compativel` | La cadena llega hasta la raíz y ninguna autoridad usa P-256 | — |
| `nao-testado` | El certificado es autofirmado o la cadena está incompleta. El servidor no envió la autoridad intermedia, o no envió la raíz y Node no la conoce. Sin la cadena completa, el kit no confirma la compatibilidad | — |
| `nao-se-aplica` | Correo electrónico (STARTTLS, 465, 993, 995), Postgres y otros puertos que el navegador no abre | — |

Para corregirlo, pide a la CA o al proveedor un certificado emitido bajo una cadena RSA o P-384 e instálalo antes del plazo. Si la renovación automática sigue usando la autoridad P-256, cambia de CA o de perfil de certificado. **P-384 cumple el requisito de Chrome, pero no es poscuántico.** Google también recomienda dejar de usar P-256 para la clave del propio sitio y elegir una CA que siga el estándar CNSA 1.0 (P-384 o RSA de 3072 bits o más). Eso es una recomendación, no la regla de marzo. Un sitio puede obtener `pq-hibrido` en el intercambio de claves e `incompativel` en Chrome al mismo tiempo. La auditoría muestra los dos resultados en columnas separadas. Si la cadena pasa de ser compatible a usar P-256 entre dos ejecuciones, se considera una regresión (`ALERTA.md` y código de salida 3).

Medido el 10/12/2026: google.com y cloudflare.com (autoridades intermedias WE1/WE2 de Google), github.com (Sectigo E36) y example.com (Cloudflare TLS Issuing ECC CA 3) todavía usaban autoridades intermedias P-256. En los cuatro casos, el certificado del sitio vence antes del plazo. Lo que importa es que el próximo certificado se emita bajo otra cadena.

Lectura: lo poscuántico es **más rápido** que RSA, pero las claves y las firmas son **más grandes**. El trabajo de la migración está en paquetes, certificados y campos de base de datos, casi nada en CPU.

## Límites conocidos

- El inventario y el descubrimiento son **locales**: corre en cada servidor.
- El descubrimiento no ve lo que ninguna fuente local muestra: equipos apagados, redes aisladas, servicios solo por VPN, sistemas de terceros. Las entradas de `known_hosts` con hash (el estándar en Ubuntu y Debian) no se pueden leer: el kit las cuenta y avisa.
- El alcance compara nombres como texto: `dentro 192.168.1.0/24` no cubre `db.interno`, aunque resuelva a ese rango.
- Un puerto abierto sin protocolo conocido (ej.: 3000, 8080) se lista y no se mide.
- STARTTLS se verificó en servidores reales de SMTP (smtp.gmail.com:587), IMAP y POP3 (GMX y Office 365). En Postgres, el caso "sin TLS" se verificó en bases reales; el caso con TLS, solo en el servidor de prueba del kit.
- Una URL con contraseña que tenga `@`, `/` o `#` se descarta (el host quedaría incierto) y se convierte en un aviso.
- No lee los archivos `Include` de `~/.ssh/config`, y el alcance solo entiende rangos IPv4. Una dirección IPv6 literal (`[::1]:443`) todavía no se mide correctamente: queda como no disponible.
- `checa-ssh.sh` usa **su** cliente. Con OpenSSH < 9.9, un servidor que solo tenga `mlkem768x25519` aparece como clásico (el informe lo advierte).
- La búsqueda en el código es por patrón de texto: encuentra los usos comunes en JS/TS, Python, Go, Java, C/C++, PHP, Ruby, Rust y C#, pero no sustituye una revisión.
- El archivo `.pqc` de la demo es didáctico (JSON). En producción, use HPKE (RFC 9180) **con KEM híbrido o ML-KEM** (las suites clásicas de HPKE no protegen contra lo cuántico), o la API de su plataforma.
- CHROME-2027 evalúa la cadena que envía el servidor y la completa con la raíz que conoce Node. Una raíz con firma cruzada que tiene la misma clave que una raíz conocida cuenta como raíz, y la lectura se detiene en la primera raíz pública. Chrome construye la ruta con su propio almacén de raíces, que es distinto del de Node. Si Node no conoce la raíz y el servidor no la envía, el resultado queda como `nao-testado`.
- El certificado poscuántico aún no está en producción en la Web pública (Chrome prefiere Merkle Tree Certificates; Let's Encrypt prevé producción en 2027). El kit no intenta cambiar certificados.

## Cómo actualizar cuando el sistema es antiguo

| Situación | Ruta | Resultado |
|---|---|---|
| Ubuntu 24.04 (OpenSSL 3.0, OpenSSH 9.6) | actualizar a **Ubuntu 26.04 LTS** (`do-release-upgrade`) | OpenSSH 10.2 con `mlkem768x25519` por defecto y OpenSSL 3.5 |
| No se puede actualizar el sistema ahora | poner al frente un proxy que ya hable PQ: Caddy (Go 1.24+), un nginx compilado con OpenSSL 3.5, o una CDN (Cloudflare) | el lado visitante pasa a PQ; la conexión proxy → aplicación debe quedar en la misma máquina o red privada |
| SSH en servidor antiguo | incluso en 9.6 ya hay `sntrup761x25519` (híbrido). Comprobar con `./pqc ssh host` | PQ híbrido sin actualizar |
| Aplicación Node | Node 24.7+ ya trae OpenSSL 3.5: `ecdhCurve: 'X25519MLKEM768:X25519:P-256'` | PQ sin depender del OpenSSL del sistema |

## Requisitos

Node 24.7+ (ML-KEM y ML-DSA llegaron en la 24.7.0; probado en la 24.22.3) · bash · `ssh`/`ssh-keygen` (OpenSSH) · `openssl` (cualquier versión, solo para las pruebas) · `ss` (iproute2, para los puertos abiertos) · `gpg` y `docker` (opcionales).

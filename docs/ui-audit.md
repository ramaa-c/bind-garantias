# Auditoría de UI: cliente y admin

> **Documento histórico.** Describe la UI antes de la migración de diciembre de 2026 y ya no refleja el código: muchos de los componentes y variantes que menciona no existen más. El estado actual está en [ui-catalog.md](ui-catalog.md).

**Fecha:** 13/12/2026 · **Rama:** `feature-rama` (commit `0ca8650`) · **Alcance:** todo `src/`, sin modificar código.

Este documento es el punto de partida para normalizar la UI. Ordena los hallazgos por impacto (primero lo que más se repite) y propone, para cada grupo, una variante canónica y dónde debería vivir. Al final hay un resumen de una página.

## Cómo se midió

- Los conteos salen de búsquedas sobre el código (`grep`) y de un script que recorre los `.module.css` y `.jsx`. Son aproximados: alcanzan para comparar órdenes de magnitud, no para auditar línea por línea.
- **Zonas** usadas en todo el documento:
  - **admin**: `pages/admin`, `components/features/admin`, `components/layout/Admin`.
  - **cliente**: `pages/cliente`, `pages/legacy`, `components/layout/{Client,DashboardLayout,AuthLayout,TenantLayout}`, `components/features/cheques`.
  - **compartido**: `components/features/{shared,solicitudes}`, `components/guards`, `pages/shared`. Algunos de estos se renderizan en admin (ver 1.3).
  - **ui**: `components/ui`.
- "Usos" de un componente = cantidad de veces que aparece su tag en JSX (`<Button`, `<Modal`…).
- Los colores en `var(--token, #fallback)` se cuentan aparte de los colores sueltos: no son hardcodeo real, aunque tienen sus propios problemas (ver 3.1).

---

## 1. Cómo se manejan los estilos hoy

### 1.1 Tecnología

| Aspecto | Estado |
|---|---|
| Método | **CSS Modules** en todo el proyecto: 133 archivos `.module.css`, ~44.900 líneas. Más `src/index.css` como hoja global (fuentes, tokens, scrollbars). |
| Tailwind / styled-components / CSS-in-JS | No se usan. |
| Librería de UI | Ninguna. Se usan tres librerías con estilo propio que se pisa a mano: `react-select` (con la API `styles` en JS, en `Select` y `SelectSimple`), `react-day-picker` y `sonner` (toasts). |
| Estilos inline | 228 `style={{…}}` en JSX. Los que más tienen: `CdaPanel` (17), `LineasProducto` (15), `CrearClave`, `Empresas` y `CdasGlobales` (13 cada uno). Hay colores escritos en JS en `CdasGlobales`, `CadenaSelectCard`, `CadenaHeaderCard`, `Select` y `SelectSimple`. |
| Peso por zona | admin 16.700 líneas de CSS · compartido 13.600 · cliente 7.800 · ui 5.800. |

### 1.2 Componentes compartidos

Ya existe una base compartida: **`src/components/ui/`** (34 componentes, exportados en `ui/index.js`). La usan las dos apps. Hay además componentes de negocio compartidos en `components/features/shared/`.

El uso de la base es muy desparejo:

| Componente `ui/` | Usos | Comentario |
|---|---|---|
| `Skeleton` | 215 | Bien adoptado (173 en admin). |
| `Button` | 183 | Bien adoptado, pero con 14 variantes (ver 2.1). |
| `InputSimple` | 63 | 52 en admin. |
| `Modal` | 42 | Más 35 `ConfirmacionModal` montados sobre él. |
| `SelectSimple` | 33 | 28 en admin. |
| `InputSocioMasked` | 26 | Solo cliente y compartido. Es la "otra familia" de inputs. |
| `Spinner` / `LoadingScreen` | 14 / 14 | |
| `SelectFechaSimple` | 10 | |
| `SelectSocio` | 9 | Solo cliente y compartido. |
| `FiltroDesplegable` | 8 | Solo admin. |
| `Paginacion` | 7 | 6 admin, 1 cliente. |
| `Badge` | **1** | Hay ~60 badges hechos a mano (ver 2.2). |
| `SinResultados` | **1** | Hay ~45 empty states hechos a mano (ver 2.6). |
| `Alert` | **2** | Hay ~60 clases de aviso o banner a mano (ver 2.10). |
| `Avatar`, `TarjetaMetrica`, `BuscadorListado` | **0** | Sin uso. `BuscadorListado` es el único consumidor de `ui/Select`, así que `Select` también queda muerto. |

En `features/` también hay componentes que **solo están exportados** en `features/index.js` y no se usan en ningún lado: `PantallaTabs`, `Paso4Socios`, `Paso5Documentacion` y `Paso6Bolsa`. Conviene confirmar antes de borrarlos.

### 1.3 Sistema de temas

**Cliente: tokens y modo claro, bastante bien resuelto.**
- `:root` en `index.css` define tokens de marca (`--color-amarillo-bind`, `--color-azul-bind` y la escala 50–900), texto (`--white`, `--white-muted`, `--text-muted`, `--text-dim`), fondos en 4 roles (`--bg-primario`, `--bg-surface`, `--bg-elevado`, `--bg-modal`), estados (`--success-green`, `--error-red`, `--warning` y sus variantes "bright"), y tripletas RGB (`--overlay-rgb`, `--glass-rgb`) para poder escribir `rgba(var(--overlay-rgb), α)`.
- `:root[data-theme="light"]` redefine esos tokens para modo claro. Lo aplica `ThemeManager` solo en rutas cliente.
- El cliente usa `rgba(var(--overlay-rgb), …)` (180 veces en cliente, 295 en compartido) y casi no tiene hex sueltos: 27.

**Admin: no tiene tema. Usa una paleta propia escrita a mano.**
- `AdminLayout` agrega la clase `.admin-theme` al `<html>`, pero solo la leen 3 reglas (scrollbars, `CargaArchivos` y `Modal`).
- El admin hardcodea una paleta estilo "GitHub dark": `#0d1117`, `#161b22`, `#1c2128`, `#21262d`, `#30363d`, `#8b949e`, `#c9d1d9`, `#58a6ff`, `#f85149`/`#ff7b72`, `#3fb950`/`#56d364` y `#d29922`/`#e3b341`. Suma **855 hex sueltos (98 valores distintos)** y **`rgba(255,255,255,α)` 307 veces**, contra 50 usos de `--overlay-rgb`. Si el admin algún día tiene modo claro, o si se unifica con el cliente, hay que tocar todo esto.
- Para saber "si estoy en admin", los componentes usan **cinco mecanismos distintos**:
  1. `variant="admin"` en `InputSimple`, `SelectSimple`, `SelectFechaSimple`, `Paginacion` e `InfoTooltip` (18 archivos).
  2. `variant="blue"` en `Modal`, `ConfirmacionModal` y `Button` (33 archivos).
  3. Props `isAdmin`, `adminMode` o `esAdmin` (unos 40 archivos).
  4. Leer la URL: `window.location.pathname.includes("/admin")`, en 16 archivos. Incluye los 5 inputs de `ui/` como fallback cuando no se pasa `variant`.
  5. Variantes con prefijo en `Button`: `adminNeutro`, `adminSuave`, `adminPeligro`, `adminAdvertencia`.

**Otros hallazgos del sistema de tokens**
- **Tokens duplicados:** `--yellow` y `--color-amarillo-bind` valen lo mismo (`#f5f400`) y se usan 54 y 200 veces. `--graphite` es igual a `--color-gris-bind`. `--carbon-black` es igual a `--bg-primario`.
- **Tokens casi iguales que el propio `index.css` ya marca como pendientes:** `--success-green` `#3ddc84` contra `--success-bright` `#4caf50`, y `--error-red` `#ef4444` contra `--danger-bright` `#ff5252`.
- **Variables usadas que no existen:** `--background-dark`, `--surface-dark`, `--border-dark`, `--text-primary` y `--text-secondary` en las 4 páginas de error (`NotFound`, `CadenaInactiva`, `ErrorServicio`, `FueraDeServicio`). Siempre caen al fallback, así que **no siguen el modo claro**. Lo mismo pasa con `--red` en `CadenaSelectCard`.
- **Fallbacks contradictorios:** `--text-muted` aparece con **16 fallbacks distintos** (`#666`, `#a3a3a3`, `#8e8e93`, `#6e7681`, `#444`…) y ninguno coincide con el valor real del token (`#bdbdbd`). `--yellow` aparece con `#f5f400` y con `#f4f500`. `--white` con `#fff`, `#fffefe` y `#ffffff`. En total hay 482 fallbacks.
- **Tokens locales con nombres distintos para la misma idea** (el "tono" de un componente): `--tone`, `--tono`, `--tone-rgb`, `--tono-rgb`, `--punto`, `--nivel`, `--acento-rgb`, `--cz-acento`. `RequisitosLegajo` define su propio mini-tema (`--texto-suave: #8b949e`, `--borde`, `--fondo-panel`, `--ambar`, `--azul`) y `PendientesEmpresa` define 22 variables locales.
- **Branding por tenant:** `ChannelContext` guarda `colorPrincipal` y `colorSecundario`, pero ningún CSS los lee. Todas las cadenas se ven con el azul y el amarillo de BIND.
- **Toasts:** `<Toaster theme="dark">` está fijo, así que en modo claro los toasts siguen oscuros.

**Conclusión de esta sección:** el cliente ya funciona con tokens; el admin no. Normalizar es, sobre todo, (a) darle al admin tokens propios colgados de `.admin-theme` y (b) reemplazar las ramas `isAdmin ? "blue" : "primary"` por variables CSS que cambian según el tema.

---

## 2. Inventario de componentes equivalentes (ordenado por impacto)

### Resumen del inventario

| # | Grupo | Implementaciones distintas | Usos aprox. | Apps | Diferencia entre apps | Canónica propuesta | Destino |
|---|---|---|---|---|---|---|---|
| 2.1 | Botones | 14 variantes de `Button` + ~20 estilos de botón ícono o cierre | 183 `<Button>` + 234 `<button>` sueltos | ambas | Solo visual (salvo un bug) | `Button` de `ui/`, con 6 variantes semánticas + `BotonIcono` | Base compartida |
| 2.2 | Badges, chips y dots | ~60 badges, ~30 dots, 4 funciones estado→color | cientos | ambas | Visual, y en 2 casos funcional | `Badge` nuevo (tono + forma) + `PuntoEstado` + `tonoDeEstado()` | Base compartida |
| 2.3 | Inputs, selects y buscadores | 2 familias (6 componentes) + 14 buscadores | 145 + 70 `<input>` sueltos | ambas | Visual (color de foco) | Familia `InputSimple` | Base compartida |
| 2.4 | Modales y paneles | `Modal` con 3 variantes + 4 drawers propios | 77 | ambas | Visual y de comportamiento en mobile | `Modal` variante `blue`, convertida en la única | Base compartida |
| 2.5 | Cards / paneles | ~45 definiciones, 3 familias | — | ambas | Visual (paleta) | Superficie tokenizada `Tarjeta` | Base compartida |
| 2.6 | Empty states | ~45 clases a mano | `SinResultados`: 1 | ambas | Visual | `SinResultados` ampliado | Base compartida |
| 2.7 | Loaders | 4 mecanismos + ~12 spinners CSS | 243 | ambas | Visual (color) | `Skeleton` + `Spinner` tematizado | Base compartida |
| 2.8 | Tablas y listas | 1 tabla admin compartida + ~6 tablas y listas propias | 11 `<table>` | ambas | **Funcional** | `ListadoAdmin` → `Tabla` (admin) + `ListaFilas` (cliente) | Tabla: exclusiva admin. Lista: compartida |
| 2.9 | Tabs | ~13 implementaciones | — | ambas | Visual | `Pestanas` segmentada | Base compartida |
| 2.10 | Toasts y alertas | 1 `Toaster`; `Alert` + ~60 clases de aviso | 328 toasts | ambas | Ninguna (toasts) / visual (alertas) | `sonner` tematizado + `Alert` | Base compartida |
| 2.11 | Paginación | 1 componente con 2 variantes | 7 | ambas | Solo visual | `Paginacion` tal como está, tematizada | Base compartida |

---

### 2.1 Botones

**Dónde está cada variante y cuánto se usa**

`src/components/ui/Button/Button.jsx` + `Button.module.css`. Una prop `variant` elige una de 14 clases:

| Variante | Usos | App | Aspecto |
|---|---|---|---|
| `primary` | 57 | cliente y compartido (3 en `LoginAdmin`) | Fondo amarillo `--yellow`, texto `--on-amarillo-bind`, borde 2px, glow amarillo al hover |
| `adminNeutro` | 28 | admin | Transparente, borde `overlay .14`, texto `--white-muted` |
| `blue` | 25 | admin | Fondo `--color-azul-bind`, texto blanco, glow azul |
| `outline` | 19 | cliente y compartido | Transparente, borde amarillo 1.5px, texto amarillo |
| `outlineBlue` | 13 | admin | Igual que `outline`, en azul |
| `ghost` | 8 | ambas | Borde `overlay .12`, texto `overlay .55`, **radio 0.5rem** (el resto usa pill) |
| `adminSuave` | 8 | admin | Fondo azul `.1`, texto `--color-azul-bind-300` |
| `danger` | 4 | admin y compartido | Rojo traslúcido (`rgba(239,68,68,.12)`), texto `--error-red` |
| `success` | 2 | admin y compartido | Verde traslúcido, texto `--success-green` |
| `adminPeligro` | 1 | admin | **Rojo sólido** `#da3633`, texto blanco |
| `adminAdvertencia` | 1 | admin | **Ámbar sólido** `#bb8009`, texto blanco |
| `dark`, `back`, `link` | 0 | — | Sin uso |

Hay unos 15 lugares más que eligen la variante en tiempo de ejecución, siempre con el mismo patrón: `variant={isAdmin ? "blue" : "primary"}` o `isAdmin ? "outlineBlue" : "outline"`. Aparece en `BolsaModal`, `SocioAccionistaModal`, `RepresentanteModal`, `VincularUsuarioSection` y `ConfirmacionModal`.

Tamaños: `lg`, `md` (19 usos explícitos + el default), `sm` (38), `xs` y `none`.

**Botones fuera de `Button`**
- **234 `<button>` sueltos** en ~60 archivos, cada uno con su clase. Los que más tienen: `EmpresaDetalle` (9), `Dashboard`, `Navbar`, `AdminNavbar` y `DocumentosLegajo` (8 cada uno). Una parte son legítimos (filas clickeables, tabs, ítems de menú). El resto son botones que deberían ser `Button`.
- **Volver:** `BotonVolver` (ui, 2 usos en cliente): radio 20px, padding 8px 16px. Convive con `Button variant="back"`, que no se usa.
- **Botón ícono:** `BotonIcono` (ui, 2 usos en admin) es un círculo de 36px sin borde. En paralelo hay al menos 8 versiones a mano, todas parecidas (2rem de lado, radio de 0.5 a 0.5625rem, borde `overlay .08`): `TerceroCard .iconBtn`, `Paso4Socios .editIconBtn`, `Paso5Documentacion .iconBtn`, `PendientesEmpresa .botonIcono`, `Sidebar .cuentaAccionIcono`, `RequisitosLegajo .botonIcono`, `EmpresaDetalle .accionIcono` y `LineasProductos .iconBtnAction`.
- **Botón cerrar (X):** 9 versiones. `Modal .closeButton` (2rem, radio 0.5rem), `SolicitudPanel .cerrar` y `Sidebar .closeButton` (2.25rem, radio 0.65rem), `HelpDrawer .closeBtn` (2.25rem, círculo), `PendientesEmpresa .cerrar` (2rem, radio 0.55rem), `DocumentosLegajo .subTabClose` (1.4rem, círculo), `CdaWorkbench` y `EmpresaDetalle .testResultCloseBtn` (1.3 y 1.5rem), `ModalDudas .closeButton`.
- **Acción de fila en tablas admin:** `ListadoAdmin .accionFila` (2rem de alto, radio 0.5rem, texto `#c9d1d9`, ícono azul).

**En qué se diferencian**

| Atributo | Cliente (`primary`, `outline`) | Admin (`blue`, `outlineBlue`, `admin*`) |
|---|---|---|
| Color | Amarillo de marca | Azul de marca; neutros con `overlay` |
| Radio | Pill `1.875rem` | El mismo pill (heredan `.base`) |
| Padding / fuente | `md`: `0.625rem 1.875rem` / `0.95rem`, peso 650 | Iguales |
| Hover | `translateY(-2px)` + glow de color | `blue` igual; `admin*` sin elevación, solo cambian color y borde |
| Foco | Anillo del color de la variante | Anillo azul compartido (`rgba(76,101,230,.4)`) |
| Disabled | `opacity .38` + `grayscale(.6)` | `opacity .5` sin grayscale (las `admin*` lo sobrescriben) |
| Peligro | `danger`: rojo traslúcido | `adminPeligro`: rojo sólido con texto blanco |

**¿En qué app aparece?** En las dos.

**¿La diferencia es solo visual?** Sí. Cada par hace exactamente lo mismo: `primary` y `blue` son la acción principal, `outline` y `outlineBlue` la secundaria, `ghost` y `adminNeutro` la neutra, `danger` y `adminPeligro` la destructiva. La única diferencia funcional es que **"advertencia" solo existe en admin**: en el cliente, un confirm de advertencia usa el amarillo primario.

**Bugs que aparecieron de paso**
- `CuentaUsuarioModal` usa `<Button variant="admin">`, que no existe. Cae a `primary`, así que se ve un botón **amarillo dentro del admin**.
- `LoginAdmin` usa `primary` (amarillo) y no está bajo `AdminLayout`. Conviene confirmar si es intencional.
- `font-weight: 650` no existe en Metropolis: solo se cargan 300 a 800, así que se ve como 700.

**Propuesta**
- **Canónica: `ui/Button`.** Es la más usada y la más completa: tiene loading con spinner, puntos animados, ripple, `iconRight` y foco visible en todas las variantes.
- **Variantes semánticas** cuyo color sale del tema (`--acento`): `primary` (= `primary` + `blue`), `secondary` (= `outline` + `outlineBlue`), `neutral` (= `ghost` + `adminNeutro`), `soft` (= `adminSuave`; también le sirve al cliente), `danger` (decidir entre sólido para confirmaciones y traslúcido inline: se puede resolver con `danger` y `dangerSoft`) y `warning`. Eliminar `dark`, `back` y `link`, que no se usan.
- **Disabled único:** `opacity .4`, sin grayscale y sin `pointer-events: none`, para que el tooltip siga funcionando.
- **Ícono y cierre:** generalizar `BotonIcono` (tamaños 1.75, 2 y 2.25rem; radio 0.5rem; variantes `neutral` y `soft`) y sumar `BotonCerrar` encima. Reemplazaría las ~17 versiones a mano.
- `BotonVolver` puede quedar como alias de `Button variant="neutral"` con ícono a la izquierda.
- **Destino:** base compartida (`ui/`), sin `variant` de app.

---

### 2.2 Badges, chips, pills y dots de estado

**Dónde está cada variante**
- **`ui/Badge`:** 1 uso. Amarillo, `padding: 4px 12px`, radio 20px, `0.8rem bold`.
- **~60 badges hechos a mano** (clases `*Badge`, `*Chip`, `*Pill`, `*Tag`). Los archivos con más son `EmpresaDetalle` (31 clases relacionadas), `DocumentosLegajo` (27), `Dashboard` (24), `ModoOffline` (17), `SociosLegajo` (17) y `CdaPanel` (12). Se reparten en dos formas dominantes:
  - **Pill** (`999px` o `9999px`): unas 30 clases. Fuente de 0.62 a 0.78rem, peso 600–700, padding de `0.1rem 0.45rem` a `0.4rem 0.75rem`. Ejemplos: `CdasGlobales .pillYes/.pillNo/.pantallaBadge`, `SocioTaskCard .badge`, `SolicitudPanel .pill`, `LineasProductos .badge`, `AceptarTerminos .docBadge`, `AltaDatosEmpresa/AltaOperacion .bienvenidaBadge`, `LegajoUniversalBar .statusChip` y `EmpresaDetalle .lineaEstadoPill`.
  - **Tag cuadrado** (radio de 4px a 0.4rem): unas 15 clases. Fuente de 0.55 a 0.7rem, la mitad en MAYÚSCULAS 700–800. Ejemplos: `DocumentosLegajo/SociosLegajo .reqBadge/.roleBadge`, `CdaPanel .defaultBadge`, `CadenaHeaderCard .idBadge`, `CdaWorkbench .badgeSuccess/Warning/Danger`, `AdminNavbar .adminTag`, `Navbar .rolPill` y `HelpDrawer .drawerBadge`.
- **~30 dots de estado:** 0.375, 0.4, 0.45 o 0.5rem, 8px o 9px. Unos tienen glow (`0 0 4px`), otros anillo (`0 0 0 3px`) y otros nada. Están en `DocumentosLegajo` y `SociosLegajo .statusDot/.dotGreen/.dotYellow`, `SocioTaskCard .dot`, `FilaSolicitudHistorial .punto`, `Dashboard .estadoPunto/.statusDot`, `EmpresaDetalle .badgeDot/.dot`, `ModoOffline .dot/.dotOn/.dotOff`, `RequisitosLegajo .puntoCambio`, `CriteriosAceptacionModal .punto`, `ActividadSocioModal .itemPunto`, `Sidebar .novedadDot` y otros.
- **CSS duplicado:** `DocumentosLegajo.module.css` (2.555 líneas) y `SociosLegajo.module.css` (1.864) **comparten 118 nombres de clase**, la mayoría copiados tal cual (`reqBadge`, `roleBadge`, `summaryStatus`, `afipSuccessBadge`, `statusDot`, `emptySlot`, `tabBtn`…).

**Estado → color: cuatro implementaciones distintas**

| Dónde | Cómo decide | Aprobada | Rechazada | Pendiente | Cancelada |
|---|---|---|---|---|---|
| `TarjetaSolicitud` (cliente) | Por **texto** (`includes("aprob")`) | `--success-green` | `--error-red` `#ef4444` | **amarillo de marca** (y "por confirmar" en `azul-400`) | `--text-muted` |
| `FilaSolicitudHistorial` (cliente) | Por **texto** | `--success-green` | `--error-red` `#ef4444` | (no tiene) | `--text-muted` |
| `SolicitudPanel` (admin) | Por **ID** | `#3ddc84` | **`#ff7b72`** | **`#f5a623`** | neutro |
| `Dashboard` (admin) | Por **ID** | `#3ddc84` | `#ff7b72` | `#f5a623` | `#6e7681` / `#30363d` |
| Dots de documentos (compartido) | — | **`--success-bright` `#4caf50`** | — | `--yellow` / `--warning` `#ffc107` | — |

Resultado: "rechazado" o "error" se pinta con 3 rojos (`#ef4444` en el cliente, `#ff7b72` en el admin y `--danger-bright` `#ff5252` en chips y avisos), "pendiente" con 3 amarillos o ámbares, y "ok" con 2 verdes.

**¿En qué app aparece?** En las dos.

**¿La diferencia es solo visual?** Mayormente sí, con dos excepciones funcionales:
- `EstadoRevisionChip` (compartido) **dice otra cosa según la app**: en admin muestra "CDA rechazado" (ícono X, tono rojo) y en cliente "En revisión" (reloj, tono neutro). Es intencional, porque al cliente no se le expone el rechazo. Tiene que seguir siendo así, pero el estilo puede ser el mismo `Badge` con distinto tono.
- El cliente decide el estado por texto y el admin por ID. Si cambia un texto en el backend, el cliente se rompe y el admin no.

**Propuesta**
- **Canónica:** un `Badge` nuevo en `ui/` (el actual casi no se usa, así que el costo de rediseñarlo es bajo), tomando como base la **pill más repetida**: radio `999px`, `0.6875rem`, peso 700, padding `0.15rem 0.55rem`, borde 1px del color del tono al 25–30 %.
  - Props: `tono` (`neutral` | `acento` | `success` | `warning` | `danger` | `info`), `forma` (`pill` | `tag`; `tag` = radio 0.375rem, MAYÚSCULAS, para metadatos como "OBLIGATORIO" o "VÍA LUFE"), `tamano` (`sm` | `md`), `punto` (opcional).
- **`PuntoEstado`:** 0.5rem, mismos tonos, con anillo opcional.
- **Una sola función `tonoDeEstado(estadoId)`** en `utils/`, por ID y con fallback por texto, compartida por `TarjetaSolicitud`, `FilaSolicitudHistorial`, `SolicitudPanel` y `Dashboard`.
- Unificar los colores de estado en tokens (ver 3.1): un verde, un rojo, un ámbar y un neutro.
- **Destino:** base compartida.

---

### 2.3 Inputs, selects y buscadores

**Dos familias de inputs que conviven**

| | Familia A: "Simple" | Familia B: "Socio" |
|---|---|---|
| Componentes | `InputSimple` (63), `SelectSimple` (33), `SelectFechaSimple` (10) | `InputSocioMasked` (26), `SelectSocio` (9), `SelectFecha` (4) |
| Dónde se usa | 88 en admin, 15 en cliente, 3 en compartido | 0 en admin, 2 en cliente, 36 en compartido (onboarding y modales de terceros) |
| Alto | `min-height: 3.2rem` (`compact` en `SelectSimple`: 2.35rem) | `height: 3.2rem` (`isCompact` en `SelectFecha`: 1.875rem) |
| Radio | **0.875rem** | **0.6rem** |
| Borde | **1px** `overlay .08` | **1.5px** `overlay .10` |
| Fondo | `overlay .03` | `overlay .02` |
| Label | Flota **dentro** del campo, arriba (0.68rem) | **"Notch"** sobre el borde, con fondo `--bg-elevado` (0.72rem) |
| Ícono | Solo a la derecha (tilde de válido, ojo de contraseña) | Ícono a la **izquierda** con separador |
| Espacio para el error | `padding-bottom: 1.875rem` | `1.25rem` |
| Foco | Amarillo, o **azul con `variant="admin"`** | **Siempre amarillo** |
| Error | `rgba(255,82,82,.6)` + anillo `.06` | El mismo |
| Disabled | `.input:disabled` | `.isDisabled` con opacidades propias |
| Extras | máscara, password, textarea, estado válido | máscara (Socio), carga async y estado loading (`SelectSocio`) |

**Bug:** `SocioAccionistaModal`, `RepresentanteModal` y `BolsaModal` usan la familia B y se abren **desde el admin** (`EmpresaDetalle` → `DocumentosLegajo`). Ahí el foco de los inputs queda **amarillo dentro del admin**, mientras que los botones del mismo modal sí pasan a azul.

**Otros campos**
- 70 `<input>` sueltos (muchos son checkbox o file; los que más tienen: `Paso5Documentacion` con 10 y `CdaPanel` con 7), un `<select>` nativo (`CriteriosAceptacionModal`) y dos `<textarea>` sueltos (`Terminos`, `CdaPanel`).
- `InputPasswordSeguro`, `InputOtp` e `InputMonto` son especializados, no tienen equivalente y no hace falta unificarlos.

**Buscadores: 14 implementaciones**

| Estilo | Dónde | Alto / radio / fondo |
|---|---|---|
| Admin "vidrio" | `ListadoAdmin .buscador` (5 listados), `Dashboard .searchInput` | 2.5rem / 0.625rem / `rgba(10,12,20,.5)` |
| Admin "GitHub" | `ActividadSocioModal`, `FormularioCadena`, `Dashboard .modalSearchWrap`, `EmpresaDetalle .historialBuscador` | sin alto fijo / 0.625rem / `#161b22`, borde `#30363d` |
| Admin "código" | `CdaWorkbench .jsonSearchRow/.nosisSearchInput` | 0.375rem / `#12141a` |
| Admin otros | `CdaPanel .searchWrap`, `CadenaSelectCard .searchBox` | 0.5rem / `rgba(0,0,0,.2)` |
| Cliente | `Solicitudes .searchInput`, `SeleccionarEmpresa .buscadorInput`, `ElegirEmpresa .buscadorInput` | 2.5–2.65rem / 0.7–0.75rem / `overlay .035` |
| Cliente compacto | `VendorSidebar .buscador` | 2.25rem / 0.6rem |
| Otros | `Paso3Simulador .lineasBuscador` (`--bg-primario`), `PosicionConsolidada .searchBar` (legacy) | |
| Sin uso | `ui/BuscadorListado` | |

**¿En qué app aparece?** En las dos.

**¿La diferencia es solo visual?** Sí. Entre familias, la diferencia real son las features: B tiene ícono a la izquierda y carga async. Entre apps, la única diferencia es el color de foco.

**Propuesta**
- **Canónica: familia A (`InputSimple`, `SelectSimple`, `SelectFechaSimple`).** Es la más usada (106 contra 39), la única que ya contempla admin, y la más completa en estados (válido, error, password, textarea).
- Llevarle a la familia A lo que solo tiene la B: prop `iconoInicio` (con separador), `isLoading` y opciones async en `SelectSimple`. Después, `InputSocioMasked` pasa a ser `InputSimple` con `mask` + `iconoInicio`, `SelectSocio` pasa a ser `SelectSimple` async, y `SelectFecha` se fusiona con `SelectFechaSimple`.
- Definir un estándar de radio, borde y label. Sugerencia: radio **0.75rem** (punto medio, y es el radio más usado del proyecto), borde **1px**, label flotante dentro como en A. El "notch" de B depende de que el fondo del contenedor sea `--bg-elevado`; en modales admin (`--bg-surface`) se ve mal.
- **`CampoBusqueda`** nuevo en `ui/`, compacto: 2.5rem, radio 0.625rem, ícono a la izquierda, botón limpiar. Partiría de `ListadoAdmin .buscador` y `Solicitudes .searchInput`, que son casi iguales.
- Sacar la lectura de `pathname` de los inputs: el color de foco tiene que salir de `--acento`.
- **Destino:** base compartida.

---

### 2.4 Modales, drawers y hojas

**Dónde está cada variante**

`ui/Modal` (42 usos directos: 22 en admin, 18 en compartido) tiene tres variantes:

| Variante | Usos | App | Aspecto |
|---|---|---|---|
| `default` | ~9 | cliente y compartido | Fondo `--bg-modal` `#161616`, radio 1.125rem, **barra amarilla interna de 3px a la izquierda**, header con degradé amarillo, padding de body 1.5rem |
| `blue` | 23 + 3 dinámicos | admin | Fondo `--bg-surface` `#0d1117`, sin barra, **tile de ícono en el header** con tonos `azul`/`peligro`/`advertencia`/`exito` (colores estilo GitHub: `#ff7b72`, `#e3b341`, `#56d364`), padding 1.25rem, `headerActions`, **hoja desde abajo en mobile** con botones a todo el ancho |
| `confirm` | 7 (`ConfirmacionModal`, `InformativoModal`, `ConfirmacionBorradorModal`, `AvisoBloqueoLegajoModal`, `FacturacionModal`, `MigracionExitosaModal`, `DocumentosLegajo`) | ambas | Sin barra; el contenido arma su propio encabezado |

`ConfirmacionModal` (`features/shared`, **35 usos**: 20 en admin, 7 en cliente, 7 en compartido) tiene dos juegos de botones y de tonos:
- Cliente: cancelar con `outline` amarillo; confirmar con `primary` o `danger`. Tono peligro con `--danger-bright` y `rgba(229,72,77,.14)`.
- Admin (`variant="blue"`): cancelar con `adminNeutro`; confirmar con `blue`, `adminPeligro` o `adminAdvertencia`.

Hay además 4 "superficies flotantes" que **no usan `Modal`**:

| Componente | App | Overlay | z-index |
|---|---|---|---|
| `SolicitudPanel` (panel lateral) | admin | propio | 1000 |
| `HelpDrawer` (drawer) | cliente | propio | — |
| `PendientesEmpresa .panelHoja` (hoja) | cliente | `rgba(0,0,0,.5)` | 999 / 1000 |
| `ModalDudas .bottomSheet` | compartido | `rgba(0,0,0,.6)` + blur 4px | 100 |
| `Modal` (referencia) | ambas | `rgba(0,0,0,.72)` + blur 6px | 9999 |

`PieModal` (admin) replica el footer del Modal para formularios propios. Es un parche por no poder usar la prop `footer`.

**En qué se diferencian:** fondo (`#161616` contra `#0d1117`), radio (los dos usan 1.125rem, pero `blue` pasa a 1.25rem arriba en mobile), padding (1.5 contra 1.25rem), acento (barra amarilla contra tile de ícono), colores de tono (tokens contra hex estilo GitHub) y cerrar (hover amarillo contra azul).

**¿En qué app aparece?** En las dos.

**¿La diferencia es solo visual?** No del todo. **El modal de admin se vuelve hoja inferior en mobile y el del cliente no.** En una app cliente mobile-first, es justo al revés de lo esperable. El resto (colores, padding, tile) es visual.

**Propuesta**
- **Canónica: la estructura de `variant="blue"`.** Es la más completa: tile de ícono con tonos, `headerActions`, `headerExtra`, footer fijo y hoja en mobile. Convertirla en el **único** `Modal`, con colores tomados de tokens (`--bg-modal`, `--acento`, `--danger`…).
- La barra amarilla del cliente puede quedar como prop `acento` si se quiere conservar, pero no como variante de app.
- `ConfirmacionModal` usa un solo juego de botones semánticos (`neutral` + `primary`/`danger`/`warning`). Desaparece la rama `esAdmin`.
- Sumar a `ui/` un `Drawer` (lateral) y una `HojaInferior` que compartan overlay, z-index, foco y ESC con `Modal`. Con eso se migran `SolicitudPanel`, `HelpDrawer`, `PendientesEmpresa` y `ModalDudas`.
- Una escala de z-index en tokens (ver 3.6).
- **Destino:** base compartida.

---

### 2.5 Cards y paneles

**Familias encontradas (~45 definiciones)**

| Familia | Dónde | Fondo / borde / radio / sombra |
|---|---|---|
| **Admin "vidrio"** (~12) | `ListadoAdmin .tablaCaja`, `Dashboard .panel`, `CadenasCda .panel`, `CadenaHeaderCard .headerCard`, `ModoOffline .card`, `LineasProductos .selectorCard/.lineaCard`, `Terminos .mainEditorPanel`, `EmpresaDetalle .sectionCard`, `CertificadoPymeAdmin .vigenciaCard` | `rgba(255,255,255,.02)` (a veces degradé de `.025` a `.01`) / `rgba(255,255,255,.06–.07)` / **0.75 o 0.9rem** / `0 8px 28px rgba(0,0,0,.22)` o `0 4px 20px .15` |
| **Admin "GitHub sólido"** (~6) | `CuentaUsuarioModal .identityCard`, `TasasMontos .editorCard`, `NotificarSocioModal .editorCaja`, `LineasProductos .lineaBloque`, `CdaConfigModal .tabla` | `#161b22` o `#111620` / `#21262d`, `#262c36` o `#30363d` / 0.75 o 0.875rem / sin sombra |
| **Admin "tinte azul"** (~5) | `LineasProductos .uniqueAmountCard/.cvUsageCard`, `CdaPanel .cdaCard/.controlPanel` | azul `.04–.06` / azul `.12–.25` / 0.55–0.875rem |
| **Cliente tokenizada** (~10) | `Paso3Simulador .panel/.lineaTarjeta`, `Paso7Exito .card`, `TerceroCard .card`, `PendientesEmpresa .panel`, `DetalleSolicitudModal .fiadorCard`, `Paso2Datos .empresaCard` | `--bg-elevado` / `--border` o `overlay .08` / **0.875 a 1.25rem** / casi sin sombra |
| **Con barra de acento** (~6) | `TarjetaSolicitud .card` (cliente), `DocumentosLegajo/SociosLegajo .summaryCard`, `SocioAccionistaModal/RepresentanteModal .identidadCard` | `inset 3px 0 0 <tono>` + fondo con tinte del tono |
| Sin uso | `ui/TarjetaMetrica` | |

**¿En qué app aparece?** En las dos.

**¿La diferencia es solo visual?** Sí: radio más grande en el cliente, y en el admin vidrio o hex en lugar de tokens.

**Propuesta**
- **Canónica: la card tokenizada del cliente** (`--bg-elevado` + `--border` + radio de 1rem). Es la única que funciona en modo claro y la que mejor escala a un tema.
- El "vidrio" del admin pasa a ser el valor de `--bg-elevado` y `--border` dentro de `.admin-theme` (`rgba(255,255,255,.02)` y `.06`), sin tocar cada archivo.
- Componente `Tarjeta` (o solo clases utilitarias) con props `padding` (`sm` | `md` | `lg`), `acento` (tono → barra inset, reutilizando el patrón de `TarjetaSolicitud`) y `interactiva` (hover).
- Radios: 0.75rem para tarjetas internas y 1rem para paneles. Eliminar 0.55, 0.65 y 0.9rem.
- **Destino:** base compartida. `TarjetaMetrica` se puede borrar o rehacer sobre `Tarjeta` si el Dashboard la necesita.

---

### 2.6 Empty states

**Dónde está cada variante**
- `ui/SinResultados`: **1 uso** (admin). Fondo `--bg-primario`, radio 0.5rem, padding `4rem 1rem`, ícono de 3rem y botón `outline` (amarillo, también en admin).
- **~45 clases a mano.** Patrón dominante: centrado, ícono, texto `0.8–0.9rem` y, a veces, borde punteado.
  - Admin: `ListadoAdmin .vacio` (3rem, texto `#8b949e`, sin borde), `CadenasCda .vacio` y `Dashboard .emptyState` (borde `1px dashed rgba(255,255,255,.12)`), `FormularioCadena .vacio`, `Dashboard .chainVacio` y `LineasProductos .productosVacio` (borde `dashed #30363d`), `LineasProductos .emptyMsg` (`.15`), `CdaConfigModal .vacio`, `CertificadoPymeAdmin .emptyState`, `UsuariosRelacionadosModal .emptyContainer`, `ActividadSocioModal .emptyState` y `RequisitosLegajo .vacio` (usa `--texto-suave` local).
  - Cliente y compartido: `DocumentosLegajo .emptyState/.emptySlot` (borde `1.5px dashed overlay .06`), `SociosLegajo .emptySlot` (copia), `TerceroCard .empty` (`1.5px dashed overlay .12`), `Paso5Documentacion .emptySlot` (`.16`), `SeleccionarEmpresa .vacio` (`1px dashed overlay .12`), `ElegirEmpresa .vacio`, `Paso3Simulador .panelVacio`, `VendorSidebar .sinResultados` y `DetalleSolicitudModal .emptyText`.

**En qué se diferencian:** borde (ninguno, 1px o 1.5px punteado, con opacidades `.06`, `.10`, `.12`, `.15`, `.16` o `#30363d`), padding (de 1rem a 4rem), color del texto (`#8b949e`, `--text-muted`, `--texto-suave`, `--border-hover`) y título (a veces `--white`, a veces `--text-muted`).

**¿En qué app aparece?** En las dos. **¿La diferencia es solo visual?** Sí.

**Propuesta**
- **Canónica: `SinResultados`**, ya tiene la API correcta (`icon`, `title`, `message`, `actionLabel`). Se ajusta así:
  - Fondo transparente, borde `1px dashed rgba(var(--overlay-rgb), .12)` (el valor más repetido), radio 0.75rem.
  - Prop `tamano`: `sm` (dentro de una card o celda, padding 1.5rem) y `md` (sección, padding 3rem).
  - Botón con `Button variant="secondary"`, que toma el acento del tema.
- **Destino:** base compartida.

---

### 2.7 Loaders

| Mecanismo | Dónde | Usos | App | Observaciones |
|---|---|---|---|---|
| `Skeleton` | `ui/Skeleton` | **215** | ambas (173 en admin) | Una sola implementación, `overlay .05`, radio 4px o `pill`. **Ya es canónico.** |
| `LoadingScreen` | `ui/LoadingScreen` | 14 | ambas (guards, tenant, onboarding) | Pantalla completa con la flor BIND y anillos amarillo y azul. No depende de la app. |
| `Spinner` (flor SVG) | `ui/Spinner` | 14 | ambas | **Color por defecto `#f5f400` hardcodeado**: en admin (`CadenasValor`) sale amarillo, y `LineasCadena` le pasa `#ffffff` a mano. **Ignora la prop `style`**, que le pasan `SocioAccionistaModal` y `RepresentanteModal`. Inyecta un `<style>` global en cada render. |
| Spinner de `Button` | `Button.module.css .spinner` | (todos los `isLoading`) | ambas | Anillo con `currentColor`. Correcto. |
| Spinners CSS a mano | `CadenasCda` (4 clases), `ProcesamientoModal`, `DocumentosLegajo` (3), `SociosLegajo`, `SelectSocio`, `EmpresaDetalle`, `CdaConfigModal` y `Solicitudes` | ~12 | ambas | Keyframes duplicados: `spin`, `girar`, `dotSpin`, `pulse`, `shimmer`… |
| Texto "Cargando..." suelto | 11 lugares | | ambas | |

**¿La diferencia entre apps es solo visual?** Sí (el color).

**Propuesta**
- **Canónicos:** `Skeleton` para contenido, `Spinner` para acciones o zonas chicas y `LoadingScreen` para pantalla completa. Los tres ya existen.
- `Spinner`: `color` por defecto `var(--acento)`, aceptar `className`/`style` y mover el CSS a un `.module.css`.
- Reemplazar los ~12 spinners CSS por `Spinner` y llevar los keyframes comunes (`fadeIn`, definido **23 veces**, `spin`, `shimmer`, `pulse`) a una hoja global de animaciones.
- **Destino:** base compartida.

---

### 2.8 Tablas y listas

**Dónde está cada variante**
- **Admin, tabla compartida:** `features/admin/ListadoAdmin/ListadoAdmin.module.css`. No es un componente: es un `.module.css` que importan 5 páginas (`Empresas`, `Usuarios`, `CdasGlobales`, `VariablesParametrizacion` y `CadenasValor`). Caja "vidrio" con radio 0.9rem; header sticky `#141922` en `0.65rem` MAYÚSCULAS `#7d8590`; filas de 4rem con texto `#c9d1d9` en `0.85rem`; hover azul `.05`; `.accionFila` para acciones; `.vacio`; `.segmentado` para filtros; `.buscador`.
- **Admin, otras tablas o grillas:** `Terminos` (`<table>`), `CdaConfigModal .tabla` (`#111620`), las listas del `Dashboard`, `LineasCadena` y `EmpresaDetalle` (grillas `grid-template-columns`), y `RequisitosLegajo`.
- **Cliente, listas de filas sin header** (mobile-first): `FilaSolicitudHistorial` (`padding .8rem .6rem`, separador `overlay .06`, punto de estado), `UsuariosEmpresa .fila` (`.85rem .15rem`, separador `.07`), `SeleccionarEmpresa`/`FilasPanelVendor` (`.75rem .15rem`, separador `.07`) y `ElegirEmpresa`.
- **Legacy:** `PosicionConsolidada` (5 `<table>` con estilo propio).
- `AceptarTerminos` tiene un `<table>` de contenido (los términos), así que no aplica.

**¿En qué app aparece?** En las dos, con formas distintas.

**¿La diferencia es solo visual?** **No, también es funcional.** El admin muestra tablas densas de escritorio, con header sticky, columnas fijas, acciones por fila y filtros segmentados. El cliente muestra listas táctiles: toda la fila es clickeable, no hay header y la información está apilada. Muchas veces son las mismas entidades (empresas, usuarios, solicitudes), pero el patrón de uso es otro, y está bien que sea así.

**Propuesta**
- **Admin:** convertir `ListadoAdmin.module.css` en componentes (`Tabla`, `EncabezadoListado`, `FiltroSegmentado`, `AccionFila`). Es la variante más usada y la más completa. Cambiar sus hex (`#141922`, `#7d8590`, `#c9d1d9`) por tokens del tema admin. **Destino: exclusivo de admin** (`components/features/admin/` o `components/admin-ui/`).
- **Cliente:** extraer `ListaFilas` + `FilaLista` (separador `overlay .07`, padding `.8rem`, slot de punto de estado, chevron) desde `FilaSolicitudHistorial` y `UsuariosEmpresa`. **Destino: base compartida**, porque el admin también la puede usar en mobile o en paneles laterales (`SolicitudPanel`).

---

### 2.9 Tabs

**Dónde está cada variante (~13)**

| Estilo | Dónde | App | Activo |
|---|---|---|---|
| Segmentado con contador | `ListadoAdmin .segmentado/.segOpcion` (5 listados) | admin | fondo azul `.2`, texto `#fff` |
| Segmentado | `RequisitosConfigModal .segmentedControl/.tabBtn` | admin | azul `.2`, texto `#c3cdff`, contenedor `#161b22` |
| Segmentado | `EmpresaDetalle .tabs/.tabBtn` | admin | **degradé azul sólido** `.9→.65`, texto blanco |
| Segmentado | `Terminos .modeTabs` | admin | |
| Segmentado **amarillo** | `TasasMontos .tabsWrapper/.tabBtn` | **admin** | amarillo `.08` + borde inferior amarillo: **inconsistente con el resto del admin** |
| Subrayado | `CdaConfigModal .pestana`, `SolicitudPanel .pestana` | admin | borde inferior 2px |
| Tarjetas-tab (título + subtítulo) | `DocumentosLegajo .tabBtn`, `SociosLegajo .tabBtn` (copia), `DocumentosEmpresaModal .tabBtn` | compartido | |
| Segmentado chico | `DocumentosLegajo .subTabs/.subTab` | compartido | `overlay .06` |
| Segmentado con estado | `DocumentosTerceroPanel .pestanas/.pestana` | compartido | `rgba(var(--acento-rgb), .12)` con contador y punto de estado: **ya tematizado** |
| Subrayado | `PerfilModal .tab` | cliente | |
| Segmentado mobile | `SeleccionarEmpresa .tabsMovil` | cliente | amarillo `.12` |
| Sin uso | `features/admin/PantallaTabs` | | |

**Diferencias:** radio del contenedor (0.5, 0.6, 0.7, 0.75, 0.85rem), padding de la opción (de `0.35rem 0.7rem` a `0.6rem 0.75rem`), tamaño de fuente (0.78–0.875rem) y estilo del activo (tinte, sólido o subrayado).

**¿En qué app aparece?** En las dos. **¿La diferencia es solo visual?** Sí.

**Propuesta**
- **Canónica: segmentado**, combinando lo mejor de dos: la estructura de `ListadoAdmin .segmentado` (la más usada, con contador) y el theming de `DocumentosTerceroPanel` (`--acento-rgb`, punto y contador con tono). Contenedor `overlay .02` con radio 0.75rem; opción con radio 0.5rem y `0.8125rem` 600; activo `rgba(var(--acento-rgb), .15–.2)`.
- Variante `subrayado` para navegación dentro de paneles (`SolicitudPanel`, `PerfilModal`, `CdaConfigModal`).
- Las tarjetas-tab de `DocumentosLegajo`/`SociosLegajo` son un patrón propio (selector de sección con resumen) y pueden quedar, pero en **un** solo módulo CSS.
- **Destino:** base compartida (`ui/Pestanas`).

---

### 2.10 Toasts y alertas inline

**Toasts**
- Una sola instancia: `<Toaster position="top-right" richColors closeButton theme="dark" />` en `App.jsx`. Llamadas: 178 `toast.error`, 99 `success`, 22 `info`, 15 `loading`, 14 `warning` y 4 `dismiss`.
- **No hay diferencia entre apps**: los dos usan los colores por defecto de `sonner` (`richColors`), no los tokens de la marca.
- `theme="dark"` está fijo, así que en el modo claro del cliente los toasts siguen oscuros.
- Aparte, `SessionExpiryNotice` es un aviso propio.

**Alertas inline**
- `ui/Alert` tiene 4 variantes (`info`, `success`, `warning`, `error`) y 2 layouts: **2 usos** (cliente).
- Hay ~60 clases de aviso, banner o callout en 24 archivos. Los que más tienen: `DocumentosLegajo` (16), `SociosLegajo` (10, en buena parte copia), `EmpresaDetalle` (7), `PendientesEmpresa` (5), `Paso4Socios` (5) y `CrearClave` (4). Usan la misma receta (fondo con tinte del tono, borde del tono y un ícono), con valores distintos.

**Propuesta**
- **Toasts:** mantener `sonner` y configurarlo con `toastOptions`/`classNames` que lean tokens (`--bg-modal`, `--success`, `--danger`, `--acento`), con `theme` atado al `data-theme` actual. **Destino:** compartido (configuración única).
- **Alertas:** **canónica `ui/Alert`**: ya tiene la API correcta (`variant` + `layout` + `icon`). Pasarle los tonos de tokens y migrar las ~60 clases. **Destino:** base compartida.

---

### 2.11 Paginación

- `ui/Paginacion`: un solo componente con 7 usos (6 en admin y 1 en cliente, en `SeleccionarEmpresa`). Variantes `admin` y `client` por prop o leyendo el `pathname`.
- Diferencia **solo visual**: activo azul con texto blanco (admin) o amarillo con texto `#000000` (cliente; debería ser `--on-amarillo-bind`). Mismo alto (2.25rem), radio (0.6rem) y fuente (0.825rem).
- No hay paginaciones a mano.

**Propuesta:** dejarla **tal como está**, eliminando las clases `.admin` y `.client` en favor de `--acento` y `--on-acento`. **Destino:** base compartida. Impacto bajo.

---

## 3. Valores sueltos

### 3.1 Colores

**Volumen**

| | admin | cliente | compartido | ui |
|---|---|---|---|---|
| Hex sueltos (sin contar fallbacks) | **855** (98 distintos) | 27 (14) | 87 (41) | 50 (28) |
| `rgba(r,g,b,α)` con RGB literal | **908** | 188 | 392 | 226 |
| Fallbacks `var(--x, #hex)` | 122 | 94 | 184 | 79 |

En total hay **160 hex distintos** y **68 bases RGB distintas** dentro de `rgba()`.

**Familias de colores casi iguales**

Los conteos suman hex y `rgba()`. "Zona" indica dónde se concentran.

| Familia | Valores casi iguales | Usos aprox. | Zona | Propuesta |
|---|---|---|---|---|
| **Blanco / texto principal** | `#ffffff` (468 contando `rgba(255,255,255)`), `#fffefe` (`--white`), `#f0f0f0` (`--white-muted`), `#f8f9fb`, `#f2f2f0` | ~500 | `#ffffff` sobre todo en **admin**; el resto en tokens | Texto: `--white`. Superposiciones: `rgba(var(--overlay-rgb), α)`. Eliminar `rgba(255,255,255,α)` del admin. |
| **Amarillo de marca** | `#f5f400` (`--yellow` y `--color-amarillo-bind`, 164), **`#f4f500`** (54, usado por `--badge-amarillo-*` y fallbacks), **`#fdfc01`** (19, `Button`), `#f5d900`, `#ffe600`, `#e5e400` | ~240 | **ambas** | Un solo token `--amarillo` (`#f5f400`), más `--amarillo-rgb` para las transparencias. Borrar `--yellow` o dejarlo como alias. |
| **Azul de marca** | `#4c65e6` (410), `#5b72f0`, `#5a72e8` | ~420 | ambas (227 admin) | `--azul` / `--azul-rgb`. |
| **Azul oscuro** | `#3b4ed1` (`--color-azul-bind-600`, 39; en admin casi siempre como `rgba(59,78,209,α)`), `#3b53c7` | ~40 | admin | Usar el token 600. |
| **Azul claro (texto sobre azul)** | `#8a9fff` (`-300`, 41 + 69 fallbacks), `#7c8cff`, `#8fa3f3`, `#7c8ff2`, `#7b93ff`, `#8b9bff`, `#6b82ff` (`-400`) | ~140 | ambas | `--color-azul-bind-300`. |
| **Lavanda muy clara** | `#b8c6ff` (`-200`), `#b4c0ff`, `#a5b4ff`, `#c7d0ff`, `#c3cdff`, `#aab4ff`, `#c9d2ff`, `#aebcff`, `#cbd2ff` | ~40 | **admin** | `--color-azul-bind-200` (o `-100`). Son 9 tonos que no se distinguen a simple vista. |
| **Rojo / error** | `#ef4444` (`--error-red`, 58), `#ff5252` (`--danger-bright`, 78), **`#f85149`** (35, admin), `#ea4a5a`, `#e5484d`, `#e53e3e`, `#e64c65`, `#f43f5e`, `#da3633` (`adminPeligro`), `#dc2626`, `#c62828` | ~190 | ambas; `#f85149` y `#da3633` solo admin | Un `--danger` (texto e ícono), `--danger-solido` (fondo de botón) y `--danger-rgb`. |
| **Rojo claro (texto de error)** | `#ff7b72` (45, admin), `#ff6b6b` (17, compartido), `#ff8a8a` (20), `#ff8a80`, `#f87171`, `#f59e8b` | ~90 | ambas | `--danger-texto`. |
| **Verde / éxito** | `#3ddc84` (`--success-green`, 105), `#4caf50` (`--success-bright`, 54), **`#3fb950`** (27, admin), `#56d364` (16, admin), `#38a169` (19, admin), `#3ecf8e`, `#4ade80`, `#6ecf6e` | ~250 | ambas | Un `--success` (`#3ddc84`) y `--success-rgb`. |
| **Ámbar / pendiente** | `#ffc107` (`--warning`), `#f5a623` (40, admin), `#ffb300` (22, admin), `#e3b341`, `#d29922`, `#f5c542`, `#dd9b20`, `#f59e0b`, `#ff9800` (`--warning-orange`), `#ffa726`, `#bb8009`, `#eab308` | ~120 | ambas | Un `--warning` y `--warning-solido`. Decidir si "pendiente" usa ámbar o el amarillo de marca: hoy el cliente usa marca y el admin ámbar. |
| **Celeste / info** | `#58a6ff` (29, admin), `#64b5f6`, `#79c0ff`, `#7dd3fc`, `#2196f3` | ~40 | admin | `--info` (o reutilizar `--azul-300`). |
| **Violeta** | `#b388ff`, `#bc8cff`, `#b78cff`, `#d2a8ff`, `#b9a3f7`, `#9c27b0` | ~25 | admin | `--violeta` si hace falta (categorías del CDA workbench). |
| **Gris texto secundario** | `--text-muted` `#bdbdbd` (478 usos del token), **`#8b949e`** (147, admin), `#7d8590` (21), `#9aa4b0` (18), `#6e7681`, `#a1a1aa`, `#8a8f99`, `#8e8e93`, `#666`, `#a3a3a3` (+ los 16 fallbacks de 1.3) | ~230 sueltos | `#8b949e` y similares en **admin**; tokens en cliente | `--text-muted` con el valor por tema: el admin hoy usa un gris más oscuro (`#8b949e`) que el cliente (`#bdbdbd`). |
| **Gris texto principal admin** | `#c9d1d9` (51), `#e6edf3`, `#e1e4e8`, `#e2e8f0` | ~60 | **admin** | `--white-muted` dentro de `.admin-theme`. |
| **Fondos oscuros** | `#0d1117` (`--bg-surface`), `#161b22` (37), `#1c2128` (23), `#111620` (15), `#141922`, `#12141a`, `#0f141c`, `#10141c`, `#1a1f27`, `#0d111a`, `#1a1a1a` (`--carbon-black`), `#1e1e1e` (`--bg-elevado`), `#161616` (`--bg-modal`), `#121212`, `#111111`, `rgba(16,20,28,.97)`, `rgba(10,12,20,.5)` | ~150 | admin (paleta GitHub) contra cliente (negro neutro) | Los 4 roles de `--bg-*` ya existen. El admin necesita sus valores propios dentro de `.admin-theme`. |
| **Bordes** | `--border` `#252525`, `--border-hover` `#3a3a3a`, **`#30363d`** (46, admin), `#21262d` (31), `#262c36` (18), `#444c56`, `#484f58` | ~110 | admin | `--border` / `--border-hover` con valor por tema. |
| **Negro de sombra** | `rgba(0,0,0,α)` con 147 usos: α = .15, .2, .22, .25, .3, .35, .4, .45, .5, .55, .6, .65 | 147 | ambas | Escala de sombras (3.5). |

### 3.2 Tamaños de fuente

- **74 valores distintos** de `font-size`. Solo entre 0.6 y 0.9rem hay **24**: `0.6`, `0.62`, `0.625`, `0.65`, `0.66`, `0.68`, `0.6875`, `0.7`, `0.72`, `0.74`, `0.75`, `0.76`, `0.775`, `0.78`, `0.8`, `0.8125`, `0.82`, `0.825`, `0.84`, `0.85`, `0.86`, `0.875`, `0.88`, `0.9`.
- Los más usados: `0.75rem` (169), `0.875rem` (104), `0.8rem` (97), `0.85rem` (95), `0.8125rem` (92), `0.7rem` (88), `0.72rem` (79) y `1rem` (66).
- **Patrón por zona:** el admin usa decimales "redondos" (`0.7`, `0.72`, `0.8`, `0.82`, `0.85`); el compartido usa múltiplos de 1px (`0.6875`, `0.8125`, `0.875`, `0.9375`). Pares casi iguales que conviven en las dos apps: `0.68` y `0.6875`, `0.8` y `0.8125`, `0.82` y `0.825`, `0.85` y `0.86`, `0.875` y `0.88`.
- **Pesos:** 700 (327), 600 (275), 500 (64), 800 (59), `bold` (10), y **`650`, `750` y `900`**, que Metropolis no tiene cargados (solo 300 a 800): se ven como 700, 800 y 800.
- **Escala propuesta** (múltiplos de 1px, base 16): `--fs-2xs 0.6875rem` (11px, badges) · `--fs-xs 0.75rem` (12) · `--fs-sm 0.8125rem` (13) · `--fs-md 0.875rem` (14, cuerpo denso) · `--fs-base 1rem` (16) · `--fs-lg 1.125rem` (18) · `--fs-xl 1.25rem` (20) · `--fs-2xl 1.5rem` (24) · `--fs-3xl 2rem` (32). Pesos: 400, 500, 600, 700 y 800.

### 3.3 Espaciados

- **`padding`: 374 combinaciones distintas.** **`gap`: 74 valores distintos**, 16 de ellos por debajo de 0.75rem: `0.05`, `0.1`, `0.125`, `0.15`, `0.2`, `0.25`, `0.275`, `0.3`, `0.35`, `0.375`, `0.4`, `0.45`, `0.5`, `0.55`, `0.6`, `0.625`, `0.65`, `0.7`.
- **Patrón por zona:** el admin usa mucho `0.4`, `0.6`, `0.85`, `0.55` y `0.65rem` (gaps de 0.4: 52 usos; de 0.6: 44; de 0.85: 30); el compartido usa la grilla de 2 y 4px (`0.375`, `0.625`, `0.875rem`: 28, 43 y 28 usos).
- Hay `px` sueltos en `ui/` (`gap: 15px`, `10px`, `8px`; `padding: 4px 12px`, `8px 16px`).
- **Escala propuesta** (4px): `--esp-1 0.25rem` · `--esp-2 0.5rem` · `--esp-3 0.75rem` · `--esp-4 1rem` · `--esp-5 1.25rem` · `--esp-6 1.5rem` · `--esp-8 2rem` · `--esp-10 2.5rem` · `--esp-12 3rem`, más `0.125rem` y `0.375rem` como medios pasos para componentes chicos (badges, tags).

### 3.4 Radios

- **57 valores distintos.**
  - Pill: `999px` (118), `9999px` (12), `20px`, `2rem`, `1.875rem` (`Button`), `1.25rem` (`.back`).
  - Círculo: `50%` (71).
  - Chicos: `4px` (25), `0.25rem` (17), `0.3`, `0.35`, `0.375` (33), `0.4`, `0.45rem`, `2px`, `3px`, `5px`, `6px`.
  - Medios: `0.5` (70), `0.55` (30), `0.5625`, `0.6` (41), `0.625` (49), `0.65` (35), `0.7rem` (25).
  - Grandes: `0.75` (100), `0.8`, `0.85`, `0.875` (52), `0.9` (28), `1rem` (39), `1.1`, `1.125`, `1.25rem`, `10px`, `12px`, `14px`.
- Pares casi iguales: `0.5`/`0.55`/`0.5625`/`0.6`/`0.625`, `0.85`/`0.875`/`0.9`, `0.375`/`0.4`, `4px`/`0.25rem`, `999px`/`9999px`.
- **Por zona:** el admin tiende a 0.5, 0.55, 0.65 y 0.9; el cliente a 0.6, 0.7, 0.8 y 1rem.
- **Escala propuesta:** `--radio-xs 0.25rem` · `--radio-sm 0.375rem` (tags) · `--radio-md 0.5rem` (botones ícono, opciones de tabs) · `--radio-lg 0.75rem` (inputs, tarjetas internas) · `--radio-xl 1rem` (paneles) · `--radio-2xl 1.25rem` (modales) · `--radio-pill 999px`.

### 3.5 Sombras

- **175 valores distintos de `box-shadow`.** Hay cuatro familias que se repiten con variaciones mínimas:
  - **Anillo de foco** `0 0 0 3px rgba(<color>, α)` con α = .06, .1, .15, .18, .3, .4 o .45 según el archivo. Los colores son amarillo (dos RGB: `244,245,0` y `253,252,1`), azul, rojo (`255,82,82` y `239,68,68`) y verde (`76,175,80`).
  - **Elevación de card:** `0 8px 28px rgba(0,0,0,.22)` (admin), `0 4px 20px .15`, `0 4px 20px .25`, `0 8px 32px .2`, `0 2px 8px .15`, `0 6px 22px .22`.
  - **Elevación de flotante:** `0 24px 64px .55` + `0 8px 24px .35` (`Modal`), `0 16px 48px .65` + `0 4px 16px .4` (popovers en `ui/`), `0 1rem 3rem .5`, `0 22px 60px .5` y `-24px 0 60px .5` (drawers).
  - **Barra de acento inset:** `inset 3px 0 0 <tono>` (`Modal`, `summaryCard`, `identidadCard`), `inset 0.2rem 0 0 var(--tono)` e `inset 0.22rem 0 0 var(--tone)`: el mismo patrón con tres anchos.
  - **Glow de hover** de los botones con el color de la variante.
- **Propuesta:** `--sombra-1` (card), `--sombra-2` (popover o dropdown), `--sombra-3` (modal o drawer), `--anillo-foco: 0 0 0 3px rgba(var(--acento-rgb), .35)` y `--anillo-error` con el mismo patrón, y `--barra-acento: 3px`.

### 3.6 Otros valores sueltos (contexto)

- **Breakpoints:** conviven `48rem` y `768px` (el mismo ancho, con 40 y 10 usos), `47.99rem` y `48rem` como `max-width`, `36rem` y `35.99rem`, y `56rem`, `56.24rem` y `56.25rem`. Aparte están las reglas de admin "full HD sin scroll" (`max-width: 1440px`, `max-height: 716px`) y `480px`, `640px` y `900px` sueltos. Propuesta: `36 / 48 / 64 / 74rem` y un solo criterio (`min-width` mobile-first en cliente).
- **z-index:** 21 valores distintos. `Modal` 9999, tooltips y date-picker 10000, drawers 1000, 999 y 100, y `ModalDudas` 100. Un drawer abierto sobre un modal queda debajo. Propuesta: escala `--z-dropdown 100 / --z-sticky 200 / --z-drawer 900 / --z-modal 1000 / --z-popover 1100 / --z-toast 1200`.
- **Transiciones:** 141 combinaciones distintas. `--ease-out` existe pero tiene solo 8 usos. Propuesta: `--dur-rapida 0.15s`, `--dur-media 0.25s` y `--ease-out`.
- **Keyframes duplicados:** `fadeIn` está definido 23 veces; `slideIn` 6; `pulse` y `girar` 4 cada uno.

---

## 4. Propuesta de estructura

### 4.1 Tema por variables, no por props

1. **Tokens semánticos** en `index.css` (o `src/styles/tokens.css`), con valor por tema:
   - Acento: `--acento`, `--acento-rgb`, `--acento-hover`, `--acento-texto` (texto sobre fondo oscuro: amarillo o `azul-300`) y `--on-acento` (texto encima del acento: `#1a1a1a` o blanco).
   - Superficies, texto y bordes: los existentes (`--bg-*`, `--white*`, `--text-*`, `--border*`).
   - Estados: `--success`, `--warning`, `--danger` e `--info`, cada uno con `-rgb`, `-texto` y `-solido`.
   - Escalas: tipografía, espaciado, radios, sombras y z-index (sección 3).
2. **`.admin-theme`** (ya se aplica al `<html>` en `AdminLayout`, así que también alcanza a los portales) redefine el acento (azul), las superficies y los grises con los valores de la paleta admin actual. Así el admin conserva su look sin hex sueltos.
3. **Cliente:** `:root` (oscuro) y `[data-theme="light"]`, como hoy. A futuro, el branding por tenant (`ChannelContext.colorPrincipal`) puede escribir `--acento` en runtime.
4. **Componentes:** dejan de recibir `variant="admin"`, `variant="blue"`, `isAdmin` o `adminMode` **para decidir colores**. Esas props solo quedan donde el comportamiento cambia (`EstadoRevisionChip`, permisos, textos).
5. **Pendiente:** `LoginAdmin` no está bajo `AdminLayout`, así que no recibe `.admin-theme`. Hay que decidir su tema.

### 4.2 Qué va a la base compartida y qué no

| Componente | Destino | Base |
|---|---|---|
| `Button`, `BotonIcono`, `BotonCerrar` | `ui/` compartido | `Button` actual |
| `Badge`, `PuntoEstado` + `utils/tonoDeEstado` | `ui/` compartido | Pill más repetida |
| `InputSimple`, `SelectSimple`, `SelectFechaSimple` (+ features de la familia B), `CampoBusqueda` | `ui/` compartido | Familia A |
| `Modal`, `ConfirmacionModal`, `Drawer`, `HojaInferior` | `ui/` compartido | `Modal variant="blue"` |
| `Tarjeta` | `ui/` compartido | Card tokenizada del cliente |
| `SinResultados` | `ui/` compartido | Actual, ajustado |
| `Skeleton`, `Spinner`, `LoadingScreen` | `ui/` compartido | Actuales |
| `Pestanas` | `ui/` compartido | `ListadoAdmin .segmentado` + theming de `DocumentosTerceroPanel` |
| `Alert`, configuración de `Toaster` | `ui/` compartido | Actuales |
| `Paginacion` | `ui/` compartido | Actual |
| `ListaFilas` / `FilaLista` | `ui/` compartido | `FilaSolicitudHistorial` + `UsuariosEmpresa` |
| `Tabla`, `EncabezadoListado`, `FiltroSegmentado`, `AccionFila` | **exclusivo admin** | `ListadoAdmin.module.css` |
| `LoadingScreen` "ensamble", tarjetas-tab de legajo, `TarjetaSolicitud` | exclusivos de su dominio | — |

### 4.3 Orden sugerido de trabajo

1. **Tokens y `.admin-theme`** con los valores actuales: sin cambio visual. Corregir variables inexistentes y fallbacks contradictorios.
2. **Arreglos baratos:** `Button variant="admin"` en `CuentaUsuarioModal`, color por defecto y prop `style` de `Spinner`, foco amarillo de la familia B en admin, tabs amarillas de `TasasMontos`, `theme` del `Toaster`, pesos de fuente 650, 750 y 900.
3. **`Button`** (mayor volumen) → **`Badge` + `tonoDeEstado`** → **inputs** (fusionar familias) → **`Modal`** (unificar variantes) → **cards y empty states** → **tabs** → **tablas**.
4. Deduplicar `DocumentosLegajo.module.css` y `SociosLegajo.module.css` (118 clases en común).
5. Borrar código muerto tras confirmar: `Avatar`, `TarjetaMetrica`, `BuscadorListado`, `ui/Select`, `PantallaTabs`, `Paso4Socios`, `Paso5Documentacion`, `Paso6Bolsa` y las variantes `dark`, `back` y `link` de `Button`.

Antes de mergear cada paso: `npm run lint` y `npm run build`, y una revisión visual de las dos apps, incluido el modo claro del cliente.

---

## 5. Resumen (una página)

**Cómo está hoy.** Todo el front usa **CSS Modules** (133 archivos, ~45k líneas) más tokens globales en `index.css`, sin Tailwind ni librería de UI. Hay una base compartida real (`src/components/ui/`, 34 componentes) que las dos apps usan. **El cliente está tokenizado y tiene modo claro; el admin no tiene tema**: usa una paleta propia estilo GitHub dark con **855 hex sueltos (98 distintos)** contra 27 en el cliente, y decide "soy admin" de **5 formas distintas** (`variant="admin"`, `variant="blue"`, `isAdmin`/`adminMode`, leer la URL, variantes `admin*` de `Button`).

**Lo que más se repite, por impacto**

1. **Botones:** 183 `<Button>` con **14 variantes** que en realidad son 6 roles duplicados (amarilla y azul de cada uno), más 234 `<button>` sueltos y ~17 botones de ícono o cierre hechos a mano. Las diferencias entre apps son solo visuales. → `Button` con 6 variantes semánticas cuyo color sale del tema, más `BotonIcono`/`BotonCerrar`.
2. **Badges y estados:** `Badge` tiene 1 uso contra **~60 badges a mano** y ~30 dots. Hay **4 funciones distintas** que traducen estado a color: "rechazado" tiene 3 rojos y "pendiente" 3 amarillos o ámbares. → `Badge` (tono + forma) + `PuntoEstado` + una sola `tonoDeEstado()` por ID.
3. **Inputs:** dos familias con radio, borde y label distintos (`InputSimple`, 106 usos, contra `InputSocioMasked`/`SelectSocio`/`SelectFecha`, 39 usos), más 14 buscadores. La familia B no tiene variante admin y **se ve con foco amarillo dentro del admin**. → Quedarse con la familia A y portarle el ícono a la izquierda y la carga async.
4. **Modales:** `Modal` tiene 3 variantes. La de admin es la más completa e incluye una **hoja inferior en mobile que el cliente (mobile-first) no tiene**. Hay 4 drawers fuera de `Modal` con overlays y z-index propios. → Un solo `Modal` (estructura admin) + `Drawer`/`HojaInferior`.
5. **Cards** (~45 definiciones, 3 familias), **empty states** (~45 a mano contra 1 uso de `SinResultados`), **loaders** (`Spinner` amarillo hardcodeado incluso en admin; ~12 spinners CSS) y **tabs** (~13 estilos; `TasasMontos` usa amarillo dentro del admin). En todos, la diferencia entre apps es solo visual.
6. **Tablas:** la diferencia **es funcional** (tabla densa de escritorio en admin, lista táctil en cliente). → `Tabla` exclusiva de admin (desde `ListadoAdmin`) y `ListaFilas` compartida.
7. **Toasts y paginación** ya están unificados: solo falta que tomen colores del tema (el `Toaster` queda oscuro en modo claro).

**Valores sueltos.** 160 hex y 68 RGB distintos, con familias que no se distinguen a simple vista: 6 amarillos, 9 lavandas, 11 rojos, 8 verdes y 12 ámbares. Hay 74 tamaños de fuente (24 entre 0.6 y 0.9rem), 57 radios, 175 sombras, 374 paddings y 74 gaps; el admin usa decimales arbitrarios y el compartido múltiplos de 1px. `--text-muted` tiene 16 fallbacks distintos y ninguno coincide con su valor. Las 4 páginas de error usan variables que no existen.

**Recomendación central.** Llevar el admin a tokens colgados de `.admin-theme` (que ya está en el `<html>`) y hacer que los componentes lean `--acento` en lugar de recibir `variant`/`isAdmin`. Con eso, casi todas las duplicaciones "amarilla y azul" se resuelven con un solo componente, y la unificación visual puede hacerse grupo por grupo sin romper el aspecto actual de cada app.

**Arreglos rápidos detectados:** `Button variant="admin"` inexistente (`CuentaUsuarioModal`), color y `style` de `Spinner`, foco amarillo de la familia B en admin, tabs amarillas en `TasasMontos`, `Toaster theme="dark"` fijo, pesos de fuente 650/750/900 inexistentes, variables CSS indefinidas en páginas de error, ~8 componentes sin uso.

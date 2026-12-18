# Catálogo de UI

Qué componentes existen, para qué sirve cada uno y qué tokens usar. Leelo antes de crear o modificar un componente visual, o antes de escribir CSS para algo que se parezca a un control.

**Cuándo se actualiza:** en el mismo commit en que se agrega, mueve o borra un componente reutilizable, o se agrega, renombra o quita una prop o variante. `npm run publicar` avisa si cambiaste componentes y no este archivo.

Las reglas completas están en CLAUDE.md, sección "UI: componentes y tokens". En resumen:

1. Si existe, se usa.
2. Si le falta algo, se le agrega una prop o variante.
3. Fuera de `tokens.css` no hay valores sueltos.

## 1. ¿Qué uso para…?

| Necesito… | Usar | No usar |
|---|---|---|
| Un botón con texto | `Button` | `<button>` con clases propias |
| Un botón con solo un ícono | `BotonIcono` (`BotonCerrar` para cerrar) | `Button` sin texto |
| Volver al paso anterior en un wizard | `BotonVolver` | |
| Confirmar una acción (borrar, enviar, activar) | `ConfirmacionModal` | `window.confirm`, un `Modal` armado a mano |
| Un diálogo con contenido propio | `Modal` | overlays con `createPortal` propio |
| Un panel lateral | `Drawer` | paneles con portal y fondo propios |
| Un mensaje dentro de la página (error, aviso, ayuda) | `Aviso` | banners con clases propias |
| Un mensaje efímero después de una acción | `toast` de sonner | `Aviso` |
| El estado de algo en una tabla o tarjeta | `Badge` (con `tonoDeEstado`) | spans de color |
| Un estado mínimo, sin texto | `PuntoEstado` | círculos con CSS propio |
| Una lista del admin | `Tabla` + `FilaTabla` + `AccionFila` | `<table>` con estilos propios |
| Una lista del cliente | `ListaFilas` + `FilaLista` | |
| Paginar | `Paginacion` | |
| Pestañas o un selector de segmentos | `Pestanas` | botones de pestaña a mano |
| Una superficie con borde (tarjeta, panel) | `Tarjeta` | `div` con fondo, borde y radio propios |
| Una sección que se expande | `Acordeon` | |
| Nada que mostrar | `EstadoVacio` | textos "Sin resultados" sueltos |
| Esperar contenido que tiene forma conocida | `Skeleton` | `Spinner` |
| Esperar dentro de un botón o campo | `Spinner tamano="sm"` | `@keyframes` propios |
| Esperar una pantalla entera | `LoadingScreen` | |
| Un proceso de varios pasos con estado | `ProcesamientoModal` | |
| Texto de ayuda junto a un campo | `InfoTooltip` (o la prop `ayuda` de `InputSimple`) | tooltips con portal propio |
| Un campo de texto | `InputSimple` | `<input>` con estilos propios |
| Un monto | `InputMonto` (y `MontoEnPalabras` debajo) | |
| Una contraseña nueva | `InputPasswordSeguro` | |
| Un código de verificación | `InputOtp` | |
| Elegir de una lista | `SelectSimple` | `react-select` directo |
| Una fecha | `SelectFechaSimple` | `react-day-picker` directo |
| Buscar en un listado | `CampoBusqueda` | |
| Validar un CUIT | `BuscadorCuit` | |
| Un filtro desplegable de una opción | `FiltroDesplegable` | |
| Encender o apagar algo | `Switch` | checkboxes con estilo de switch |
| Dejar un formulario en solo lectura | `BloqueSoloLectura` | `disabled` campo por campo |
| Subir archivos | `CargaArchivos` | |
| El progreso de un wizard | `BarraProgreso` | |

## 2. Temas

Hay dos temas y los dos son oscuros. Los componentes no saben en qué app están: leen los tokens y el tema los resuelve.

| | Cliente | Admin |
|---|---|---|
| Dónde se define | `:root` en `src/styles/tokens.css` | `.admin-theme` en `src/styles/tokens.css` |
| Cómo se activa | siempre (es el valor por defecto) | `AdminLayout` agrega `.admin-theme` a `<html>`, así que también alcanza a los modales que van por portal |
| Acento | amarillo de marca | azul de marca |
| Superficies | negros de `index.css` | paleta tipo GitHub (`#0d1117`, `#161b22`) |
| Densidad | más aire, pensada para mobile | más compacta, pensada para desktop |
| Tarjetas | superficie sólida | vidrio translúcido con sombra |

Tokens que cambian entre los temas:

| Token | Cliente | Admin |
|---|---|---|
| `--color-acento`, `--color-acento-rgb` | amarillo | azul |
| `--color-sobre-acento` | texto oscuro | blanco |
| `--color-acento-texto` | amarillo | azul claro (`--color-azul-bind-300`) |
| `--color-fondo`, `--color-superficie`, `--color-modal` | negros de marca | grises azulados |
| `--color-borde`, `--color-borde-fuerte` | | |
| `--color-texto`, `--color-texto-secundario`, `--color-texto-suave`, `--color-texto-tenue` | | |
| `--texto-cuerpo` / `--texto-control` | `md` / `base` | `sm` / `md` |
| `--alto-control` / `--alto-boton` / `--alto-boton-sm` / `--alto-fila` | 3 / 2.75 / 2.25 / 3.5rem | 2.5 / 2.25 / 2 / 3rem |
| `--padding-panel` | 1.5rem | 1.25rem |
| `--radio-tarjeta`, `--sombra-tarjeta`, `--tarjeta-fondo`, `--tarjeta-borde` | sólida, sin sombra | vidrio, con sombra |

**Tonos.** Los componentes que reciben `tono` ponen `data-tono` y leen `--tono` en su CSS. Valores: `neutro`, `acento`, `exito`, `advertencia`, `error`, `info`. Para traducir un estado de la API a un tono se usa `tonoDeEstado(dominio, id, texto)` de `src/utils/tonoDeEstado.js`.

## 3. Tokens

Todos están en `src/styles/tokens.css`. En los componentes se usan **solo** estos tokens.

| Escala | Tokens |
|---|---|
| Tamaño de texto | `--texto-2xs` 0.6875 · `--texto-xs` 0.75 · `--texto-sm` 0.8125 · `--texto-md` 0.875 · `--texto-base` 1 · `--texto-lg` 1.125 · `--texto-xl` 1.25 · `--texto-2xl` 1.5 · `--texto-3xl` 2 (rem) |
| Peso | `--peso-normal` 400 · `--peso-medio` 500 · `--peso-semi` 600 · `--peso-fuerte` 700 · `--peso-sobre-acento` (texto sobre un relleno de acento: 700 en el cliente, 600 en el admin) |
| Espaciado (`padding`, `margin`, `gap`) | `--esp-0-5` 0.125 · `--esp-1` 0.25 · `--esp-1-5` 0.375 · `--esp-2` 0.5 · `--esp-3` 0.75 · `--esp-4` 1 · `--esp-5` 1.25 · `--esp-6` 1.5 · `--esp-8` 2 · `--esp-10` 2.5 · `--esp-12` 3 (rem) |
| Radio | `--radio-xs` 0.25 · `--radio-sm` 0.375 · `--radio-md` 0.5 · `--radio-lg` 0.75 · `--radio-xl` 1 · `--radio-2xl` 1.25 (rem) · `--radio-pill` · `--radio-tarjeta` (según tema) |
| Sombra y foco | `--sombra-1` (apoyada) · `--sombra-2` (flotante) · `--sombra-3` (modal) · `--sombra-tarjeta` · `--anillo-foco` · `--anillo-error` |
| Capas (`z-index`) | `--z-dropdown` 100 · `--z-sticky` 200 · `--z-drawer` 900 · `--z-modal` 1000 · `--z-popover` 1100 · `--z-toast` 1200. Para apilar dentro de un componente se permiten 0 y 1 |
| Transiciones | `--dur-rapida` 0.15s · `--dur-media` 0.25s · `--ease-out` |
| Estados | `--color-exito`, `--color-advertencia`, `--color-error`, `--color-error-solido`, `--color-info` (cada uno con su `-rgb`) |
| Acento y texto | `--color-acento`, `--color-acento-rgb`, `--color-sobre-acento`, `--color-acento-texto`, `--color-secundario`, `--color-texto*` · `--color-monto` y `-rgb` (montos destacados: amarillo de marca en los dos temas) · `--color-pendiente` y `-rgb` (estado pendiente: amarillo en el cliente, ámbar en el admin) |
| Superficies | `--color-fondo`, `--color-superficie`, `--color-superficie-hover`, `--color-modal`, `--color-hundido` (fondo de un bloque hundido dentro de una tarjeta), `--color-velo` (fondo oscuro detrás de un `Drawer`), `--color-borde`, `--color-borde-fuerte` |
| Tarjeta, vidrio y tabla | `--tarjeta-fondo`, `--tarjeta-fondo-hover`, `--tarjeta-borde`, `--vidrio-*`, `--tabla-separador`, `--tabla-cabecera`, `--desenfoque-fijo` |
| Paletas categóricas | `--categoria-1` … `--categoria-16` (se asignan con `colorCategoria(clave)` de `src/utils/empresaAvatar.js`) · `--integracion-arca`, `-nosis`, `-lufe`, `-casfog`, `-sgrplus`, `-otra` (cada uno con su `-rgb`) · resaltado de sintaxis (visor JSON): `--sintaxis-clave`, `-texto`, `-numero`, `-booleano` |
| Medidas de control | `--alto-control`, `--alto-boton`, `--alto-boton-sm`, `--alto-fila`, `--padding-panel`, `--barra-acento`, `--ancho-lista-lateral` (columna de la lista lateral en Documentación, Terceros y CDAs del admin) |

Las transparencias se arman con la tripleta `-rgb`, por ejemplo `rgba(var(--color-acento-rgb), 0.12)`. Para bordes y brillos sutiles sobre fondo oscuro, `rgba(var(--overlay-rgb), alfa)`.

**Primitivas (no usar en componentes).** `src/index.css` define `--white`, `--white-muted`, `--text-muted`, `--border`, `--yellow`, `--color-amarillo-bind`, `--color-azul-bind-*`, `--bg-*`, `--carbon-black` y otras. Son la materia prima de `tokens.css`, pero no cambian con el tema: si un componente usa `--yellow`, en el admin queda amarillo. El código viejo todavía las usa y se van reemplazando al migrar cada archivo.

**Breakpoints** (en `@media` no se pueden usar variables):

| Corte | Uso |
|---|---|
| `36rem` (576px) | celular grande |
| `48rem` (768px) | tablet; corte principal de mobile a escritorio |
| `64rem` (1024px) | escritorio |
| `74rem` | escritorio ancho |
| `1440px` | full HD del admin |

Mobile-first: `min-width`. Para el rango inverso se usa el valor menos 0.01 (`max-width: 47.99rem`).

## 4. Base (`src/components/ui/`)

Todos se exportan desde `src/components/ui/index.js`, funcionan en los dos temas y no conocen la API ni el dominio.

### Acciones

**Button.** Botón con texto.
- `variant`: `primario` (por defecto) · `secundario` · `neutro` · `suave` · `peligro` · `advertencia`.
- `tamano`: `sm` · `md` (por defecto) · `lg`.
- Otras props: `icono`, `iconRight`, `isLoading`, `disabled`, `type`.
- Usarlo para cualquier acción con texto. Para una acción con solo un ícono, `BotonIcono`.

```jsx
<Button variant="secundario" tamano="sm" icono={<FiPlus />} onClick={agregar}>Agregar</Button>
```

**BotonIcono / BotonCerrar.** Botón cuadrado con un ícono.
- `etiqueta` es obligatoria: es el texto accesible.
- `variant`: `neutro` · `suave` · `fantasma`.
- `tamano`: `sm` · `md` · `lg`.
- Otras props: `tono`, `isLoading`, `isDone`, `atenuado` (se ve apagado pero sigue clickeable, por ejemplo cuando la acción explica por qué no está disponible).
- `BotonCerrar` es la cruz de los modales y paneles.

```jsx
<BotonIcono icono={<FiTrash2 />} etiqueta="Eliminar" tono="error" onClick={eliminar} />
```

**BotonVolver.** Enlace "Volver al paso anterior" de los wizards del cliente. Props: `onClick`, `texto`, `icon`.

### Campos

Los campos se integran con react-hook-form a través de `control` y `name`, o se controlan a mano con `value` y `onChange`. Todos aceptan `label`, `error` y `esValido`.

| Componente | Para qué | Props propias |
|---|---|---|
| `InputSimple` | texto, email, número, contraseña de login | `type`, `iconoInicio`, `adornoFinal`, `ayuda` (abre un `InfoTooltip`), `tamano` (`sm` compacto, para celdas de tabla; sin `label` lleva `aria-label` · `lg`), `mask`, `hideErrorSpace`, `sinIconos` |
| `InputMonto` | importes con moneda | `currency`, `locked`, `lockedMessage` |
| `MontoEnPalabras` | el importe escrito en letras, debajo de un `InputMonto` | `value` |
| `InputPasswordSeguro` | contraseña nueva, con medidor de fuerza | |
| `InputOtp` | código de verificación | `length` (6) |
| `SelectSimple` | lista de opciones (envuelve `react-select`) | `options`, `isSearchable`, `isCreatable`, `isLoading`, `compact`, `iconoInicio` |
| `SelectFechaSimple` | fecha (envuelve `react-day-picker`) | |
| `CampoBusqueda` | buscador de un listado, con botón para limpiar | `value`, `onLimpiar`, `placeholder` |
| `BuscadorCuit` | CUIT con botón de validar | `onValidar`, `isLoading`, `buttonText`, `inline` |
| `FiltroDesplegable` | filtro de una opción en una barra de filtros | `etiqueta`, `valor`, `opciones`, `onChange`, `valorPorDefecto` |
| `Switch` | encendido o apagado | `checked`, `onChange`, `tamano` (`sm` · `md` · `lg`), `label`, `etiqueta` (texto accesible; si no se pasa, se usa `label`. Obligatoria sin `label`, por ejemplo en una fila de tabla) |
| `CargaArchivos` | subir, ver y reemplazar archivos | `variant="fila"` o zona grande, `compact`, `file`, `onDrop`, `onView`, `onDownload`, `onDelete`, `isUploading`, `hasError`, `mensajeError`, `formatos` |

```jsx
<InputSimple control={control} name="email" label="Email" type="email" error={errors.email?.message} />
<SelectSimple control={control} name="provincia" label="Provincia" options={provincias} isSearchable />
```

### Estado y feedback

**Badge.** Etiqueta de estado.
- `tono`.
- `forma`: `pill` (por defecto) · `tag`.
- `tamano`: `sm` · `md`.
- Otras props: `punto` (agrega un punto delante), `icono`.

```jsx
<Badge tono={tonoDeEstado("solicitud", s.estadoid, s.estado)}>{s.estado}</Badge>
```

**PuntoEstado.** Punto de color sin texto, para estados en listas densas. Props: `tono`, `vivo` (halo fijo), `pulso` (halo que late, para un estado en vivo como la conexión), `cargando`. Lleva un texto accesible al lado o en un `title`.

**Aviso.** Mensaje dentro de la página.
- `tono` (`info` por defecto).
- `titulo`, `icon`.
- `layout`: `box` · `pill`.
- `role` (`alert` para los errores).

```jsx
<Aviso tono="advertencia" titulo="Falta documentación">Subí el estatuto para continuar.</Aviso>
```

**toast (sonner).** Confirmaciones y errores efímeros: `toast.success`, `toast.error`, `toast.info`, `toast.loading`. Toma los colores del tema desde `src/styles/toaster.css`. No reemplaza a `Aviso`: si el usuario necesita leerlo para seguir, va en la página.

**EstadoVacio.** Contenido vacío o sin resultados.
- Props: `icon`, `title`, `message`, `actionLabel` + `onAction`, `tono`, `borde`.
- `tamano`: `sm` · `md`.

```jsx
<EstadoVacio icon={<FiInbox />} title="Sin solicitudes" message="Cuando cargues una, aparece acá." />
```

**Skeleton.** Bloque gris animado con la forma del contenido que va a llegar. Props: `width`, `height`, `radius`.

**Spinner.**
- `tamano` con texto (`sm`, `md`) dibuja el aro chico, para botones y campos.
- `tamano` con número (48 por defecto) dibuja la flor de marca con ese tamaño en px.
- Otras props: `center`, `color`.

**LoadingScreen.** Pantalla de carga completa con la marca. Props: `title`, `message`, `absolute`, `variante` (`ensamble` · `orbita`; se elige sola si no se pasa).

**ProcesamientoModal.** Modal de un proceso de varios pasos (por ejemplo, enviar el legajo). Props: `pasos` (cada uno con su estado), `hasError`, `isSystemError`, `onRetry`.

**InfoTooltip.** Ícono "i" con texto de ayuda. Props: `texto`, `label` (texto accesible del ícono), `placement`, `tamano` (`sm` · `md`).

**BarraProgreso.** Hitos de un wizard del cliente. Props: `hitos`, `hitoActual`, `maxHitoAlcanzado`, `onStepClick`, `onVolver`.

### Contenedores

**Tarjeta.** Superficie con borde, radio y sombra del tema.
- `padding`: `ninguno` · `sm` · `md` · `lg`.
- Otras props: `acento` (un tono; pinta la barra lateral), `interactiva` (hover), `as`.

```jsx
<Tarjeta padding="lg" acento="exito">…</Tarjeta>
```

**BloqueSoloLectura.** Envuelve un formulario o una sección y, con `activo`, deshabilita todos sus campos y botones nativos de una vez (es un `fieldset` con `display: contents`, así que no cambia la maqueta: los hijos se acomodan como si no estuviera). Props: `activo`, `className`.

**Acordeon.** Sección que se expande. Props: `title`, `subtitle`, `status`, `defaultOpen` o controlado con `isOpen` + `onToggle`, `headerAction`.

**Modal.** Diálogo.
- Props: `isOpen`, `onClose`, `title`, `subtitle`, `icono`, `tono`, `maxWidth`, `preventClose`, `hideCloseButton`, `headerActions`, `headerExtra`, `allowOverflow`.
- `footer` lleva las acciones y queda fuera del área con scroll.
- El cuerpo expone su padding en `--modal-relleno-x` y `--modal-relleno-y` (cambian en celular). El contenido que llega hasta los bordes (cabecera o pie propios) sangra con `calc(-1 * var(--modal-relleno-x))`, nunca con un valor fijo.

```jsx
<Modal isOpen={abierto} onClose={cerrar} title="Editar cadena" footer={<Button onClick={guardar}>Guardar</Button>}>…</Modal>
```

**ConfirmacionModal.** Confirmación de una acción importante.
- Props: `titulo`, `mensaje`, `detalle`, `confirmText`, `cancelText`, `isLoading`, `preventClose`, `icono`.
- `tono`: `acento` · `peligro` · `advertencia`. Con `peligro` o `advertencia`, el botón de confirmar toma ese tono.

```jsx
<ConfirmacionModal isOpen={abierto} onClose={cerrar} onConfirm={borrar} tono="peligro" titulo="Eliminar CDA" mensaje="No se puede deshacer." />
```

**Drawer.** Panel lateral. Props: `isOpen`, `onClose`, `ancho` (`md` · `lg`), `etiqueta`, `enfoqueInicialRef`, `pausado`.

**Pestanas.** Pestañas o selector de segmentos.
- `opciones`: lista de `{ valor, etiqueta, icono?, deshabilitada?, accion? }`. `accion` (`{ icono, etiqueta, onClick, deshabilitada? }`) agrega un botón chico dentro de la opción, por ejemplo una cruz para quitarla; es un botón aparte, no cambia la opción elegida.
- `variante`: `segmentada` · `subrayada`.
- `modo`: `pestanas` (rol tablist) · `filtro` (rol radiogroup).
- `tamano`: `md` · `lg` (solo `segmentada`: mide 3rem, el alto de `CadenaSelectCard compacta`, para ponerlas lado a lado).
- Otras props: `llenar`, `sinLinea`, `idPanel`.

```jsx
<Pestanas etiqueta="Producto" valor={tab} onChange={setTab} opciones={[{ valor: "lineas", etiqueta: "Líneas" }, { valor: "cheques", etiqueta: "Cheques" }]} />
```

**Tabla / FilaTabla / AccionFila.** Listados del admin.
- `columnas`: lista de `{ titulo, ancho, alineacion, numerica, title, clave }`. `numerica` alinea a la derecha con cifras tabulares.
- `etiqueta`: texto accesible de la tabla.
- `barra`: contenido que va dentro de la caja, arriba de la cabecera (filtros, buscador, acciones de la tabla).
- Carga: `cargando` + `renderCargando(i)`, que dibuja `filasCargando` filas (6 por defecto) con la forma de las reales.
- Vacío: `mostrarVacio` + `vacio`.
- `FilaTabla` con `onClick` se vuelve clickeable y se activa con Enter o Espacio.
- `AccionFila` es el botón de acción de una fila (`icono`, `tono`); en mobile oculta el texto.

```jsx
<Tabla columnas={[{ titulo: "Nombre" }, { titulo: "Estado", ancho: "8rem" }]} cargando={cargando} mostrarVacio={!filas.length} vacio={<EstadoVacio title="Sin datos" />}>
  {filas.map((f) => <FilaTabla key={f.id}>…</FilaTabla>)}
</Tabla>
```

**ListaFilas / FilaLista.** Listados apilados, sobre todo del cliente. En mobile siempre es una lista plana con separadores; desde tablet la `variante` decide el contenedor.
- `ListaFilas` recibe `variante`: `plana` (sin contenedor) · `agrupada` (todas las filas en una tarjeta) · `tarjetas` (una tarjeta por fila), y `etiqueta` (texto accesible de la lista).
- `FilaLista` arma una grilla con las partes que recibe: `inicio`, `titulo`, `etiquetas`, `meta`, `lado`, `acciones`. `columnas` reemplaza la grilla de escritorio.
- `onClick` vuelve clickeable toda la fila (las `acciones` siguen funcionando aparte) y exige `etiqueta`, el texto accesible de la fila.
- `chevron`: `true` (por defecto si hay `onClick`) · `"escritorio"` (solo desde tablet) · `false`.
- `accionesDebajo`: en mobile, las acciones bajan a una segunda línea.
- `tono` define el color de acento de la fila; en `tarjetas` se ve como una barra lateral.

**Paginacion.** Props: `page`, `onPageChange`, `hasMoreData`, `totalItems`, `pageSize`, `itemLabel`.

### Global

- `src/styles/scroll.css`: barra de scroll de la página.
- `.scroll-visible` (en `index.css`): contenedores donde el scroll tiene que notarse siempre.

## 5. Negocio compartido (`features/shared`, `features/solicitudes`)

Componentes de dominio que usan las dos apps. Los que muestran algo distinto en el admin reciben `adminMode`. Dentro del legajo, las secciones de terceros y sus modales lo leen con `useLegajoAdmin()` (`src/context/legajoAdminContext.js`), que provee `SociosLegajo`; fuera de él vale `false`. El modo admin decide comportamiento y textos, nunca colores: esos salen del tema.

| Componente | Para qué |
|---|---|
| `DocumentosLegajo` | documentación del legajo y de sus terceros; en el admin, con `socioIdOverride` y `adminMode` |
| `SociosLegajo` | accionistas, representantes y apoderados del legajo |
| `SeccionUsuarios` / `FilaUsuarioEmpresa` | lista de usuarios de una empresa (pantalla Usuarios del cliente y pestaña del admin). `SeccionUsuarios`: `titulo`, `cantidad`, `resumen`, `cargando`. `FilaUsuarioEmpresa`: `usuario` (`email`, `rol`, `desde`, `esVos`), `invitacion`, `etiquetasExtra`, `acciones` |
| `EncabezadoLegajo` | encabezado de una pestaña del legajo: `icono` (componente de `react-icons`), `titulo`, `extra` (badges junto al título), `descripcion` y `accion` (pasa abajo a ancho completo en mobile) |
| `LegajoUniversalBar` | barra de estado del legajo con la acción que falta (`context`, `adminMode`; en el admin, `migracionVisible` y `migracionHabilitada` según el perfil) |
| `EstadoMigracionModal` / `MigracionExitosaModal` | estado y resultado de la migración a SGR+ |
| `RepresentanteModal` | alta y edición de un tercero; `RepresentanteLegalModal` y `ApoderadoModal` lo envuelven con el tipo de relación |
| `PerfilModal` | perfil de la empresa; abre `UbicacionModal`, `ContactoModal`, `FacturacionModal` y reutiliza `Paso2Datos` |
| `Paso2Datos` | datos de la empresa (onboarding y perfil) |
| `TarjetaSolicitud` / `FilaSolicitudHistorial` | una solicitud en tarjeta o en fila |
| `DetalleSolicitudModal` | detalle de una solicitud |
| `EstadoSolicitudPasos` | línea de pasos del estado de una solicitud (`orientacion`) |

## 6. Admin (`features/admin`)

| Componente | Para qué |
|---|---|
| `CadenaSelectCard` / `CadenaHeaderCard` | selector y cabecera de una cadena de valor (avatar con `colorCategoria`) |
| `FichaModal` | cabecera con avatar y datos para modales (no es un modal) |
| `CdaPanel` | tabla de los CDAs de una cadena en una pantalla: switch para activarlos, valor por cadena y cómo se combinan; el pie de guardado va al `contenedorPie` que le pasa la página |
| `CdaWorkbench` | crear y editar un CDA |
| `ReglaAsistente` | asistente para armar la expresión de una regla |
| `SolicitudPanel` | revisar, aceptar, rechazar o migrar una solicitud |
| `CertificadoPymeAdmin` | certificado PyME de un socio |
| `ActivarCadenaModal`, `EditarCadenaModal`, `FormularioCadena` | alta y edición de cadenas de valor |
| `CdaConfigModal`, `CriteriosAceptacionModal`, `RequisitosConfigModal`, `UsuariosRelacionadosModal` | configuración por cadena |
| `NotificarSocioModal`, `RechazarSolicitudModal`, `ActividadSocioModal`, `CuentaUsuarioModal` | acciones sobre socios, solicitudes y usuarios |
| `TipoDocumentoArchivoModal`, `TipoRelacionSocioModal`, `VariableParametrizacionModal` | catálogos de configuración |

### Permisos del admin (`components/guards/ConPermiso`)

Los permisos de cada administrador salen de su perfil de SGR+ (`GET api/seguridad/permisos`, hook `usePermisos` de `src/hooks/useSeguridad.js`). Cada control del catálogo (`src/seguridad/catalogoPermisos.json`) vale `Habilitado`, `Deshabilitado` u `Oculto`.

**ConPermiso.** Envuelve un botón, una solapa o una acción de fila.
- Props: `tarea` (usar las constantes `TAREAS` de `src/seguridad/permisos.js`), `control`, `siOculto` (qué mostrar si está oculto; por defecto nada).
- `Oculto` no renderiza nada; `Deshabilitado` le pasa `disabled` y un `title` al hijo.
- Con una función como hijo recibe `{ permiso, habilitado, deshabilitado }`, para los componentes que no aceptan `disabled`.

```jsx
<ConPermiso tarea={TAREAS.LineasCadena} control="btnNuevaLinea">
  <Button onClick={nuevaLinea}>Nueva línea</Button>
</ConPermiso>
```

Para pantallas enteras, `usePermisos().pantalla(tarea)` devuelve `soloLectura`, que se combina con `BloqueSoloLectura`; `accion(tarea, control, tareaDestino)` además oculta la acción si la pantalla a la que lleva está oculta.

En los componentes compartidos del legajo, los botones de terceros usan `ConPermisoTercero` (`features/shared/DocumentosLegajo/components/ConPermisoTercero`): en el admin aplica `WEB_EmpresaTerceros` y en la app cliente deja el botón como está.

Para una pantalla entera: `usePermisos().pantalla(TAREAS.X)` devuelve `{ visible, soloLectura }`. Un control nuevo se suma primero al JSON del catálogo.

## 7. Cliente (`features/cliente`, `features/cheques`, `layout/Client`)

| Componente | Para qué |
|---|---|
| `Navbar`, `Sidebar`, `VendorSidebar`, `HelpDrawer` | estructura de la app cliente |
| `PendientesEmpresa` | lista de pendientes de la empresa en la barra superior |
| `PanelDudas` | ayuda contextual |
| `Paso1Cuit`, `Paso3Simulador`, `Paso4Socios`, `Paso5Documentacion`, `Paso7Exito`, `Paso6Bolsa` | pasos de los wizards de onboarding y de alta de operación |
| `SocioTaskCard`, `DocumentosEmpresaModal` | piezas de los pasos 4 y 5 |
| `InvitarUsuarioModal` | invitar a un usuario a la empresa |
| `ConfirmacionBorradorModal`, `InformativoModal`, `AvisoBloqueoLegajoModal` | avisos propios del cliente |

## 8. Pendientes de la migración

Componentes duplicados o con API fuera de las reglas. Se resuelven de a uno, y cuando un archivo de la lista de legado se migra, se aprovecha para resolver los de este archivo.

| # | Qué | Dónde | Hacia |
|---|---|---|---|
| 1 | Pestañas armadas a mano | `DocumentosEmpresaModal`, `SociosLegajo`, `DocumentosLegajo` (`.subTab`), selector Editor/Vista previa de `Terminos` | `Pestanas` |
| 2 | Spinners con `@keyframes` propios | `CriteriosAceptacionModal`, `ModoOffline`, `EmpresaDetalle`, `ErrorServicio` | `Spinner` |
| 3 | Paneles inferiores con portal y fondo propios | `PendientesEmpresa`, `VendorSidebar` | `Drawer` (falta una prop de lado) |
| 4 | Checkbox armado a mano (no hay uno en la base) | `CdaWorkbench` (`.customCheckbox`, "comparar contra vacío") | un `Checkbox` nuevo en la base |
| 5 | Estados vacíos a mano (revisar: algunos son textos de un desplegable) | `CadenaSelectCard`, `ElegirEmpresa`, `VendorSidebar`, `DetalleSolicitudModal` | `EstadoVacio` |
| 6 | `.legajoAdmin` redefine primitivas (`--color-amarillo-bind`, `--yellow`, `--badge-amarillo-*`, `--bg-elevado`) para teñir de azul los descendientes que todavía las usan | `DocumentosLegajo`, `SociosLegajo` | se borra cuando `SociosLegajo` y `CargaArchivos` usen tokens |
| 7 | Prop `admin` para estilos | `CargaArchivos` | el tema (`.admin-theme` ya alcanza a los portales) |
| 8 | `variant="warning"` (nombre de color, en inglés) | `InformativoModal` | `tono="advertencia"` |

**Valores sueltos (lista de legado de Stylelint).** Orden de migración: `Sidebar`, `ModoOffline`, `PendientesEmpresa` y `Terminos`. El resto se migra cuando se toca cada archivo por otro motivo.

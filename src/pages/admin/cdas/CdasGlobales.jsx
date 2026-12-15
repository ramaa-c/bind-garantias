import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useObtenerTodosCdas } from "../../../hooks/useCda";
import { useObtenerCdaIdsPorPantalla } from "../../../hooks/useCadenaValor";
import { esCdaActivoEstricto, getCdaId, getCdaProp } from "../../../utils/cdaUtils";
import { TODAS_PANTALLAS_CDA_GLOBAL } from "../../../utils/pantallasCda";
import { Button } from "../../../components/ui/Button/Button";
import { Skeleton } from "../../../components/ui/Skeleton/Skeleton";
import { Paginacion } from "../../../components/ui/Paginacion/Paginacion";
import { FiPlus, FiChevronRight, FiInbox } from "react-icons/fi";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { useFilasPorPagina } from "../../../hooks/useFilasPorPagina";
import styles from "./CdasGlobales.module.css";
import l from "../../../components/features/admin/ListadoAdmin/ListadoAdmin.module.css";
import { Badge } from "../../../components/ui/Badge/Badge";
import { CampoBusqueda } from "../../../components/ui/CampoBusqueda/CampoBusqueda";
import { Pestanas } from "../../../components/ui/Pestanas/Pestanas";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { Tabla, FilaTabla } from "../../../components/ui/Tabla/Tabla";
import { usePermisos } from "../../../hooks/useSeguridad";
import { TAREAS, OCULTO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";

// Mismo criterio que Empresas.jsx: con el alto de fila blindado a una sola
// línea (table-layout:fixed + truncado con elipsis + tope de 2 badges de
// pantalla, ver CdasGlobales.module.css/el render de la tabla más abajo),
// el alto por fila es predecible y entra en 8 sin desbordar el punto más
// ajustado de Rango 1 - por eso .tableCard ya no necesita su propio scroll
// interno de emergencia (ver el mismo comentario en
// CdasGlobales.module.css).
const ELEMENTOS_POR_PAGINA = 8;

const ETIQUETA_CORTA_PANTALLA = {
  PANTALLA_INGRESO_CUIT: "CUIT",
  PANTALLA_SOCIOS: "Socios",
  PANTALLA_LINEAS: "Alta de línea",
};

// Colores distintivos por integración, usados como badges en el listado
const INTEGRACION_PREFIXES = {
  ARCA: "afip.",
  CASFOG: "casfog.",
  LUFE: "lufe.",
  NOSIS: "nosis.",
  SGRPLUS: "sgrplus."
};

const INTEGRACION_COLORS = {
  ARCA: { bg: "rgba(var(--integracion-arca-rgb), 0.12)", color: "var(--integracion-arca)", border: "rgba(var(--integracion-arca-rgb), 0.35)" },
  NOSIS: { bg: "rgba(var(--integracion-nosis-rgb), 0.12)", color: "var(--integracion-nosis)", border: "rgba(var(--integracion-nosis-rgb), 0.35)" },
  LUFE: { bg: "rgba(var(--integracion-lufe-rgb), 0.12)", color: "var(--integracion-lufe)", border: "rgba(var(--integracion-lufe-rgb), 0.35)" },
  CASFOG: { bg: "rgba(var(--integracion-casfog-rgb), 0.12)", color: "var(--integracion-casfog)", border: "rgba(var(--integracion-casfog-rgb), 0.35)" },
  SGRPLUS: { bg: "rgba(var(--integracion-sgrplus-rgb), 0.12)", color: "var(--integracion-sgrplus)", border: "rgba(var(--integracion-sgrplus-rgb), 0.35)" },
};
const INTEGRACION_COLOR_DEFAULT = { bg: "rgba(var(--integracion-otra-rgb), 0.12)", color: "var(--integracion-otra)", border: "rgba(var(--integracion-otra-rgb), 0.3)" };

const detectarIntegracion = (expr) => {
  const e = (expr || "").toLowerCase();
  const found = Object.entries(INTEGRACION_PREFIXES).find(([, prefix]) => e.startsWith(prefix.toLowerCase()));
  return found ? found[0] : "";
};

const CdaRowSkeleton = () => (
  <tr>
    <td>
      <Skeleton height="0.85rem" width="65%" style={{ marginBottom: "0.4rem" }} />
      <Skeleton height="0.65rem" width="35%" />
    </td>
    <td><Skeleton height="1.2rem" width="70px" radius="pill" /></td>
    <td><Skeleton height="0.8rem" width="85%" /></td>
    <td><Skeleton height="0.8rem" width="70%" /></td>
    <td style={{ textAlign: "center" }}><Skeleton height="1.2rem" width="36px" radius="pill" style={{ margin: "0 auto" }} /></td>
    <td></td>
  </tr>
);

// Listado de Criterios de Aceptación Globales - el alta/edición vive en su
// propia ruta (CdaFormPage.jsx, /admin/cdas/nuevo o /admin/cdas/:cdaId) en
// vez de alternar como una segunda "vista" acá mismo: antes las dos
// convivían en un solo componente con un estado "vista" (lista/formulario),
// lo que obligaba a que esta pantalla y el workbench (con necesidades de
// layout muy distintas) compartieran el mismo layout en runtime. Con rutas
// separadas cada una tiene su propio ciclo de vida y layout, sin tener que
// coordinar nada entre sí; de paso, el alta/edición queda con URL propia
// (compartible, con "atrás" del navegador funcionando como se espera).
export default function CdasGlobales() {
  // Defensa en profundidad: ver useBloqueoAdminRestringido.
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const navigate = useNavigate();
  const { permiso, accion } = usePermisos();
  const permisoNuevo = accion(TAREAS.CdasGlobales, "btnNuevoCda", TAREAS.CdaForm);
  const permisoEditar = accion(TAREAS.CdasGlobales, "grdCdas.Editar", TAREAS.CdaForm);
  const grillaVisible = permiso(TAREAS.CdasGlobales, "grdCdas") !== OCULTO;
  const { data: cdasConsultados, isLoading: cargandoLista } = useObtenerTodosCdas();
  const todosCdasData = verificando ? undefined : cdasConsultados;
  const isLoadingLista = cargandoLista || verificando;
  const [searchTerm, setSearchTerm] = useState("");
  const [pantallaFiltro, setPantallaFiltro] = useState("TODAS");
  const [pagina, setPagina] = useState(1);
  const contenedorRef = useRef(null);
  const listaRef = useRef(null);
  const filasPorPagina = useFilasPorPagina(contenedorRef, listaRef, {
    porDefecto: ELEMENTOS_POR_PAGINA,
  });


  // A diferencia de esCdaActivo (que tolera "" para no romper la vinculación
  // de CDAs migrados que ya estaban linkeados), esta lista es estricta:
  // solo se muestran los CDA con Activo="1" explícito. Uno en "0" o vacío
  // (dato migrado sin completar) no aparece. Mismo criterio que CdaPanel.
  const todosCdasList = (Array.isArray(todosCdasData) ? todosCdasData : todosCdasData?.items || todosCdasData?.data || []).filter(esCdaActivoEstricto);

  // Un CDA no tiene campo de "pantalla" propio (confirmado contra swagger):
  // la única señal real de "a qué pantalla pertenece" es estar vinculado a
  // su GrupoCda en alguna cadena. Se pide una vez por pantalla (3 llamadas,
  // cacheadas independientemente) y se arma un mapa cdaId -> pantallas[]
  // para poder mostrar el badge en la tabla y filtrar el listado - así el
  // admin ve de un vistazo qué CDAs ya existen para cada pantalla antes de
  // crear uno nuevo, en vez de terminar con dos CDAs equivalentes.
  const { data: idsPantalla0 } = useObtenerCdaIdsPorPantalla(TODAS_PANTALLAS_CDA_GLOBAL[0].value);
  const { data: idsPantalla1 } = useObtenerCdaIdsPorPantalla(TODAS_PANTALLAS_CDA_GLOBAL[1].value);
  const { data: idsPantalla2 } = useObtenerCdaIdsPorPantalla(TODAS_PANTALLAS_CDA_GLOBAL[2].value);
  const idsPorPantalla = [idsPantalla0, idsPantalla1, idsPantalla2];

  const pantallasDeCda = (cdaId) =>
    TODAS_PANTALLAS_CDA_GLOBAL.filter((_, i) => (idsPorPantalla[i] || []).includes(Number(cdaId)));

  const coincideBusqueda = (c) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      String(getCdaProp(c, "descripcion")).toLowerCase().includes(term) ||
      String(getCdaProp(c, "expresion")).toLowerCase().includes(term)
    );
  };
  const enPantalla = (c, pantalla) =>
    pantalla === "TODAS" || pantallasDeCda(getCdaId(c)).some((p) => p.value === pantalla);

  const cdasBuscados = todosCdasList.filter(coincideBusqueda);
  const cdasFiltrados = cdasBuscados.filter((c) => enPantalla(c, pantallaFiltro));
  const cantidadEnPantalla = (pantalla) => cdasBuscados.filter((c) => enPantalla(c, pantalla)).length;

  const totalPaginas = Math.max(1, Math.ceil(cdasFiltrados.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const cdasPagina = cdasFiltrados.slice(
    (paginaActual - 1) * filasPorPagina,
    paginaActual * filasPorPagina
  );

  const handleBusqueda = (value) => {
    setSearchTerm(value);
    setPagina(1);
  };

  const handlePantallaFiltro = (value) => {
    setPantallaFiltro(value);
    setPagina(1);
  };

  const hayFiltrosActivos = !!searchTerm.trim() || pantallaFiltro !== "TODAS";

  if (bloqueado) return null;

  return (
    <div className={styles.container} ref={contenedorRef}>
      <div className={l.encabezado}>
        <h1>Criterios de aceptación globales</h1>
        {!isLoadingLista && (
          <span className={l.resumen}>
            {cdasFiltrados.length === todosCdasList.length
              ? `${todosCdasList.length} criterios`
              : `${cdasFiltrados.length} de ${todosCdasList.length} criterios`}
          </span>
        )}
        {permisoNuevo.visible && (
          <Button
            type="button"
            variant="primario"
            tamano="md"
            onClick={() => navigate("/admin/cdas/nuevo")}
            className={l.accionPrincipal}
            disabled={!permisoNuevo.habilitado}
            title={permisoNuevo.habilitado ? undefined : TEXTO_SIN_PERMISO}
          >
            <FiPlus /> Nuevo CDA
          </Button>
        )}
      </div>

      <div className={l.filtros}>
        <CampoBusqueda
          className={l.buscador}
          placeholder="Buscar por descripción o expresión"
          value={searchTerm}
          onChange={(e) => handleBusqueda(e.target.value)}
          aria-label="Buscar por descripción o expresión"
          onLimpiar={() => handleBusqueda("")}
        />
        <Pestanas
          modo="filtro"
          etiqueta="Pantalla"
          className={l.segmentado}
          valor={pantallaFiltro}
          onChange={handlePantallaFiltro}
          opciones={[{ value: "TODAS", label: "Todas" }, ...TODAS_PANTALLAS_CDA_GLOBAL].map((p) => ({
            valor: p.value,
            etiqueta: p.value === "TODAS" ? p.label : ETIQUETA_CORTA_PANTALLA[p.value] || p.label,
            contador: isLoadingLista ? "–" : cantidadEnPantalla(p.value),
          }))}
        />
        {hayFiltrosActivos && (
          <button
            type="button"
            className={l.limpiar}
            onClick={() => {
              handleBusqueda("");
              handlePantallaFiltro("TODAS");
            }}
          >
            Limpiar
          </button>
        )}
      </div>

      {!grillaVisible ? (
        <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada la grilla de criterios." />
      ) : (
        <>
        <Tabla
          ref={listaRef}
          tablaClassName={styles.table}
          columnas={[
            { titulo: "Descripción", ancho: "21%" },
            { titulo: "Integración", ancho: "8rem" },
            { titulo: "Pantallas", ancho: "20%" },
            { titulo: "Expresión", ancho: "17%" },
            { titulo: "Mensaje de Rechazo", ancho: "17%" },
            { titulo: "Default", alineacion: "center", ancho: "6.5rem", title: "Vinculación default" },
            { ancho: "2.5rem" },
          ]}
          cargando={isLoadingLista}
          filasCargando={6}
          renderCargando={(i) => <CdaRowSkeleton key={i} />}
          mostrarVacio={cdasFiltrados.length === 0}
          vacio={
            <EstadoVacio
              icon={FiInbox}
              borde={false}
              message={
                todosCdasList.length === 0
                  ? "No hay criterios de aceptación cargados todavía."
                  : "Ningún criterio coincide con los filtros."
              }
            />
          }
        >
          {cdasPagina.map((cda) => {
            const id = getCdaId(cda);
            const defaultCv = String(getCdaProp(cda, "vinculadefaultcv"));
            const esDefault = defaultCv === "1" || defaultCv.toUpperCase() === "S";
            const integ = detectarIntegracion(getCdaProp(cda, "expresion"));
            const integColor = INTEGRACION_COLORS[integ] || INTEGRACION_COLOR_DEFAULT;
            const pantallasCda = pantallasDeCda(id);
            const descripcion = getCdaProp(cda, "descripcion") || "-";
            const expresion = getCdaProp(cda, "expresion") || "-";
            const mensajeRechazo = getCdaProp(cda, "mensajerechazo") || "-";
            const pantallasVisibles = pantallasCda.slice(0, 2);
            const pantallasOcultas = pantallasCda.slice(2);
            return (
              <FilaTabla
                key={id}
                data-fila
                className={permisoEditar.habilitado ? styles.clickableRow : undefined}
                onClick={permisoEditar.habilitado ? () => navigate(`/admin/cdas/${id}`) : undefined}
              >
                <td className={styles.truncateCell}>
                  <strong title={descripcion}>{descripcion}</strong>
                  <span className={styles.rowIdTag}>ID #{id}</span>
                </td>
                <td>
                  <span
                    className={styles.integracionBadge}
                    style={{ background: integColor.bg, color: integColor.color, borderColor: integColor.border }}
                  >
                    {integ || "—"}
                  </span>
                </td>
                <td data-label="Pantallas">
                  {pantallasCda.length === 0 ? (
                    <span className={styles.pantallaBadgeVacio}>Sin vincular</span>
                  ) : (
                    <div className={styles.pantallaBadgeGroup}>
                      {pantallasVisibles.map((p, i) => (
                        <span
                          key={p.value}
                          className={`${styles.pantallaBadge} ${i > 0 ? styles.soloAncho : ""}`}
                          title={p.label}
                        >
                          {ETIQUETA_CORTA_PANTALLA[p.value] || p.label}
                        </span>
                      ))}
                      {pantallasOcultas.length > 0 && (
                        <span
                          className={`${styles.pantallaBadgeMore} ${styles.soloAncho}`}
                          title={pantallasOcultas.map((p) => p.label).join(", ")}
                        >
                          +{pantallasOcultas.length}
                        </span>
                      )}
                      {pantallasCda.length > 1 && (
                        <span
                          className={`${styles.pantallaBadgeMore} ${styles.soloAngosto}`}
                          title={pantallasCda.slice(1).map((p) => p.label).join(", ")}
                        >
                          +{pantallasCda.length - 1}
                        </span>
                      )}
                    </div>
                  )}
                </td>
                <td className={styles.truncateCell} data-label="Expresión">
                  <code className={styles.tableCode} title={expresion}>{expresion}</code>
                </td>
                <td className={styles.truncateCell} data-label="Rechazo">
                  <span title={mensajeRechazo}>{mensajeRechazo}</span>
                </td>
                <td style={{ textAlign: "center" }} data-label="Vinculación default">
                  <Badge tono={esDefault ? "exito" : "neutro"}>{esDefault ? "Sí" : "No"}</Badge>
                </td>
                <td style={{ textAlign: "center" }}>
                  {permisoEditar.habilitado && <FiChevronRight className={styles.rowChevron} />}
                </td>
              </FilaTabla>
            );
          })}
        </Tabla>

        {!isLoadingLista && cdasFiltrados.length > 0 && (
          <Paginacion
            page={paginaActual}
            onPageChange={setPagina}
            hasMoreData={paginaActual < totalPaginas}
            isLoading={isLoadingLista}
            knownEndPage={totalPaginas}
            totalItems={cdasFiltrados.length}
            pageSize={filasPorPagina}
            itemLabel="criterios"
          />
        )}
        </>
      )}
    </div>
  );
}

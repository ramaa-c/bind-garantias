import React, { useState } from "react";
import { FiPlus, FiEdit2, FiList, FiUsers, FiShield, FiInbox } from "react-icons/fi";
import styles from "./CadenasValor.module.css";
import l from "../../../components/features/admin/ListadoAdmin/ListadoAdmin.module.css";
import { useObtenerTodasWebConEstado, useActualizarCadenaValor } from "../../../hooks/useCadenaValor";
import { cadenaValorService } from "../../../services/cadenaValorService";
import { lineaService } from "../../../services/lineaService";
import { useTipoCanalComercializacion, useEquipoComercial } from "../../../hooks/useCatalogos";
import { Spinner, Button, Skeleton, Switch, FiltroDesplegable } from "../../../components/ui";
import { Paginacion } from "../../../components/ui/Paginacion/Paginacion";
import {
  ActivarCadenaModal,
  EditarCadenaModal,
  UsuariosRelacionadosModal,
  RequisitosConfigModal,
  CdaConfigModal,
} from "../../../components/features";
import { toast } from "sonner";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { mensajeNegocio } from "../../../utils/mensajesError";
import { obtenerInicialesEmpresa, obtenerVarianteAvatarEmpresa } from "../../../utils/empresaAvatar";
import { CampoBusqueda } from "../../../components/ui/CampoBusqueda/CampoBusqueda";
import { Pestanas } from "../../../components/ui/Pestanas/Pestanas";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { usePermisos } from "../../../hooks/useSeguridad";
import { CONTROL_PANTALLA, HABILITADO, OCULTO, TAREAS, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";

// Mismo criterio que Empresas.jsx/CdasGlobales.jsx: con el alto de fila
// blindado a una sola línea (table-layout:fixed + truncado, ver
// CadenasValor.module.css/el render de la tabla más abajo), 8 es el mismo
// tamaño de página ya probado en el resto del panel. Hoy hay pocas cadenas
// (no se nota), pero paginar desde ahora evita que el día que haya muchas
// la tabla vuelva a crecer sin límite.
const ELEMENTOS_POR_PAGINA = 8;

const avisarSiNoTieneLineasActivas = async (cadena) => {
  try {
    const lineas = await lineaService.obtenerLimitesCadenaValor(cadena.cadenavalorid);
    const lista = Array.isArray(lineas) ? lineas : [];
    const tieneLineasOperables = lista.some(
      (l) => String(l.activa) === "1" && String(l.aptanuevalinea) === "1",
    );
    if (!tieneLineasOperables) {
      toast.warning(`La cadena "${cadena.denominacion}" no tiene líneas activas`, {
        description: "Los clientes no van a poder crear solicitudes hasta que actives al menos una línea.",
      });
    }
  } catch (err) {
    console.error(`Error al verificar las líneas de la cadena ${cadena.cadenavalorid}:`, err);
  }
};

// Mientras carga la lista se muestran filas fantasma con la misma forma que
// las reales (el header, buscador y tabla quedan visibles al instante), en
// vez de un spinner de página completa. Mismo patrón que Empresas/CdasGlobales.
const CadenaRowSkeleton = () => (
  <div className={styles.fila}>
    <div className={styles.celdaCadena}>
      <Skeleton width="2.4rem" height="2.4rem" radius="0.65rem" />
      <div style={{ flex: 1 }}>
        <Skeleton width="60%" height="0.9rem" />
        <Skeleton width="40%" height="0.65rem" style={{ marginTop: "0.4rem" }} />
      </div>
    </div>
    <div className={styles.celdaCanal}>
      <Skeleton width="70%" height="0.8rem" />
      <Skeleton width="50%" height="0.65rem" style={{ marginTop: "0.35rem" }} />
    </div>
    <div className={styles.acciones}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} width="5rem" height="1.9rem" radius="0.5rem" />
      ))}
    </div>
    <div className={styles.celdaActiva}>
      <Skeleton width="2.4rem" height="1.3rem" radius="pill" />
    </div>
  </div>
);

const ESTADOS_FILTRO = [
  { value: "todas", label: "Todas" },
  { value: "activas", label: "Activas" },
  { value: "inactivas", label: "Inactivas" },
];

const OPCION_TODOS = { value: "todos", label: "Todos" };

const ACCIONES = [
  {
    tipo: "edit",
    texto: "Editar",
    titulo: "Editar los datos de la cadena",
    icono: <FiEdit2 aria-hidden="true" />,
    control: "grdCadenas.Editar",
    tareaModal: TAREAS.EditarCadena,
  },
  {
    tipo: "users",
    texto: "Usuarios",
    titulo: "Usuarios autorizados de la cadena",
    icono: <FiUsers aria-hidden="true" />,
    control: "grdCadenas.Usuarios",
    tareaModal: TAREAS.UsuariosCadena,
  },
  {
    tipo: "requisitos",
    texto: "Requisitos",
    titulo: "Requisitos por tipo de persona",
    icono: <FiList aria-hidden="true" />,
    control: "grdCadenas.Requisitos",
    tareaModal: TAREAS.RequisitosCadena,
  },
  {
    tipo: "cda",
    texto: "CDA",
    titulo: "Criterios de aceptación activos",
    icono: <FiShield aria-hidden="true" />,
    control: "grdCadenas.CDA",
    tareaModal: TAREAS.CdaConfigCadena,
  },
];

export default function CadenasValor() {
  // Defensa en profundidad: ver useBloqueoAdminRestringido.
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const { accion, permiso } = usePermisos();
  const permisoActivar = accion(TAREAS.CadenasValor, "btnActivarCadena", TAREAS.ActivarCadena);
  const puedeActivarCadena =
    permisoActivar.habilitado &&
    permiso(TAREAS.ActivarCadena, CONTROL_PANTALLA) === HABILITADO &&
    permiso(TAREAS.ActivarCadena, "btnActivar") === HABILITADO;
  const permisoSwitchActiva = accion(TAREAS.CadenasValor, "grdCadenas.Activa");
  const grillaVisible = permiso(TAREAS.CadenasValor, "grdCadenas") !== OCULTO;
  const [searchTerm, setSearchTerm] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("todas");
  const [canalFiltro, setCanalFiltro] = useState(OPCION_TODOS.value);
  const [equipoFiltro, setEquipoFiltro] = useState(OPCION_TODOS.value);
  const [pagina, setPagina] = useState(1);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState(null);
  const [activeItem, setActiveItem] = useState(null);

  // Local state for optimistic status toggle and loading
  const [toggledStates, setToggledStates] = useState({});
  const [updatingIds, setUpdatingIds] = useState(new Set());

  // Queries
  const {
    data: cadenasConsultadas,
    isLoading: cargandoCadenas,
    refetch: refetchActive,
  } = useObtenerTodasWebConEstado();
  const activeCadenas = verificando ? undefined : cadenasConsultadas;
  const isLoadingActive = cargandoCadenas || verificando;

  const { data: canalesData } = useTipoCanalComercializacion();
  const { data: equiposData } = useEquipoComercial();
  const actualizarMutation = useActualizarCadenaValor();

  // Normalize Catalog Options
  const canalesOpciones = canalesData?.opciones || [];
  const equiposOpciones = equiposData?.opciones || [];

  const activeList = activeCadenas || [];

  // Interruptor manual "Activa" de la tabla web: además de estar Aprobada y
  // vigente en CORE, el admin puede optar por apagar una cadena igual.
  // Solo interactuable cuando CORE la habilita (aprobadaVigente).
  const handleToggleActiva = async (item) => {
    const currentActive = String(item.activa || "1");
    const nuevoEstado = currentActive === "0" ? "1" : "0";

    // Optimistically toggle state in UI immediately
    setToggledStates(prev => ({
      ...prev,
      [item.cadenavalorid]: nuevoEstado
    }));
    setUpdatingIds(prev => {
      const next = new Set(prev);
      next.add(item.cadenavalorid);
      return next;
    });

    let coreMontoMaximo = 100;
    if (item.montomaximo == null) {
      try {
        const coreChain = await cadenaValorService.obtenerPorId(item.cadenavalorid);
        const parseMonto = (obj) => {
          if (!obj) return 0;
          const key = Object.keys(obj).find(
            (k) =>
              k.toLowerCase() === "montomaximocv" ||
              k.toLowerCase() === "montomaximo" ||
              k.toLowerCase() === "tope" ||
              k.toLowerCase() === "monto_maximo"
          );
          return parseFloat(obj[key] || 0);
        };
        coreMontoMaximo = parseMonto(coreChain);
      } catch (err) {
        console.error(`Error al obtener cadena central ${item.cadenavalorid}:`, err);
      }
    }

    const payload = {
      cadenavalorid: Number(item.cadenavalorid),
      denominacion: item.denominacion,
      referencia: item.referencia || "",
      logo: item.logo || "",
      tipocanalcomercializacionid: Number(item.tipocanalcomercializacionid),
      equipocomercialid: Number(item.equipocomercialid),
      montomaximo: item.montomaximo != null ? Number(item.montomaximo) : coreMontoMaximo,
      porcentajemaximo: item.porcentajemaximo != null ? Number(item.porcentajemaximo) : 100,
      activa: nuevoEstado
    };

    actualizarMutation.mutate(payload, {
      onSuccess: () => {
        toast.success(
          nuevoEstado === "1"
            ? `Cadena "${item.denominacion}" activada.`
            : `Cadena "${item.denominacion}" desactivada.`
        );
        if (nuevoEstado === "1") avisarSiNoTieneLineasActivas(item);
        setToggledStates(prev => {
          const next = { ...prev };
          delete next[item.cadenavalorid];
          return next;
        });
        setUpdatingIds(prev => {
          const next = new Set(prev);
          next.delete(item.cadenavalorid);
          return next;
        });
        refetchActive();
      },
      onError: (err) => {
        console.error("Error al cambiar estado de la cadena:", err);
        toast.error("Ocurrió un error al cambiar el estado de la cadena de valor", { description: mensajeNegocio(err, "") });
        setToggledStates(prev => {
          const next = { ...prev };
          delete next[item.cadenavalorid];
          return next;
        });
        setUpdatingIds(prev => {
          const next = new Set(prev);
          next.delete(item.cadenavalorid);
          return next;
        });
      }
    });
  };

  // Helper to map catalog label
  const getCatalogLabel = (catalogOptions, value) => {
    if (value === undefined || value === null || value === "") return "-";
    const option = catalogOptions.find((opt) => opt.value === String(value));
    return option ? option.label : `ID: ${value}`;
  };

  // Helper to format image source for Base64 or URL
  const getLogoSrc = (logo) => {
    if (!logo) return "";
    if (logo.startsWith("data:") || logo.startsWith("http")) return logo;
    return `data:image/png;base64,${logo}`;
  };

  // Open Modals
  const handleActionClick = (item, type) => {
    setActiveItem(item);
    setModalType(type);
    setIsModalOpen(true);
  };

  const handleOpenActivarModal = () => {
    setModalType("activar");
    setIsModalOpen(true);
  };

  const estadoDe = (item) => {
    const manual =
      toggledStates[item.cadenavalorid] !== undefined
        ? toggledStates[item.cadenavalorid]
        : String(item.activa ?? "1");
    const isManualOff = manual === "0";
    return { isManualOff, isInactive: !item.aprobadaVigente || isManualOff };
  };

  const termino = searchTerm.toLowerCase();
  const coincideBusquedaYCatalogos = (c) =>
    (c.denominacion?.toLowerCase().includes(termino) || c.referencia?.toLowerCase().includes(termino)) &&
    (canalFiltro === OPCION_TODOS.value || String(c.tipocanalcomercializacionid) === canalFiltro) &&
    (equipoFiltro === OPCION_TODOS.value || String(c.equipocomercialid) === equipoFiltro);

  const baseFiltrada = activeList.filter(coincideBusquedaYCatalogos);
  const cantidadPorEstado = {
    todas: baseFiltrada.length,
    activas: baseFiltrada.filter((c) => !estadoDe(c).isInactive).length,
    inactivas: baseFiltrada.filter((c) => estadoDe(c).isInactive).length,
  };
  const filteredCadenas = baseFiltrada.filter((c) =>
    estadoFiltro === "todas" ? true : estadoDe(c).isInactive === (estadoFiltro === "inactivas"),
  );

  const totalPaginas = Math.max(1, Math.ceil(filteredCadenas.length / ELEMENTOS_POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const cadenasPagina = filteredCadenas.slice(
    (paginaActual - 1) * ELEMENTOS_POR_PAGINA,
    paginaActual * ELEMENTOS_POR_PAGINA
  );

  const conReinicioDePagina = (setter) => (valor) => {
    setter(valor);
    setPagina(1);
  };
  const handleBusqueda = conReinicioDePagina(setSearchTerm);

  const hayFiltrosActivos =
    !!searchTerm ||
    estadoFiltro !== "todas" ||
    canalFiltro !== OPCION_TODOS.value ||
    equipoFiltro !== OPCION_TODOS.value;

  const limpiarFiltros = () => {
    setSearchTerm("");
    setEstadoFiltro("todas");
    setCanalFiltro(OPCION_TODOS.value);
    setEquipoFiltro(OPCION_TODOS.value);
    setPagina(1);
  };

  if (bloqueado) return null;

  return (
    <div className={styles.container}>
      <div className={l.encabezado}>
        <h1>Cadenas de valor</h1>
        {!isLoadingActive && (
          <span className={`${l.resumen} ${styles.headerResumen}`}>
            {filteredCadenas.length === activeList.length
              ? `${activeList.length} cadenas`
              : `${filteredCadenas.length} de ${activeList.length} cadenas`}
          </span>
        )}
        {permisoActivar.visible && (
          <Button
            type="button"
            variant="primario"
            tamano="md"
            onClick={handleOpenActivarModal}
            className={l.accionPrincipal}
            aria-label="Activar cadena"
            disabled={!puedeActivarCadena}
            title={puedeActivarCadena ? undefined : TEXTO_SIN_PERMISO}
          >
            <FiPlus /> <span className={styles.textoBoton}>Activar cadena</span>
          </Button>
        )}
      </div>

      <div className={l.filtros}>
        <CampoBusqueda
          className={l.buscador}
          placeholder="Buscar por denominación o referencia"
          value={searchTerm}
          onChange={(e) => handleBusqueda(e.target.value)}
          aria-label="Buscar por denominación o referencia"
          onLimpiar={() => handleBusqueda("")}
        />
        <Pestanas
          modo="filtro"
          etiqueta="Estado"
          className={l.segmentado}
          valor={estadoFiltro}
          onChange={conReinicioDePagina(setEstadoFiltro)}
          opciones={ESTADOS_FILTRO.map(({ value, label }) => ({
            valor: value,
            etiqueta: label,
            contador: isLoadingActive ? "–" : cantidadPorEstado[value],
          }))}
        />
        <FiltroDesplegable
          etiqueta="Canal"
          valor={canalFiltro}
          opciones={[OPCION_TODOS, ...canalesOpciones]}
          onChange={conReinicioDePagina(setCanalFiltro)}
          valorPorDefecto={OPCION_TODOS.value}
        />
        <FiltroDesplegable
          etiqueta="Equipo"
          valor={equipoFiltro}
          opciones={[OPCION_TODOS, ...equiposOpciones]}
          onChange={conReinicioDePagina(setEquipoFiltro)}
          valorPorDefecto={OPCION_TODOS.value}
        />
        {hayFiltrosActivos && (
          <button type="button" className={l.limpiar} onClick={limpiarFiltros}>
            Limpiar
          </button>
        )}
      </div>

      <div className={styles.tabla}>
        <div className={`${styles.fila} ${styles.cabecera}`} aria-hidden="true">
          <span>Cadena</span>
          <span>Canal · Equipo</span>
          <span className={styles.cabeceraDerecha}>Configuración</span>
          <span className={styles.cabeceraCentro}>Activa</span>
        </div>

        {isLoadingActive && Array.from({ length: 6 }).map((_, i) => <CadenaRowSkeleton key={i} />)}

        {!isLoadingActive &&
          grillaVisible &&
          cadenasPagina.map((item) => {
            const puedeActivarse = item.aprobadaVigente;
            const { isManualOff, isInactive } = estadoDe(item);
            const isUpdating = updatingIds.has(item.cadenavalorid);

            return (
              <div key={item.cadenavalorid} className={`${styles.fila} ${isInactive ? styles.filaInactiva : ""}`}>
                <div className={styles.celdaCadena}>
                  {item.logo ? (
                    <img src={getLogoSrc(item.logo)} alt="" className={styles.logo} />
                  ) : (
                    <span
                      className={`${styles.logo} ${styles.logoIniciales} ${styles[`avatar_${obtenerVarianteAvatarEmpresa(item.denominacion)}`]}`}
                      aria-hidden="true"
                    >
                      {obtenerInicialesEmpresa(item.denominacion || "")}
                    </span>
                  )}
                  <div className={styles.textos}>
                    <strong title={item.denominacion}>{item.denominacion}</strong>
                    <span>
                      ID #{item.cadenavalorid}
                      {item.referencia ? ` · Ref. ${item.referencia}` : ""}
                    </span>
                  </div>
                </div>

                <div className={styles.celdaCanal}>
                  <strong>{getCatalogLabel(canalesOpciones, item.tipocanalcomercializacionid)}</strong>
                  <span>{getCatalogLabel(equiposOpciones, item.equipocomercialid)}</span>
                </div>

                <div className={styles.acciones}>
                  {ACCIONES.map(({ tipo, texto, titulo, icono, control, tareaModal }) => {
                    const permisoAccion = accion(TAREAS.CadenasValor, control, tareaModal);
                    if (!permisoAccion.visible) return null;
                    return (
                      <button
                        key={tipo}
                        type="button"
                        className={styles.accion}
                        onClick={() => handleActionClick(item, tipo)}
                        disabled={isInactive || !permisoAccion.habilitado}
                        title={
                          !permisoAccion.habilitado
                            ? TEXTO_SIN_PERMISO
                            : isInactive
                              ? "Activá la cadena para configurarla"
                              : titulo
                        }
                      >
                        {icono}
                        {texto}
                      </button>
                    );
                  })}
                </div>

                <div
                  className={styles.celdaActiva}
                  title={
                    !puedeActivarse
                      ? "No está Aprobada o su vigencia venció: no se puede activar desde acá"
                      : isManualOff
                        ? "Activar cadena"
                        : "Desactivar cadena"
                  }
                >
                  {isUpdating ? (
                    <Spinner tamano="sm" />
                  ) : (
                    permisoSwitchActiva.visible && (
                      <Switch
                        checked={!isInactive}
                        onChange={() => handleToggleActiva(item)}
                        disabled={!puedeActivarse || !permisoSwitchActiva.habilitado}
                      />
                    )
                  )}
                </div>
              </div>
            );
          })}

        {!isLoadingActive && !grillaVisible && (
          <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada la grilla de cadenas." />
        )}

        {!isLoadingActive && grillaVisible && filteredCadenas.length === 0 && (
          <EstadoVacio
            icon={FiInbox}
            message={hayFiltrosActivos ? "Ninguna cadena coincide con los filtros." : "No hay cadenas de valor activas en la web."}
          />
        )}
      </div>

      {!isLoadingActive && filteredCadenas.length > 0 && (
        <Paginacion
          page={paginaActual}
          onPageChange={setPagina}
          hasMoreData={paginaActual < totalPaginas}
          isLoading={isLoadingActive}
          knownEndPage={totalPaginas}
          totalItems={filteredCadenas.length}
          pageSize={ELEMENTOS_POR_PAGINA}
          itemLabel="cadenas"
        />
      )}

      {/* Modals */}
      <ActivarCadenaModal
        isOpen={isModalOpen && modalType === "activar"}
        onClose={() => setIsModalOpen(false)}
        activeList={activeList}
        onSuccess={refetchActive}
      />

      <EditarCadenaModal
        key={`editar-${activeItem?.cadenavalorid ?? "none"}-${isModalOpen && modalType === "edit" ? "open" : "closed"}`}
        isOpen={isModalOpen && modalType === "edit"}
        onClose={() => setIsModalOpen(false)}
        activeItem={activeItem}
        onSuccess={refetchActive}
      />

      <UsuariosRelacionadosModal
        isOpen={isModalOpen && modalType === "users"}
        onClose={() => setIsModalOpen(false)}
        activeItem={activeItem}
      />

      <RequisitosConfigModal
        key={`requisitos-${activeItem?.cadenavalorid ?? "none"}-${isModalOpen && modalType === "requisitos" ? "open" : "closed"}`}
        isOpen={isModalOpen && modalType === "requisitos"}
        onClose={() => setIsModalOpen(false)}
        activeItem={activeItem}
      />

      <CdaConfigModal
        key={`cda-${activeItem?.cadenavalorid ?? "none"}-${isModalOpen && modalType === "cda" ? "open" : "closed"}`}
        isOpen={isModalOpen && modalType === "cda"}
        onClose={() => setIsModalOpen(false)}
        activeItem={activeItem}
      />
    </div>
  );
}

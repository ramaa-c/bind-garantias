import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FiCheck, FiX, FiFileText, FiList, FiGlobe, FiGrid, FiChevronRight, FiChevronDown, FiSliders, FiRefreshCw, FiClock, FiFolder, FiLayers, FiEye, FiInbox } from "react-icons/fi";
import { toast } from "sonner";
import { Button } from "../../../components/ui/Button/Button";
import { LoadingScreen } from "../../../components/ui/LoadingScreen/LoadingScreen";
import { obtenerInicialesEmpresa } from "../../../utils/empresaAvatar";
import { BotonIcono } from "../../../components/ui/BotonIcono/BotonIcono";
import { Modal } from "../../../components/ui/Modal/Modal";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { SelectSimple, SelectFechaSimple } from "../../../components/ui";
import { Skeleton } from "../../../components/ui";
import { Paginacion } from "../../../components/ui/Paginacion/Paginacion";
import { useAdminRestrictions } from "../../../hooks/useAdminRestrictions";
import { useObtenerTodasWebConEstado } from "../../../hooks/useCadenaValor";
import { useObtenerLimites, useActualizarLimiteSocio, useMigrarLinea, useLimitesDeCadenas } from "../../../hooks/useLinea";
import { useObtenerSocios } from "../../../hooks/useSocios";
import { useApoderadoFirmantePorSocio } from "../../../hooks/useTerceros";
import { useTiposProducto, useParametrosModelosDocumento, useCatalogoMonedas } from "../../../hooks/useCatalogos";
import { useAbrirModeloDocumento } from "../../../hooks/useModeloDocumento";
import { useFilasPorPagina } from "../../../hooks/useFilasPorPagina";
import { evaluarModeloDocumento } from "../../../utils/parametrosModeloDocumento";
import { etiquetaFamiliaDeLinea } from "../../../utils/familiaLinea";
import { importeEnPesosDeLimite, importeOriginalDeLimite } from "../../../utils/monedaUtils";
import { CriteriosAceptacionModal, RechazarSolicitudModal } from "../../../components/features";
import { SolicitudPanel } from "../../../components/features/admin/SolicitudPanel/SolicitudPanel";
import { ActividadSocioModal } from "../../../components/features/admin/ActividadSocioModal/ActividadSocioModal";
import { solicitudesService } from "../../../services/solicitudesService";
import { sociosService } from "../../../services/sociosService";
import { mensajeNegocio } from "../../../utils/mensajesError";
import {
  ESTADO_RECHAZADA,
  ESTADO_PENDIENTE,
  ESTADO_APROBADA,
  ESTADO_CANCELADA,
  ESTADO_VENCIDA,
  estadoTextoDesde,
  esPorConfirmar,
  ESTADO_TEXTO_POR_CONFIRMAR_ADMIN,
  ESTADO_TEXTO_CORTO_POR_CONFIRMAR,
  esRechazoAutomatico,
  esRetiroDelVendor,
  esRechazoDeLaEmpresa,
} from "../../../utils/estadoLimiteSocio";
import { tonoDeEstado } from "../../../utils/tonoDeEstado";
import { Badge } from "../../../components/ui/Badge/Badge";
import { PuntoEstado } from "../../../components/ui/PuntoEstado/PuntoEstado";
import styles from "./Dashboard.module.css";
import { CampoBusqueda } from "../../../components/ui/CampoBusqueda/CampoBusqueda";
import { ConPermiso } from "../../../components/guards/ConPermiso/ConPermiso";
import { TAREAS, OCULTO, HABILITADO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";
import { usePermisos } from "../../../hooks/useSeguridad";

const opcionesEstado = [
  { value: "todos", label: "Todos los estados", tono: "neutro" },
  { value: "pendiente", label: "Pendiente", tono: "advertencia" },
  { value: "aprobada", label: "Aprobada", tono: "exito" },
  { value: "rechazada", label: "Rechazada", tono: "error" },
  { value: "cancelada", label: "Cancelada", tono: "neutro" },
];

const opcionesOrden = [
  { value: "desc", label: "Más recientes" },
  { value: "asc", label: "Más antiguas" },
];

const FILTROS_POR_DEFECTO = {
  busqueda: "",
  filtroEstado: "todos",
  orden: "desc",
  fechaDesde: "",
  fechaHasta: "",
};

// SelectFechaSimple entrega el valor ya como ISO completo, así que el límite
// superior del rango se lleva a las 23:59:59 locales en vez de asumir un
// formato "yyyy-mm-dd" (mismo criterio que la pantalla de Solicitudes del
// cliente).
const finDelDia = (fecha) => {
  const d = new Date(fecha);
  d.setHours(23, 59, 59, 999);
  return d;
};

const formatearFechaHoraFila = (iso) => {
  if (!iso) return "—";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "—";
  const tieneHora = fecha.getHours() !== 0 || fecha.getMinutes() !== 0;
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    ...(tieneHora ? { timeStyle: "short" } : {}),
  }).format(fecha);
};

const getIniciales = (denominacion) => {
  if (!denominacion) return "?";
  const palabras = denominacion.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return (palabras[0][0] + palabras[1][0]).toUpperCase();
};

// Filas con avatar (mismo criterio visual que Empresas.jsx): entran menos
// por página que la vieja grilla ultra-compacta, pero se leen de un vistazo.
// 8 generaba scroll de página incluso en Full HD a 100% zoom (reportado en
// vivo, 2026-09-14): a diferencia de Empresas/CdasGlobales, acá arriba de
// la lista hay header + franja de contexto (cadena + métricas) + barra de
// filtros, y cada fila es más alta (2 líneas de identidad + avatar de
// 2.35rem + 2 botones de acción) - el presupuesto de Rango 1 no llegaba a
// cubrir 8 filas con ese overhead adicional. En vez de bajar la cantidad,
// .listWrapper quedó con su propio tope de alto + scroll interno (ver
// Dashboard.module.css) para no perder densidad.
const faltantesContactoSocio = (socio) =>
  [
    !String(socio?.telefono ?? socio?.Telefono ?? "").trim() && "teléfono validado",
    !String(socio?.emailfacturacion ?? socio?.EmailFacturacion ?? "").trim() && "email de facturación",
  ].filter(Boolean);

// Mismas precondiciones que Linea/Migrar en la API (TMigracionManager.MigrarLinea):
// si falta alguna, la migración falla recién al final, con la línea ya
// aprobada. null = todavía no se pudo leer la configuración.
const faltantesConfiguracionMigracion = (cadena, lineasCadena, tipoLimiteId) => {
  if (!cadena || !lineasCadena) return null;
  const linea = lineasCadena.find(
    (l) => Number(l.tipolimiteid) === Number(tipoLimiteId) && String(l.activa) === "1",
  );
  return [
    !linea && "la línea activa en la cadena",
    !(Number(cadena.tipocontratoid) > 0) && "el tipo de contrato de la cadena",
    linea && !(Number(linea.monedacontratoid) > 0) && "la moneda del contrato de la línea",
    linea && !(Number(linea.diasvigenciacontrato) > 0) && "los días de vigencia del contrato de la línea",
    linea &&
      String(linea.valorespordefecto) === "1" &&
      !(Number(linea.montocontrato) > 0) &&
      "el monto del contrato de la línea",
  ].filter(Boolean);
};

const textoFaltantesConfiguracion = (faltantes) =>
  faltantes === null
    ? "Revisando la configuración de la cadena…"
    : `Falta configurar ${faltantes.join(", ")}`;

const ELEMENTOS_POR_PAGINA = 8;

// Misma forma que una fila real, para que el loading no "salte" de tamaño
// cuando llegan los datos.
const SolicitudRowSkeleton = () => (
  <div className={styles.row} aria-hidden="true">
    <Skeleton width="2.35rem" height="2.35rem" radius="50%" />
    <div className={styles.rowIdentity}>
      <Skeleton height="0.875rem" width="35%" />
      <Skeleton height="0.75rem" width="55%" style={{ margin: "0.125rem 0" }} />
      <span className={styles.rowChips}>
        <Skeleton width="4rem" height="1.45rem" radius="0.4rem" />
        <Skeleton width="6.75rem" height="1.45rem" radius="0.4rem" />
        <Skeleton width="8rem" height="1.45rem" radius="0.4rem" />
      </span>
    </div>
    <Skeleton width="7.5rem" height="1.45rem" radius="pill" />
    <div className={styles.rowAmountBlock}>
      <Skeleton width="2.5rem" height="0.6rem" />
      <Skeleton width="5.75rem" height="1.05rem" style={{ marginTop: "0.15rem" }} />
    </div>
    <div className={styles.rowActions}>
      <Skeleton width="7.3rem" height="1.9rem" radius="0.6rem" />
    </div>
  </div>
);

export default function Dashboard() {
  const [busqueda, setBusqueda] = useState(FILTROS_POR_DEFECTO.busqueda);
  const [filtroEstado, setFiltroEstado] = useState(FILTROS_POR_DEFECTO.filtroEstado);
  const [orden, setOrden] = useState(FILTROS_POR_DEFECTO.orden);
  const [fechaDesde, setFechaDesde] = useState(FILTROS_POR_DEFECTO.fechaDesde);
  const [fechaHasta, setFechaHasta] = useState(FILTROS_POR_DEFECTO.fechaHasta);
  const [selectedCadenaId, setSelectedCadenaId] = useState("all");
  const [pagina, setPagina] = useState(1);
  const contenedorRef = useRef(null);
  const listaRef = useRef(null);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);


  // Detalle Modal
  const [solicitudDetalle, setSolicitudDetalle] = useState(null);
  const [solicitudCda, setSolicitudCda] = useState(null);
  const [solicitudARechazar, setSolicitudARechazar] = useState(null);
  const [empresaActividad, setEmpresaActividad] = useState(null);
  const [isChainModalOpen, setIsChainModalOpen] = useState(false);
  const { abrir: abrirModeloDocumento, pendienteId: pendienteModeloDocumentoId } = useAbrirModeloDocumento();
  const [chainSearchQuery, setChainSearchQuery] = useState("");
  const { isRestricted, cadenas } = useAdminRestrictions();
  // useObtenerTodasWeb trae TODAS las cadenas configuradas en la web, estén
  // activas o no - useObtenerTodasWebConEstado suma "activaOperativa"
  // (mismo criterio que usa TenantLayout para decidir si una cadena es
  // navegable), así el filtro de acá solo ofrece las que realmente están
  // operativas.
  const { data: todasCadenasConEstado } = useObtenerTodasWebConEstado();
  const activeCadenas = useMemo(
    () => (todasCadenasConEstado || []).filter((c) => c.activaOperativa),
    [todasCadenasConEstado],
  );

  // ModeloDocumentoID por cadena, para el botón "Previsualizar documento" de
  // cada solicitud (ver useAbrirModeloDocumento) - ya viene incluido en la
  // misma respuesta que arma activeCadenas, así que no hace falta pedirlo
  // aparte.
  const modeloDocumentoIdPorCadena = useMemo(() => {
    const map = new Map();
    (todasCadenasConEstado || []).forEach((c) => {
      map.set(String(c.cadenavalorid), c.modelodocumentoid);
    });
    return map;
  }, [todasCadenasConEstado]);

  const cadenaInfoPorId = useMemo(() => {
    const map = new Map();
    (todasCadenasConEstado || []).forEach((c) => {
      map.set(String(c.cadenavalorid ?? c.CadenaValorID), {
        nombre: (c.referencia || c.Referencia || "").trim() || c.denominacion || c.Denominacion || "",
        nombreCompleto: c.denominacion || c.Denominacion || "",
      });
    });
    return map;
  }, [todasCadenasConEstado]);

  // Los parámetros de esos modelos se piden por adelantado para saber, ya
  // acá, si cada solicitud pendiente va a poder generar su documento (ver
  // evaluarModeloDocumento): el botón lo explica en su tooltip y no se
  // abre una pestaña nueva al pedo.
  const modelosDocumentoIds = useMemo(
    () => [...new Set([...modeloDocumentoIdPorCadena.values()])],
    [modeloDocumentoIdPorCadena],
  );
  const { porModelo: parametrosPorModelo } = useParametrosModelosDocumento(modelosDocumentoIds);

  const targetCadenaId = selectedCadenaId === "all" ? 0 : Number(selectedCadenaId) || 0;
  const { data: limitesData, isLoading: isLoadingLimites, refetch: refetchLimites } =
    useObtenerLimites(targetCadenaId > 0 ? targetCadenaId : undefined);
  const { data: sociosData, isLoading: isLoadingSocios, refetch: refetchSocios } = useObtenerSocios();
  const actualizarEstadoMutation = useActualizarLimiteSocio();
  const migrarLineaMutation = useMigrarLinea();
  const { permiso, accion } = usePermisos();
  const permisoCambiarCadena = permiso(TAREAS.MisPendientes, "btnCambiarCadena");
  const grillaVisible = permiso(TAREAS.MisPendientes, "grdSolicitudes") !== OCULTO;
  const permisoRevisar = accion(TAREAS.MisPendientes, "grdSolicitudes.Revisar", TAREAS.Solicitud);
  const previsualizarVisible = permiso(TAREAS.MisPendientes, "grdSolicitudes.PrevisualizarDoc") !== OCULTO;
  const puedeMigrarAlAprobar = permiso(TAREAS.Solicitud, "btnMigrarSGR") === HABILITADO;
  const queryClient = useQueryClient();

  // Catálogo global de TipoLimite: desde que las líneas dejaron de ser un
  // set fijo "cheque/préstamo/pagaré" y pasaron a ser las reales de cada
  // cadena (mismo criterio que familiaDeLinea en AltaOperacion.jsx), el
  // TipoLimiteID real casi nunca es literalmente 1 o 2 - comparar contra
  // esos valores hardcodeados hacía caer CUALQUIER línea real en "Pagaré"
  // por descarte, sin importar cuál fuera en verdad (reportado en vivo,
  // Banco Nación: una línea de "Préstamos" con TipoLimiteID 1010 se
  // mostraba como Pagaré). Se infiere por palabra clave de la Descripcion
  // global, igual que del lado cliente.
  const { data: tiposLimiteGlobal } = useTiposProducto();
  const { simboloDe } = useCatalogoMonedas();
  const familiaDeLinea = useCallback(
    (tipoLimiteId) =>
      `Alta de línea (${etiquetaFamiliaDeLinea(tiposLimiteGlobal, tipoLimiteId)})`,
    [tiposLimiteGlobal],
  );

  const loading = isLoadingLimites || isLoadingSocios;
  const cargaInicial = loading && !limitesData && !sociosData;
  const filasPorPagina = useFilasPorPagina(contenedorRef, listaRef, {
    porDefecto: ELEMENTOS_POR_PAGINA,
    activo: !cargaInicial,
  });
  const [cargaDemorada, setCargaDemorada] = useState(false);

  useEffect(() => {
    if (!cargaInicial) return undefined;
    const id = setTimeout(() => setCargaDemorada(true), 15000);
    return () => clearTimeout(id);
  }, [cargaInicial]);

  const reintentarCarga = () => {
    setCargaDemorada(false);
    refetchLimites();
    refetchSocios();
  };

  // Mismo mapeo que arma solicitudesCanal más abajo, expuesto acá aparte
  // porque migrarSocioSiCorresponde necesita leer el MarcaVinculacion del
  // Socio, que solicitudesCanal no deja en `item`.
  const sociosPorId = useMemo(() => {
    const map = new Map();
    (Array.isArray(sociosData) ? sociosData : []).forEach((s) => {
      const socioId = s.socioid || s.SocioID;
      if (socioId) map.set(socioId, s);
    });
    return map;
  }, [sociosData]);

  const selectedChain = (activeCadenas || []).find(
    (c) => String(c.cadenavalorid || c.CadenaValorID) === String(selectedCadenaId)
  );

  // Normalize restricted cadenas
  const restrictedIds = useMemo(
    () =>
      new Set(
        (cadenas || []).map((c) => c.cadenavalorid || c.CadenaValorID || c.id || c.cadenaid),
      ),
    [cadenas],
  );

  const visibleCadenas = useMemo(
    () =>
      isRestricted
        ? (activeCadenas || []).filter((c) => {
            const id = c.cadenavalorid || c.CadenaValorID;
            return restrictedIds.has(id);
          })
        : (activeCadenas || []),
    [isRestricted, activeCadenas, restrictedIds],
  );

  // Un usuario restringido (solo UsuarioCadenaValor, ver useAdminRestrictions)
  // únicamente puede ver solicitudes de las cadenas que tiene vinculadas ahí
  // — con exactamente una, no hay ninguna elección real que ofrecerle: se la
  // fija directamente en vez de arrancar en "all" y mostrar un selector que
  // solo tendría una opción posible.
  const unicaCadenaRestringida = isRestricted && visibleCadenas.length === 1;
  const cadenaFija = unicaCadenaRestringida || permisoCambiarCadena !== HABILITADO;

  useEffect(() => {
    if (!unicaCadenaRestringida || selectedCadenaId !== "all") return;
    const unica = visibleCadenas[0];
    const id = unica?.cadenavalorid || unica?.CadenaValorID;
    if (id) setSelectedCadenaId(String(id));
  }, [unicaCadenaRestringida, visibleCadenas, selectedCadenaId]);

  const solicitudesCanal = useMemo(() => {
    const listLimites = Array.isArray(limitesData) ? limitesData : [];
    const listSocios = Array.isArray(sociosData) ? sociosData : [];

    const sociosMap = new Map();
    listSocios.forEach((s) => {
      const socioId = s.socioid || s.SocioID;
      if (socioId) sociosMap.set(socioId, s);
    });

    const matchedLimites = listLimites.filter((l) => {
      const lCadenaId = l.cadenavalorid || l.CadenaValorID;
      if (isRestricted && !restrictedIds.has(lCadenaId)) {
        return false;
      }
      if (targetCadenaId > 0 && lCadenaId !== targetCadenaId) {
        return false;
      }
      return true;
    });

    return matchedLimites.map((l) => {
      const socioId = l.socioid || l.SocioID;
      // Sin fallback a "cualquier socio con denominación": si no lo
      // encontramos, se muestra explícitamente como no encontrado en vez de
      // mostrar los datos de otro cliente.
      const socio = socioId ? sociosMap.get(socioId) : null;

      const tipoLimiteEstadoId = l.tipolimiteestadoid ?? l.TipoLimiteEstadoID ?? ESTADO_PENDIENTE;
      const estadoText = esPorConfirmar(tipoLimiteEstadoId)
        ? ESTADO_TEXTO_POR_CONFIRMAR_ADMIN
        : estadoTextoDesde(tipoLimiteEstadoId);

      // Dentro de Rechazada hay dos orígenes distintos que comparten
      // el mismo TipoLimiteEstadoID (6): un rechazo automático al crear la
      // solicitud (CDA de línea / PorcentajeMinimoSolicitud, ver
      // AltaOperacion.jsx) y un rechazo manual del admin - se distinguen por
      // el prefijo que AltaOperacion.jsx deja en Observaciones.
      const fueRechazoAutomatico = esRechazoAutomatico(
        l.observaciones ?? l.Observaciones,
      );
      // Las cancelaciones desde el estado 1 las distingue la observación que
      // deja la API: retiro del vendor o rechazo de la empresa.
      const fueRetiroDelVendor = esRetiroDelVendor(l.observaciones ?? l.Observaciones);
      const fueRechazoDeLaEmpresa = esRechazoDeLaEmpresa(l.observaciones ?? l.Observaciones);
      const accionText =
        Number(tipoLimiteEstadoId) === ESTADO_APROBADA
          ? "Aprobada por Administrador"
          : Number(tipoLimiteEstadoId) === ESTADO_RECHAZADA
            ? fueRechazoAutomatico
              ? "Rechazada automáticamente por Criterios de Aceptación"
              : "Rechazada por Administrador"
            : Number(tipoLimiteEstadoId) === ESTADO_CANCELADA
              ? fueRetiroDelVendor
                ? "Retirada por el asesor antes de que la confirme el cliente"
                : fueRechazoDeLaEmpresa
                  ? "Rechazada por el cliente: no confirmó la solicitud del asesor"
                  : "Cancelada por el cliente"
              : Number(tipoLimiteEstadoId) === ESTADO_VENCIDA
                ? "Vencida"
                : esPorConfirmar(tipoLimiteEstadoId)
                  ? "Cargada por el asesor: sin aprobar ni rechazar hasta que la confirme el cliente"
                  : "Espera de validación del Administrador";

      const tipoLimiteId = l.tipolimiteid || l.TipoLimiteID;
      const tipoText = familiaDeLinea(tipoLimiteId);
      const lineaCatalogo = tiposLimiteGlobal?.raw?.find(
        (t) => Number(t.tipolimiteid) === Number(tipoLimiteId),
      );
      const cadenaValorId = l.cadenavalorid || l.CadenaValorID;

      const importeLimite = importeOriginalDeLimite(l);
      const monedaId = l.monedaid ?? l.MonedaId ?? l.MonedaID;
      const fchVigenciaDesde = l.fchvigenciadesde || l.FchVigenciaDesde;
      const fchVigenciaHasta = l.fchvigenciahasta || l.FchVigenciaHasta;
      const tipoLimiteSocioId = l.tipolimitesocioid || l.TipoLimiteSocioID;

      return {
        id: tipoLimiteSocioId?.toString() || "",
        tipoLimiteEstadoId: Number(tipoLimiteEstadoId),
        tipo: tipoText,
        monto: importeLimite
          ? new Intl.NumberFormat("es-AR").format(importeLimite)
          : "0",
        moneda: simboloDe(monedaId),
        importePesos: importeEnPesosDeLimite(l),
        cliente: socio?.denominacion || "Socio no encontrado",
        cuit: socio?.cuit || "—",
        usuario: socio?.email || "—",
        socioid: socioId,
        tipoPersonaId: socio?.tipopersonaid,
        faltantesContacto: faltantesContactoSocio(socio),
        cadenavalorid: cadenaValorId,
        cadenaNombre: cadenaInfoPorId.get(String(cadenaValorId))?.nombre || "",
        cadenaNombreCompleto: cadenaInfoPorId.get(String(cadenaValorId))?.nombreCompleto || "",
        lineaNombre: lineaCatalogo?.descripcion || "",
        legajoMigrado: String(socio?.marcavinculacion ?? socio?.MarcaVinculacion ?? "") === "1",
        estado: estadoText,
        accionPendiente: accionText,
        creado: fchVigenciaDesde
          ? new Date(fchVigenciaDesde).toLocaleDateString("es-AR")
          : "Reciente",
        creadoISO: fchVigenciaDesde || null,
        actualizado: fchVigenciaHasta
          ? new Date(fchVigenciaHasta).toLocaleDateString("es-AR")
          : "Reciente",
        cadenaSlug: "default",
        raw: l,
      };
    });
  }, [
    limitesData,
    sociosData,
    isRestricted,
    restrictedIds,
    targetCadenaId,
    familiaDeLinea,
    tiposLimiteGlobal,
    cadenaInfoPorId,
    simboloDe,
  ]);

  const lineasPorCadena = useLimitesDeCadenas(solicitudesCanal.map((s) => s.cadenavalorid));
  const cadenaPorId = useMemo(
    () => new Map((todasCadenasConEstado || []).map((c) => [String(c.cadenavalorid), c])),
    [todasCadenasConEstado],
  );
  const faltantesConfiguracionDe = (item) =>
    faltantesConfiguracionMigracion(
      cadenaPorId.get(String(item.cadenavalorid)),
      lineasPorCadena.get(String(item.cadenavalorid)),
      item.raw?.tipolimiteid ?? item.raw?.TipoLimiteID,
    );

  // La migración a SGR+ es un paso aparte de la aprobación en TipoLimiteSocio
  // (que ya quedó guardada) — si falla acá, no hay que revertir nada, solo
  // avisar. `contexto` solo cambia el texto de los toasts: "reintento" se usa
  // desde el botón manual (ver handleReintentarMigracion más abajo), para
  // líneas que ya quedaron Aprobadas pero no llegaron a migrar (ej. la
  // primera vez que se aprobó, api/Linea/Migrar falló).
  const migrarLinea = (item, { contexto = "aprobar" } = {}) => {
    const tipoLimiteSocioId =
      item.raw?.tipolimitesocioid ?? item.raw?.TipoLimiteSocioID ?? item.id;
    migrarLineaMutation.mutate(tipoLimiteSocioId, {
      onSuccess: () => {
        if (contexto === "reintento") {
          toast.success(`Línea N°${item.id} migrada a SGR+ correctamente`);
        }
      },
      onError: (migError) => {
        toast.error(
          contexto === "aprobar"
            ? `La línea N°${item.id} se aprobó pero no se pudo migrar a SGR+`
            : `No se pudo migrar la línea N°${item.id} a SGR+`,
          { description: migError.message },
        );
      },
    });
  };

  // Nuevo flujo de migración del Socio (cambio de negocio pedido en llamada
  // el 2026-09-14, todavía sin ticket propio en Plane): antes el Socio se
  // migraba solo apenas el legajo quedaba completo (ver LegajoUniversalBar,
  // que ahora deja de auto-migrar cuando la cadena tiene líneas habilitadas
  // - ver useObtenerLimitesCadenaValor ahí). Para esas cadenas la migración
  // del Socio pasa a depender de esto: se dispara junto con la de la línea,
  // en el mismo botón de Aceptar. Para una cadena SIN líneas habilitadas el
  // flujo sigue exactamente igual que siempre (auto-migración en
  // LegajoUniversalBar) - este código ni se ejecuta ahí porque no hay
  // solicitud de línea que aprobar.
  //
  // Mismo criterio de precondición que LegajoUniversalBar.jsx
  // (sincronizarConSgrPlus): sin Certificado PyME fresco no se llega a
  // pegarle a Socio/Migrar. A diferencia de esa barra, acá NO se vuelve a
  // validar CDA/completitud del legajo - la aprobación manual del admin ES
  // el gate ahora.
  const migrarSocioSiCorresponde = async (item, { contexto = "aprobar" } = {}) => {
    const socioId = item.socioid;
    const socio = socioId ? sociosPorId.get(socioId) : null;
    if (!socioId || !socio) return;

    // Ya migrado - no hay nada para hacer (reintentar Socio/Migrar sobre un
    // socio ya migrado es seguro, pero evita un PUT/POST de más en el caso
    // normal de aprobar una segunda línea del mismo socio).
    if (String(socio.marcavinculacion ?? "") === "1") return;

    const faltantes = faltantesContactoSocio(socio);
    if (faltantes.length > 0) {
      toast.warning(
        contexto === "aprobar"
          ? `La línea N°${item.id} se aprobó, pero la empresa todavía no tiene ${faltantes.join(" ni ")}`
          : `La empresa de la línea N°${item.id} todavía no tiene ${faltantes.join(" ni ")}`,
        { description: "El socio va a quedar sin migrar a SGR+ hasta que la empresa complete esos datos." },
      );
      return;
    }

    let tieneCertificadoFresco = false;
    try {
      const certificados = await sociosService.obtenerCertificadoPyme(socioId);
      tieneCertificadoFresco = Array.isArray(certificados) && certificados.length > 0;
    } catch (certError) {
      console.error("[Dashboard] Error consultando Socio/CertificadoPYME antes de migrar:", certError);
    }

    if (!tieneCertificadoFresco) {
      toast.warning(
        contexto === "aprobar"
          ? `La línea N°${item.id} se aprobó, pero el socio todavía no tiene Certificado PyME generado`
          : `El socio de la línea N°${item.id} todavía no tiene Certificado PyME generado`,
        { description: "El socio va a quedar sin migrar a SGR+ hasta que lo tenga." },
      );
      return;
    }

    try {
      const response = await sociosService.enviarASgrPlus(socioId);
      if (!response.success) throw new Error(response.message || "Error al migrar el socio");

      await queryClient.invalidateQueries({ queryKey: ["socios", "lista"] });
    } catch (socioMigError) {
      toast.error(
        contexto === "aprobar"
          ? `La línea N°${item.id} se aprobó, pero no se pudo migrar el socio a SGR+`
          : `No se pudo migrar el socio de la línea N°${item.id} a SGR+`,
        { description: socioMigError.message },
      );
    }
  };

  // Primero el socio y despues la linea: Linea/Migrar necesita que el socio ya exista en SGR+ (si no, responde 409 y
  // la linea quedaba sin migrar hasta un segundo clic).
  const migrarSocioYLinea = async (item, opciones) => {
    const faltantesConfiguracion = faltantesConfiguracionDe(item);
    if (faltantesConfiguracion === null || faltantesConfiguracion.length > 0) {
      toast.warning(
        opciones?.contexto === "reintento"
          ? `No se puede migrar la línea N°${item.id} a SGR+`
          : `La línea N°${item.id} se aprobó, pero no se puede migrar a SGR+`,
        { description: textoFaltantesConfiguracion(faltantesConfiguracion) },
      );
      return;
    }
    await migrarSocioSiCorresponde(item, opciones);
    migrarLinea(item, opciones);
  };

  const handleReintentarMigracion = (item) => {
    migrarSocioYLinea(item, { contexto: "reintento" });
  };

  // Cada cambio de estado en TipoLimiteSocio (aprobar/rechazar) tiene que
  // reflejarse también en SolicitudEnProceso — desde que se unificó el
  // catálogo de estados con el backend (2026-08-18), ambas tablas usan
  // literalmente los mismos valores, así que no hace falta traducir nada.
  // TipoLimiteSocio.SolicitudID viaja siempre en null (pedido del backend, no
  // se resuelve nunca del lado de ellos - confirmado en vivo el 2026-09-15),
  // así que la fila no se ubica por ID sino por (Cuit, TipoLimiteID,
  // CadenaValorID) — el backend garantiza que nunca hay más de una
  // SolicitudEnProceso vigente con esa misma combinación. No bloquea ni
  // revierte la aprobación/rechazo si falla: solo queda logueado, es una
  // sincronización secundaria.
  const sincronizarSolicitudEnProceso = (item, nuevoTipoLimiteEstadoId) => {
    const tipoLimiteId = item.raw?.tipolimiteid ?? item.raw?.TipoLimiteID;
    const cadenaValorId = item.cadenavalorid ?? item.raw?.cadenavalorid ?? item.raw?.CadenaValorID;
    if (!tipoLimiteId || !cadenaValorId || !item.cuit || item.cuit === "—") return;
    solicitudesService
      .sincronizarEstadoSolicitudEnProcesoPorClave(item.cuit, tipoLimiteId, cadenaValorId, nuevoTipoLimiteEstadoId)
      .catch((syncErr) => {
        console.error(
          `[Dashboard] No se pudo sincronizar el estado en SolicitudEnProceso para la línea N°${item.id}:`,
          syncErr,
        );
      });
  };

  const handleDecision = (item, nuevoEstado, observaciones) => {
    const payload = { ...item.raw, tipolimiteestadoid: nuevoEstado };
    if (observaciones !== undefined) payload.observaciones = observaciones;

    // El EquipoComercialID de la línea puede haber quedado en 0 (mismo
    // criterio que usa AltaOperacion.jsx al crearla: no hay que confiar en
    // lo que ya esté guardado en TipoLimiteSocio, sino resolverlo siempre
    // desde la CadenaValor vigente). El backend detectó que ese 0 es lo que
    // rompe api/Linea/Migrar al aprobar — reportado el 2026-08-14.
    const cadenaId = item.cadenavalorid ?? item.raw?.cadenavalorid ?? item.raw?.CadenaValorID;
    const cadenaDeLaLinea = (activeCadenas || []).find(
      (c) => Number(c.cadenavalorid ?? c.CadenaValorID) === Number(cadenaId),
    );
    const equipoComercialId = Number(
      cadenaDeLaLinea?.equipocomercialid ?? cadenaDeLaLinea?.EquipoComercialID ?? 0,
    );
    if (equipoComercialId > 0) payload.equipocomercialid = equipoComercialId;

    actualizarEstadoMutation.mutate(payload, {
      onSuccess: () => {
        sincronizarSolicitudEnProceso(item, nuevoEstado);
        if (nuevoEstado === ESTADO_APROBADA) {
          toast.success(`Solicitud N°${item.id} Aprobada exitosamente`, {
            description: "Los fondos o cupos han sido habilitados para el cliente.",
          });
          if (puedeMigrarAlAprobar) {
            migrarSocioYLinea(item);
          } else {
            toast.info(`La línea N°${item.id} queda sin migrar a SGR+`, {
              description: "Tu perfil no tiene habilitada la migración a SGR+.",
            });
          }
        } else {
          toast.error(`Solicitud N°${item.id} Rechazada`, {
            description: "Se ha notificado al cliente el rechazo de la operación.",
          });
          setSolicitudARechazar(null);
        }
      },
      onError: (err) => {
        toast.error(`No se pudo actualizar la Solicitud N°${item.id}: ` + mensajeNegocio(err, err.message));
      },
    });
  };

  const handleAceptar = (item) => handleDecision(item, ESTADO_APROBADA);
  // "Rechazar" ya no aplica el cambio directo: abre el modal que pide el
  // motivo (queda en TipoLimiteSocio.Observaciones, lo que ya muestra
  // DetalleSolicitudModal.jsx del lado cliente) — ver handleConfirmarRechazo.
  const handleRechazar = (item) => setSolicitudARechazar(item);
  const handleConfirmarRechazo = (motivo) => {
    if (!solicitudARechazar) return;
    handleDecision(solicitudARechazar, ESTADO_RECHAZADA, motivo);
  };

  const fechaDesdeDate = fechaDesde ? new Date(fechaDesde) : undefined;
  const fechaHastaDate = fechaHasta ? new Date(fechaHasta) : undefined;

  const hayFiltrosActivos =
    !!busqueda ||
    filtroEstado !== FILTROS_POR_DEFECTO.filtroEstado ||
    orden !== FILTROS_POR_DEFECTO.orden ||
    !!fechaDesde ||
    !!fechaHasta;

  // Cambiar de cadena o tocar cualquier filtro vuelve a la página 1 -
  // si no, se puede quedar viendo una página vacía (ej. estabas en la
  // página 3 y el nuevo filtro solo da 1 resultado). Se resetea acá, junto
  // con el cambio real, en vez de "derivarlo" con un efecto aparte.
  const handleBusqueda = (val) => {
    setBusqueda(val);
    setPagina(1);
  };
  const handleFiltroEstado = (val) => {
    setFiltroEstado(val);
    setPagina(1);
  };
  const handleOrden = (val) => {
    setOrden(val);
    setPagina(1);
  };
  const handleFechaDesde = (val) => {
    setFechaDesde(val);
    setPagina(1);
  };
  const handleFechaHasta = (val) => {
    setFechaHasta(val);
    setPagina(1);
  };
  const handleSelectCadena = (id) => {
    setSelectedCadenaId(id);
    setPagina(1);
  };

  const handleLimpiarFiltros = () => {
    setBusqueda(FILTROS_POR_DEFECTO.busqueda);
    setFiltroEstado(FILTROS_POR_DEFECTO.filtroEstado);
    setOrden(FILTROS_POR_DEFECTO.orden);
    setFechaDesde(FILTROS_POR_DEFECTO.fechaDesde);
    setFechaHasta(FILTROS_POR_DEFECTO.fechaHasta);
    setPagina(1);
  };

  const filtradas = solicitudesCanal
    .filter((s) => {
      const matchTexto =
        s.cliente.toLowerCase().includes(busqueda.toLowerCase()) ||
        s.cuit.includes(busqueda) ||
        s.id.includes(busqueda) ||
        s.usuario.toLowerCase().includes(busqueda.toLowerCase());
      if (!matchTexto) return false;

      if (filtroEstado !== "todos" && !s.estado.toLowerCase().includes(filtroEstado.toLowerCase())) {
        return false;
      }

      if (fechaDesde || fechaHasta) {
        if (!s.creadoISO) return false;
        const fechaItem = new Date(s.creadoISO);
        if (fechaDesde && fechaItem < new Date(fechaDesde)) return false;
        if (fechaHasta && fechaItem > finDelDia(fechaHasta)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      // Por ID numérico, no por fecha ni por id como string: fchVigenciaDesde
      // viaja sin hora (siempre 00:00:00, confirmado en vivo el 2026-09-15),
      // así que varias solicitudes del mismo día quedan empatadas y el sort
      // termina devolviendo el orden crudo de la API (más vieja primero,
      // sin importar el filtro elegido). Comparar el id como string
      // (localeCompare) tampoco sirve - ordena alfabéticamente en vez de
      // numéricamente ("9" queda después de "89"). El ID autoincremental sí
      // crece con cada alta, así que es el único criterio confiable acá.
      const idA = Number(a.id) || 0;
      const idB = Number(b.id) || 0;
      return orden === "desc" ? idB - idA : idA - idB;
    });

  const totalMonto = solicitudesCanal.reduce((acc, curr) => acc + (curr.importePesos || 0), 0);

  const totalPendientes = solicitudesCanal.filter((s) => s.estado.includes("Pendiente")).length;
  const totalAprobadas = solicitudesCanal.filter((s) => s.estado === "Aprobada").length;

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const filtradasPagina = filtradas.slice(
    (paginaActual - 1) * filasPorPagina,
    paginaActual * filasPorPagina,
  );

  const apoderadoFirmantePorSocio = useApoderadoFirmantePorSocio(
    filtradasPagina
      .filter((s) => Number(s.tipoLimiteEstadoId) === ESTADO_PENDIENTE)
      .map((s) => s.socioid),
  );

  const solicitudDetalleActual = solicitudDetalle
    ? solicitudesCanal.find((s) => s.id === solicitudDetalle.id) || solicitudDetalle
    : null;
  const argumentosDocumentoDetalle = solicitudDetalleActual
    ? [
        modeloDocumentoIdPorCadena.get(String(solicitudDetalleActual.cadenavalorid)),
        parametrosPorModelo.get(
          Number(modeloDocumentoIdPorCadena.get(String(solicitudDetalleActual.cadenavalorid))),
        ),
        apoderadoFirmantePorSocio.get(Number(solicitudDetalleActual.socioid)),
      ]
    : [];
  const modeloDocumentoDetalle =
    solicitudDetalleActual &&
    Number(solicitudDetalleActual.tipoLimiteEstadoId) === ESTADO_PENDIENTE
      ? evaluarModeloDocumento({
          solicitud: solicitudDetalleActual,
          modeloDocumentoId: argumentosDocumentoDetalle[0],
          parametrosCatalogo: argumentosDocumentoDetalle[1],
          tieneApoderadoFirmante: argumentosDocumentoDetalle[2],
        })
      : null;

  if (cargaInicial) {
    return (
      <LoadingScreen
        title={cargaDemorada ? "Está tardando más de lo habitual" : "Preparando el panel"}
        message={
          cargaDemorada
            ? "Seguimos esperando la respuesta del servidor. Podés esperar o volver a intentar."
            : "Cargando solicitudes y empresas..."
        }
      >
        {cargaDemorada && (
          <Button variant="suave" onClick={reintentarCarga}>
            <FiRefreshCw aria-hidden="true" /> Reintentar
          </Button>
        )}
      </LoadingScreen>
    );
  }

  const contarEstado = (valor) =>
    valor === "todos"
      ? solicitudesCanal.length
      : solicitudesCanal.filter((s) => s.estado.toLowerCase().includes(valor)).length;

  const cantidadFiltrosActivos = [
    busqueda,
    filtroEstado !== FILTROS_POR_DEFECTO.filtroEstado,
    orden !== FILTROS_POR_DEFECTO.orden,
    fechaDesde,
    fechaHasta,
  ].filter(Boolean).length;

  const abrirSelectorCadena = () => {
    setChainSearchQuery("");
    setIsChainModalOpen(true);
  };

  const logoCadena = selectedChain?.logo
    ? selectedChain.logo.startsWith("data:") || selectedChain.logo.startsWith("http")
      ? selectedChain.logo
      : `data:image/png;base64,${selectedChain.logo}`
    : null;

  const fichaCadena = loading ? (
    <div className={styles.panelCadena}>
      <Skeleton width="2.25rem" height="2.25rem" radius="0.6rem" />
      <div style={{ flex: 1 }}>
        <Skeleton height="0.85rem" width="70%" />
        <Skeleton height="0.7rem" width="50%" style={{ marginTop: "0.3rem" }} />
      </div>
    </div>
  ) : (
    <div className={styles.panelCadenaGrupo}>
      <button
        type="button"
        className={styles.panelCadena}
        onClick={abrirSelectorCadena}
        disabled={cadenaFija}
        title={
          unicaCadenaRestringida || permisoCambiarCadena === OCULTO
            ? undefined
            : cadenaFija
              ? TEXTO_SIN_PERMISO
              : "Cambiar de cadena"
        }
      >
        {selectedCadenaId !== "all" && logoCadena ? (
          <span className={styles.panelCadenaLogo}>
            <img src={logoCadena} alt="" />
          </span>
        ) : (
          <span className={styles.panelCadenaIcono}>
            {selectedCadenaId === "all" ? <FiGlobe /> : <FiGrid />}
          </span>
        )}
        <span className={styles.panelCadenaTextos}>
          <strong>{selectedCadenaId === "all" ? "Consolidado general" : selectedChain?.denominacion || "Cargando..."}</strong>
          <span>
            {selectedCadenaId === "all"
              ? "Todas las cadenas"
              : `Ref: ${selectedChain?.referencia || "Sin ref"} · #${selectedChain?.cadenavalorid || selectedChain?.CadenaValorID}`}
          </span>
        </span>
        {!cadenaFija && <FiChevronDown className={styles.panelCadenaChevron} aria-hidden="true" />}
      </button>
      {selectedCadenaId !== "all" && !cadenaFija && (
        <button type="button" className={styles.panelEnlace} onClick={() => handleSelectCadena("all")}>
          Ver todas las cadenas
        </button>
      )}
    </div>
  );

  const metricas = [
    { etiqueta: "Líneas", valor: solicitudesCanal.length },
    { etiqueta: "Volumen", valor: `$ ${(totalMonto / 1000000).toFixed(1)}M` },
    { etiqueta: "Pendientes", valor: totalPendientes, clase: styles.statValueWarning },
    { etiqueta: "Aprobadas", valor: totalAprobadas, clase: styles.statValueSuccess },
  ];

  const renderMetricas = (clase) => (
    <div className={clase}>
      {metricas.map(({ etiqueta, valor, clase: claseValor }) => (
        <div key={etiqueta} className={styles.metrica}>
          <span className={styles.metricaEtiqueta}>{etiqueta}</span>
          {loading ? (
            <Skeleton height="1rem" width="60%" />
          ) : (
            <span className={`${styles.metricaValor} ${claseValor || ""}`}>{valor}</span>
          )}
        </div>
      ))}
    </div>
  );

  const filtros = (
    <>
      <CampoBusqueda
        className={styles.searchBox}
        placeholder="Cliente, CUIT, usuario o N°"
        value={busqueda}
        onChange={(e) => handleBusqueda(e.target.value)}
        aria-label="Buscar por cliente, CUIT, usuario o N° de solicitud"
        onLimpiar={() => handleBusqueda("")}
      />

      <div className={styles.panelGrupo}>
        <div className={styles.panelGrupoCabecera}>
          <span className={styles.panelRotulo}>Estado</span>
          {hayFiltrosActivos && (
            <button type="button" className={styles.panelEnlace} onClick={handleLimpiarFiltros}>
              Limpiar
            </button>
          )}
        </div>
        <div className={styles.estados} role="radiogroup" aria-label="Estado">
          {opcionesEstado.map(({ value, label, tono }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={filtroEstado === value}
              className={`${styles.estado} ${filtroEstado === value ? styles.estadoActivo : ""}`}
              onClick={() => handleFiltroEstado(value)}
            >
              <PuntoEstado tono={tono} />
              {value === "todos" ? "Todos" : label}
              <span className={styles.estadoCantidad}>{loading ? "–" : contarEstado(value)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.panelGrupo}>
        <span className={styles.panelRotulo}>Fecha de creación</span>
        <div className={styles.fechas}>
          <SelectFechaSimple
            label="Desde"
            value={fechaDesde}
            onChange={handleFechaDesde}
            disableFuture
            maxDate={fechaHastaDate}
            compact
            hideErrorSpace
          />
          <SelectFechaSimple
            label="Hasta"
            value={fechaHasta}
            onChange={handleFechaHasta}
            disableFuture
            minDate={fechaDesdeDate}
            compact
            hideErrorSpace
          />
        </div>
      </div>

      <div className={styles.panelGrupo}>
        <span className={styles.panelRotulo}>Orden</span>
        <div className={styles.orden} role="radiogroup" aria-label="Orden">
          {opcionesOrden.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={orden === value}
              className={`${styles.ordenOpcion} ${orden === value ? styles.ordenOpcionActiva : ""}`}
              onClick={() => handleOrden(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div className={styles.container} ref={contenedorRef}>
      <div className={styles.layout}>
        <aside className={styles.panel} aria-label="Cadena y filtros">
          {fichaCadena}
          {renderMetricas(styles.metricas)}
          {filtros}
        </aside>

        <section className={styles.principal}>
          <div className={styles.header}>
            <h1>Gestión de Solicitudes</h1>
            {!loading && (
              <span className={styles.headerResumen}>
                {filtradas.length === solicitudesCanal.length
                  ? `${solicitudesCanal.length} solicitudes`
                  : `${filtradas.length} de ${solicitudesCanal.length} solicitudes`}
              </span>
            )}
            {!loading && filtradas.length > 0 && (
              <div className={styles.paginacionCompacta}>
                <Paginacion
                  page={paginaActual}
                  onPageChange={setPagina}
                  hasMoreData={paginaActual < totalPaginas}
                  knownEndPage={totalPaginas}
                />
              </div>
            )}
            <button
              type="button"
              className={styles.filtrosBtn}
              onClick={() => setFiltrosAbiertos(true)}
            >
              <FiSliders aria-hidden="true" /> Filtros
              {cantidadFiltrosActivos > 0 && <span className={styles.filtrosBadge}>{cantidadFiltrosActivos}</span>}
            </button>
          </div>

          {renderMetricas(styles.metricasMovil)}

          {/* Lista de solicitudes */}
          <div className={styles.listWrapper} ref={listaRef}>
            {!grillaVisible ? (
              <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada la grilla de solicitudes." />
            ) : loading ? (
              Array.from({ length: filasPorPagina }).map((_, i) => <SolicitudRowSkeleton key={i} />)
            ) : filtradas.length === 0 ? (
              <EstadoVacio
                icon={FiInbox}
                message="No se encontraron solicitudes que coincidan con los criterios de búsqueda."
              />
            ) : (
              filtradasPagina.map((item) => {
                const isAprobada = item.tipoLimiteEstadoId === ESTADO_APROBADA;
                const isPendiente = Number(item.tipoLimiteEstadoId) === ESTADO_PENDIENTE;
                const tono = tonoDeEstado("solicitud", item.tipoLimiteEstadoId);

                // La previsualización del documento es solo para solicitudes
                // pendientes: en los demás estados la operación ya se resolvió.
                const modeloDocumentoId = modeloDocumentoIdPorCadena.get(String(item.cadenavalorid));
                const parametrosModelo = parametrosPorModelo.get(Number(modeloDocumentoId));
                const tieneApoderadoFirmante = apoderadoFirmantePorSocio.get(Number(item.socioid));
                const modeloDocumento = isPendiente
                  ? evaluarModeloDocumento({
                      solicitud: item,
                      modeloDocumentoId,
                      parametrosCatalogo: parametrosModelo,
                      tieneApoderadoFirmante,
                    })
                  : null;
                const faltantesConfiguracion = isAprobada ? faltantesConfiguracionDe(item) : [];
                const configuracionIncompleta = faltantesConfiguracion === null || faltantesConfiguracion.length > 0;
                const faltaContactoSinMigrar = item.faltantesContacto.length > 0 && !item.legajoMigrado;

                return (
                  <div
                    key={item.id}
                    data-fila
                    className={`${styles.row} ${permisoRevisar.habilitado ? styles.rowClickable : ""}`}
                    data-tono={tono}
                    onClick={permisoRevisar.habilitado ? () => setSolicitudDetalle(item) : undefined}
                    title={permisoRevisar.habilitado ? "Ver detalle de la solicitud" : undefined}
                  >
                    <div className={styles.rowAvatar}>
                      {getIniciales(item.cliente)}
                    </div>

                    <div className={styles.rowIdentity}>
                      <span className={styles.rowClientName}>{item.cliente}</span>
                      <span className={styles.rowMeta}>
                        N°{item.id} · {item.lineaNombre || item.tipo} · CUIT {item.cuit}
                      </span>
                      <span className={styles.rowChips}>
                        {item.cadenaNombre && (
                          <span className={styles.rowCadena} title={item.cadenaNombreCompleto || item.cadenaNombre}>
                            {item.cadenaNombre}
                          </span>
                        )}
                        <span className={styles.rowChip}>
                          <FiClock aria-hidden="true" /> Creada {formatearFechaHoraFila(item.creadoISO)}
                        </span>
                        <Badge
                          tono={item.legajoMigrado ? "exito" : "advertencia"}
                          icono={item.legajoMigrado ? <FiCheck /> : <FiFolder />}
                        >
                          {item.legajoMigrado ? "Migrado a SGR+" : "Sin migrar a SGR+"}
                        </Badge>
                      </span>
                    </div>

                    <Badge
                      tono={tono}
                      tamano="md"
                      punto
                      className={styles.rowPill}
                      title={esPorConfirmar(item.tipoLimiteEstadoId) ? item.estado : undefined}
                    >
                      {esPorConfirmar(item.tipoLimiteEstadoId) ? ESTADO_TEXTO_CORTO_POR_CONFIRMAR : item.estado}
                    </Badge>

                    <div className={styles.rowAmountBlock}>
                      <span className={styles.rowAmountLabel}>Monto</span>
                      <span className={styles.rowAmount}>
                        {item.moneda || "$"} {item.monto}
                      </span>
                    </div>

                    <div className={styles.rowSpacer} />

                    {/* "Ver detalle" ya no es un botón acá: toda la fila lo abre
                        (ver onClick arriba) - el chevron solo la señaliza. Los
                        botones que quedan son decisiones reales, por eso cortan
                        la propagación del click para no disparar el detalle
                        encima. */}
                    <div className={styles.rowActions} onClick={(e) => e.stopPropagation()}>
                      {/* Siempre seguido de otra acción (CRITERIOS si el admin
                          está restringido, ACEPTAR/RECHAZAR si no), así que el
                          divisor va sin condición extra. */}
                      {isPendiente && !isRestricted && previsualizarVisible && (
                        <>
                          <ConPermiso tarea={TAREAS.MisPendientes} control="grdSolicitudes.PrevisualizarDoc">
                            <BotonIcono
                              variant="suave"
                              tamano="lg"
                              icon={FiFileText}
                              onClick={() => abrirModeloDocumento(item, modeloDocumentoId, parametrosModelo, tieneApoderadoFirmante)}
                              title={modeloDocumento.motivo || "Previsualizar documento"}
                              isLoading={pendienteModeloDocumentoId === item.id}
                              atenuado={!modeloDocumento.disponible}
                            />
                          </ConPermiso>
                          <span className={styles.actionsDivider} />
                        </>
                      )}
                      {isRestricted ? (
                        <ConPermiso tarea={TAREAS.MisPendientes} control="grdSolicitudes.Criterios">
                          <Button
                            onClick={() => setSolicitudCda(item)}
                            variant="secundario"
                            tamano="sm"
                          >
                            <FiList /> CRITERIOS
                          </Button>
                        </ConPermiso>
                      ) : (
                        <>
                          {isAprobada && (
                            <ConPermiso tarea={TAREAS.MisPendientes} control="grdSolicitudes.Migrar">
                              <Button
                                onClick={() => handleReintentarMigracion(item)}
                                variant="secundario"
                                tamano="sm"
                                title={
                                  faltaContactoSinMigrar
                                    ? `La empresa todavía no tiene ${item.faltantesContacto.join(" ni ")}`
                                    : configuracionIncompleta
                                      ? textoFaltantesConfiguracion(faltantesConfiguracion)
                                      : "Reintentar la migración de esta línea a SGR+"
                                }
                                disabled={migrarLineaMutation.isPending || faltaContactoSinMigrar || configuracionIncompleta}
                              >
                                <FiRefreshCw /> MIGRAR
                              </Button>
                            </ConPermiso>
                          )}

                          {permisoRevisar.visible && (
                            <Button
                              onClick={() => setSolicitudDetalle(item)}
                              variant="secundario"
                              tamano="sm"
                              disabled={!permisoRevisar.habilitado}
                              title={
                                !permisoRevisar.habilitado
                                  ? TEXTO_SIN_PERMISO
                                  : isPendiente
                                    ? "Revisar el legajo y decidir la solicitud"
                                    : "Ver el detalle de la solicitud"
                              }
                            >
                              <FiEye /> REVISAR
                            </Button>
                          )}
                        </>
                      )}
                    </div>

                    {permisoRevisar.habilitado && <FiChevronRight className={styles.rowChevron} />}
                  </div>
                );
              })
            )}
          </div>

          {!loading && filtradas.length > 0 && (
            <div className={styles.paginacionPie}>
              <Paginacion
                page={paginaActual}
                onPageChange={setPagina}
                hasMoreData={paginaActual < totalPaginas}
                knownEndPage={totalPaginas}
                totalItems={filtradas.length}
                pageSize={filasPorPagina}
                itemLabel="solicitudes"
              />
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={filtrosAbiertos}
        onClose={() => setFiltrosAbiertos(false)}
        title="Filtros"
        subtitle="Cadena, estado, fechas y orden de la lista."
        icono={<FiSliders />}
        maxWidth="480px"
        footer={
          <Button variant="primario" onClick={() => setFiltrosAbiertos(false)}>
            Ver {filtradas.length} solicitudes
          </Button>
        }
      >
        <div className={styles.filtrosHoja}>
          {fichaCadena}
          {filtros}
        </div>
      </Modal>

      <SolicitudPanel
        key={solicitudDetalleActual?.id ?? "ninguna"}
        isOpen={!!solicitudDetalleActual}
        onClose={() => setSolicitudDetalle(null)}
        solicitud={solicitudDetalleActual}
        soloLectura={isRestricted}
        pausado={!!solicitudCda || !!solicitudARechazar || !!empresaActividad}
        modeloDocumento={modeloDocumentoDetalle}
        faltantesConfiguracion={solicitudDetalleActual ? faltantesConfiguracionDe(solicitudDetalleActual) : null}
        cargandoDocumento={pendienteModeloDocumentoId === solicitudDetalleActual?.id}
        decidiendo={actualizarEstadoMutation.isPending}
        migrando={migrarLineaMutation.isPending}
        onAceptar={() => handleAceptar(solicitudDetalleActual)}
        onRechazar={() => handleRechazar(solicitudDetalleActual)}
        onMigrar={() => handleReintentarMigracion(solicitudDetalleActual)}
        onDocumento={() => abrirModeloDocumento(solicitudDetalleActual, ...argumentosDocumentoDetalle)}
        onVerCriterios={() => setSolicitudCda(solicitudDetalleActual)}
        onVerActividad={() => setEmpresaActividad(solicitudDetalleActual)}
      />

      <ActividadSocioModal
        isOpen={!!empresaActividad}
        onClose={() => setEmpresaActividad(null)}
        cuit={empresaActividad?.cuit}
        denominacion={empresaActividad?.cliente}
      />

      <CriteriosAceptacionModal
        isOpen={!!solicitudCda}
        onClose={() => setSolicitudCda(null)}
        solicitud={solicitudCda}
      />

      <RechazarSolicitudModal
        key={solicitudARechazar?.id ?? "none"}
        isOpen={!!solicitudARechazar}
        onClose={() => setSolicitudARechazar(null)}
        onConfirm={handleConfirmarRechazo}
        solicitud={solicitudARechazar}
        isLoading={actualizarEstadoMutation.isPending}
      />

      {/* Value Chain Selection Modal */}
      <Modal
        isOpen={isChainModalOpen}
        onClose={() => setIsChainModalOpen(false)}
        title="Elegí una cadena de valor"
        subtitle="El tablero muestra las solicitudes de la cadena que elijas."
        icono={<FiLayers />}
        maxWidth="640px"
        footer={
          <Button variant="neutro" onClick={() => setIsChainModalOpen(false)}>
            Cancelar
          </Button>
        }
      >
        <div className={styles.modalChainContent}>
          <CampoBusqueda
            className={styles.modalSearchWrap}
            placeholder="Buscar por denominación o referencia"
            value={chainSearchQuery}
            onChange={(e) => setChainSearchQuery(e.target.value)}
            onLimpiar={() => setChainSearchQuery("")}
          />

          <button
            type="button"
            className={`${styles.chainCardModal} ${selectedCadenaId === "all" ? styles.chainCardActive : ""}`}
            onClick={() => {
              handleSelectCadena("all");
              setIsChainModalOpen(false);
            }}
          >
            <span className={styles.chainCardLogo}>
              <FiGlobe />
            </span>
            <span className={styles.chainCardModalInfo}>
              <strong>Todas las cadenas</strong>
              <span>Consolidado general de solicitudes</span>
            </span>
            {selectedCadenaId === "all" && (
              <span className={styles.chainCardActual}>
                <FiCheck /> Actual
              </span>
            )}
            <FiChevronRight className={styles.chainCardChevron} aria-hidden="true" />
          </button>

          {(() => {
            const filtradas = visibleCadenas.filter((c) => {
              const denom = (c.denominacion || "").toLowerCase();
              const ref = (c.referencia || "").toLowerCase();
              const q = chainSearchQuery.toLowerCase();
              return denom.includes(q) || ref.includes(q);
            });
            return (
              <>
                <div className={styles.chainSeccion}>
                  <span>Cadenas</span>
                  <span className={styles.chainSeccionContador}>{filtradas.length}</span>
                  <span className={styles.chainSeccionLinea} aria-hidden="true" />
                </div>
                {filtradas.length === 0 && (
                  <p className={styles.chainVacio}>Ninguna cadena coincide con la búsqueda.</p>
                )}
                {filtradas.map((c) => {
                  const id = String(c.cadenavalorid || c.CadenaValorID);
                  const isSelected = String(selectedCadenaId) === id;
                  return (
                    <button
                      type="button"
                      key={id}
                      className={`${styles.chainCardModal} ${isSelected ? styles.chainCardActive : ""}`}
                      onClick={() => {
                        handleSelectCadena(id);
                        setIsChainModalOpen(false);
                      }}
                    >
                      <span className={styles.chainCardLogo}>
                        {c.logo ? (
                          <img
                            src={
                              c.logo.startsWith("data:") || c.logo.startsWith("http")
                                ? c.logo
                                : `data:image/png;base64,${c.logo}`
                            }
                            alt={c.denominacion}
                          />
                        ) : (
                          obtenerInicialesEmpresa(c.denominacion || "?")
                        )}
                      </span>
                      <span className={styles.chainCardModalInfo}>
                        <strong>{c.denominacion}</strong>
                        <span>{c.referencia || `ID: #${id}`}</span>
                      </span>
                      {isSelected && (
                        <span className={styles.chainCardActual}>
                          <FiCheck /> Actual
                        </span>
                      )}
                      <FiChevronRight className={styles.chainCardChevron} aria-hidden="true" />
                    </button>
                  );
                })}
              </>
            );
          })()}
        </div>
      </Modal>
    </div>
  );
}

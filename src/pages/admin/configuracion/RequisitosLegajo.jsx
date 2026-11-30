import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  FiAlertCircle,
  FiBook,
  FiBriefcase,
  FiCheck,
  FiFileText,
  FiGlobe,
  FiGrid,
  FiInbox,
  FiLock,
  FiPlus,
  FiRotateCcw,
  FiSearch,
  FiUsers,
} from "react-icons/fi";
import { toast } from "sonner";
import { Button, Skeleton } from "../../../components/ui";
import { CadenaSelectCard } from "../../../components/features/admin/CadenaSelectCard/CadenaSelectCard";
import { TipoRelacionSocioModal } from "../../../components/features/admin/TipoRelacionSocioModal/TipoRelacionSocioModal";
import { TipoDocumentoArchivoModal } from "../../../components/features/admin/TipoDocumentoArchivoModal/TipoDocumentoArchivoModal";
import { ConfirmacionModal } from "../../../components/features/shared/ConfirmacionModal/ConfirmacionModal";
import { useTiposRelacionSocioActivos, useRelationMetadata } from "../../../hooks/useTipoRelacionSocio";
import { useTiposDocumentoArchivoActivos, useDocumentMetadata } from "../../../hooks/useTipoDocumentoArchivo";
import { useDocumentosPorRelacion, useGuardarDocumentosDeRelacion } from "../../../hooks/useDocumentosPorRelacion";
import { useObtenerTodasWebConEstado } from "../../../hooks/useCadenaValor";
import { useRequisitos } from "../../../hooks/useRequisitos";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { esAdminGeneralToken } from "../../../api/tokenApi";
import { TABS_TIPO_PERSONA, esRelacionVisible, normalizarCatalogoActivo } from "../../../utils/relacionesTercerosUtils";
import { DOCUMENTOS_REQUISITOS } from "../../../constants/documentosRequisitos";
import { TIPOS_DOCUMENTO_ARCHIVO } from "../../../constants/tiposDocumentoArchivo";
import { mensajeNegocio } from "../../../utils/mensajesError";
import { MatrizRequisitos } from "./requisitosLegajo/MatrizRequisitos";
import { VistaMobile } from "./requisitosLegajo/VistaMobile";
import {
  NO_SE_PIDE,
  cambiosDeCadena,
  cambiosDeTerceros,
  copiar,
  detallePorTipo,
  etiquetaTipo,
  idDeRelacion,
  normalizarDocumentosActivos,
  ordenDocumentoPersona,
  resumenPedidos,
} from "./requisitosLegajo/requisitosLegajoUtils";
import styles from "./requisitosLegajo/RequisitosLegajo.module.css";

const MQ_MOBILE = "(max-width: 47.99rem)";
const suscribirMobile = (avisar) => {
  const mq = window.matchMedia(MQ_MOBILE);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
};
const useEsMobile = () =>
  useSyncExternalStore(suscribirMobile, () => window.matchMedia(MQ_MOBILE).matches, () => false);

const comoLista = (data) => (Array.isArray(data) ? data : data?.items || data?.data || []);

const FILTROS = [
  { id: "todo", texto: "Todo" },
  { id: "pedidos", texto: "Solo pedidos" },
  { id: "cambios", texto: "Con cambios" },
];

const MatrizCargando = () => (
  <div className={styles.cargando}>
    {Array.from({ length: 8 }).map((_, i) => (
      <Skeleton key={i} height="2.6rem" width="100%" radius="0.6rem" />
    ))}
  </div>
);

// Relaciones de terceros y Tipos de documento en una sola pantalla: la
// parametrización por cadena (documentos de la empresa y terceros por tipo
// de persona), los documentos de cada tercero (globales) y el catálogo.
export default function RequisitosLegajo() {
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const esMobile = useEsMobile();
  const [solapa, setSolapa] = useState("cadena");
  const [filtro, setFiltro] = useState("todo");
  const [busqueda, setBusqueda] = useState("");

  // ── Catálogos ──
  const { data: relacionesData, isLoading: cargandoRelaciones } = useTiposRelacionSocioActivos();
  const {
    data: documentosData,
    isLoading: cargandoDocumentos,
    isError: errorDocumentos,
  } = useTiposDocumentoArchivoActivos();
  const relacionesCatalogo = useMemo(
    () => (verificando ? [] : normalizarCatalogoActivo(relacionesData)),
    [relacionesData, verificando],
  );
  const documentosCatalogo = useMemo(
    () => (verificando ? [] : normalizarDocumentosActivos(documentosData).sort(ordenDocumentoPersona)),
    [documentosData, verificando],
  );
  const { relationMetadata } = useRelationMetadata();
  const { tituloDe, estaHabilitado } = useDocumentMetadata();

  // ── Parametrización de la cadena ──
  const [cadenaId, setCadenaId] = useState("");
  const [cadenaPendiente, setCadenaPendiente] = useState(null);
  const [configLocal, setConfigLocal] = useState(null);
  const [requisitosSincronizados, setRequisitosSincronizados] = useState(null);
  const { data: cadenasData, isLoading: cargandoCadenas } = useObtenerTodasWebConEstado();
  const cadenas = verificando ? [] : comoLista(cadenasData);
  const { requisitos, updateRequisitos, isLoading: cargandoRequisitos } = useRequisitos(cadenaId);

  // Se copia recién cuando terminó de cargar: mientras carga, useRequisitos
  // devuelve valores por defecto que no son los de esta cadena.
  if (cadenaId && requisitos && !cargandoRequisitos && requisitos !== requisitosSincronizados) {
    setRequisitosSincronizados(requisitos);
    setConfigLocal(copiar(requisitos));
  }

  // ── Documentos de terceros (globales) ──
  const {
    configuracion,
    isLoading: cargandoTerceros,
    isError: errorTerceros,
  } = useDocumentosPorRelacion();
  const { mutateAsync: guardarDocumentosDeRelacion } = useGuardarDocumentosDeRelacion();
  const [docsLocal, setDocsLocal] = useState(null);
  const [docsSincronizados, setDocsSincronizados] = useState(null);
  if (!cargandoTerceros && configuracion !== docsSincronizados) {
    // Al volver a consultar (por ejemplo después de un guardado con error en
    // alguna relación) se conservan las relaciones que seguían con cambios.
    const siguiente = copiar(configuracion);
    if (docsLocal && docsSincronizados) {
      Object.keys(docsLocal).forEach((rel) => {
        if (JSON.stringify(docsLocal[rel]) !== JSON.stringify(docsSincronizados[rel] ?? {})) {
          siguiente[rel] = docsLocal[rel];
        }
      });
    }
    setDocsSincronizados(configuracion);
    setDocsLocal(siguiente);
  }
  const soloLecturaTerceros = !esAdminGeneralToken() || errorTerceros;

  // ── Catálogo: alta y renombre ──
  const [modalRelacion, setModalRelacion] = useState(null);
  const [modalDocumento, setModalDocumento] = useState(null);
  const renombrarRelacion = (id) => {
    const item = relacionesCatalogo.find((r) => r.id === id);
    if (item) setModalRelacion({ item: { tiporelacionsocioid: item.id, descripcion: item.descripcion } });
  };
  const renombrarDocumento = (id) => {
    const item = documentosCatalogo.find((d) => d.id === id);
    if (item) setModalDocumento({ item: { tipodocumentoarchivoid: item.id, descripcion: item.descripcion } });
  };

  // ── Guardado ──
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const listaCambiosCadena = cambiosDeCadena(configLocal, requisitos && cadenaId ? requisitos : null);
  const listaCambiosTerceros = errorTerceros ? [] : cambiosDeTerceros(docsLocal, configuracion);
  const totalCambios = listaCambiosCadena.length + listaCambiosTerceros.length;
  const tiposConCambios = new Set(listaCambiosCadena.map((c) => c.tipo));
  const nombreCadena = cadenas.find((c) => String(c.cadenavalorid) === String(cadenaId))?.denominacion || "la cadena";

  const cambiarCadena = (valor) => {
    const id = String(valor);
    if (id === cadenaId) return;
    if (listaCambiosCadena.length > 0) {
      setCadenaPendiente(id);
      return;
    }
    setCadenaId(id);
    setConfigLocal(null);
    setRequisitosSincronizados(null);
  };

  const confirmarCambioDeCadena = () => {
    setCadenaId(cadenaPendiente);
    setConfigLocal(null);
    setRequisitosSincronizados(null);
    setCadenaPendiente(null);
  };

  const restablecer = () => {
    if (requisitos && cadenaId) setConfigLocal(copiar(requisitos));
    setDocsLocal(copiar(configuracion));
    toast.success("Se volvió a la última configuración guardada");
  };

  const guardar = async () => {
    setGuardando(true);
    const fallidos = [];
    if (listaCambiosCadena.length > 0) {
      try {
        await new Promise((resolve, reject) =>
          updateRequisitos(configLocal, { onSuccess: resolve, onError: reject }),
        );
      } catch (error) {
        fallidos.push({ que: `los requisitos de ${nombreCadena}`, error });
      }
    }
    const relacionesConCambios = [...new Set(listaCambiosTerceros.map((c) => c.relacionId))];
    for (const relacionId of relacionesConCambios) {
      const valores = Object.fromEntries(
        listaCambiosTerceros
          .filter((c) => c.relacionId === relacionId)
          .map((c) => [c.documentoId, docsLocal[relacionId]?.[c.documentoId] ?? NO_SE_PIDE]),
      );
      try {
        await guardarDocumentosDeRelacion({ tipoRelacionSocioId: relacionId, valores });
      } catch (error) {
        const nombre = relacionesCatalogo.find((r) => r.id === relacionId)?.descripcion || `#${relacionId}`;
        fallidos.push({ que: `los documentos de ${nombre}`, error });
      }
    }
    setGuardando(false);
    setConfirmacionAbierta(false);
    if (fallidos.length === 0) {
      toast.success("Requisitos guardados");
    } else {
      toast.error(`No se pudieron guardar ${fallidos.map((f) => f.que).join(" ni ")}`, {
        description: mensajeNegocio(fallidos[0].error, "Revisá la configuración y volvé a intentar."),
      });
    }
  };

  // ── Modelo compartido por la matriz (escritorio) y las listas (mobile) ──
  const docsEmpresa = errorDocumentos
    ? []
    : DOCUMENTOS_REQUISITOS.filter(({ key }) => estaHabilitado(key)).map(({ key, desc }) => ({
        clave: key,
        id: Number(TIPOS_DOCUMENTO_ARCHIVO[key]),
        titulo: tituloDe(key) || key,
        desc,
      }));
  const relaciones = relationMetadata.map(({ key, title, desc }) => ({
    clave: key,
    id: idDeRelacion(key),
    titulo: title,
    desc,
  }));
  const relacionesCatalogoIds = new Set(relacionesCatalogo.map((r) => r.id));
  const documentosCatalogoIds = new Set(documentosCatalogo.map((d) => d.id));

  const valorCadena = (tipo, grupo, clave) => configLocal?.[tipo]?.[grupo]?.[clave] ?? NO_SE_PIDE;
  const guardadoCadena = (tipo, grupo, clave) => requisitos?.[tipo]?.[grupo]?.[clave] ?? NO_SE_PIDE;
  const cambiarCadenaValores = (cambios) =>
    setConfigLocal((prev) => {
      if (!prev) return prev;
      const siguiente = { ...prev };
      cambios.forEach(({ tipo, grupo, clave, valor }) => {
        siguiente[tipo] = { ...siguiente[tipo], [grupo]: { ...siguiente[tipo]?.[grupo], [clave]: valor } };
      });
      return siguiente;
    });
  const valorTercero = (rel, doc) => docsLocal?.[rel]?.[doc] ?? NO_SE_PIDE;
  const guardadoTercero = (rel, doc) => configuracion?.[rel]?.[doc] ?? NO_SE_PIDE;
  const cambiarTerceroValores = (cambios) =>
    setDocsLocal((prev) => {
      const siguiente = { ...prev };
      cambios.forEach(({ rel, doc, valor }) => {
        siguiente[rel] = { ...siguiente[rel], [doc]: valor };
      });
      return siguiente;
    });

  const modelo = {
    cadenaSeleccionada: Boolean(cadenaId && configLocal),
    docsEmpresa,
    relaciones,
    relacionesCatalogo,
    relacionesCatalogoIds,
    documentosCatalogo,
    documentosPersona: documentosCatalogo,
    tiposConCambios,
    soloLecturaTerceros,
    valorCadena,
    guardadoCadena,
    cambiarCadena: (tipo, grupo, clave, valor) => cambiarCadenaValores([{ tipo, grupo, clave, valor }]),
    valorTercero,
    guardadoTercero,
    cambiarTercero: (rel, doc, valor) => cambiarTerceroValores([{ rel, doc, valor }]),
    resumenTercero: (rel) => resumenPedidos(docsLocal?.[rel]),
    renombrarRelacion,
    renombrarDocumento,
    activarRelacion: () => setModalRelacion({ item: null }),
    activarDocumento: () => setModalDocumento({ item: null }),
  };

  if (bloqueado) return null;

  // ── Filtro de filas (escritorio) ──
  const termino = busqueda.trim().toLowerCase();
  const pasaFiltro = (titulo, id, valores, cambiada) =>
    (!termino || titulo.toLowerCase().includes(termino) || String(id ?? "").includes(termino)) &&
    (filtro === "todo" || (filtro === "pedidos" ? valores.some((v) => v) : cambiada));

  const filasCadena = (grupo, lista) =>
    lista
      .filter((fila) => {
        const tipos = TABS_TIPO_PERSONA.filter((t) => grupo !== "relaciones" || esRelacionVisible(fila.clave, t.id));
        return pasaFiltro(
          fila.titulo,
          fila.id,
          tipos.map((t) => valorCadena(t.id, grupo, fila.clave)),
          listaCambiosCadena.some((c) => c.grupo === grupo && c.clave === fila.clave),
        );
      })
      .map((fila) => ({
        id: fila.clave,
        titulo: fila.titulo,
        idCatalogo: fila.id,
        sub:
          grupo === "relaciones" && relacionesCatalogoIds.has(fila.id) ? (
            <button type="button" className={styles.botonTexto} onClick={() => setSolapa("terceros")}>
              <FiFileText aria-hidden="true" /> Documentos: {resumenPedidos(docsLocal?.[fila.id])}
            </button>
          ) : null,
        onRenombrar:
          grupo === "relaciones"
            ? relacionesCatalogoIds.has(fila.id) && (() => renombrarRelacion(fila.id))
            : documentosCatalogoIds.has(fila.id) && (() => renombrarDocumento(fila.id)),
        valor: (tipo) =>
          grupo === "relaciones" && !esRelacionVisible(fila.clave, tipo) ? null : valorCadena(tipo, grupo, fila.clave),
        guardado: (tipo) => guardadoCadena(tipo, grupo, fila.clave),
        onCambiar: (tipo, valor) => cambiarCadenaValores([{ tipo, grupo, clave: fila.clave, valor }]),
      }));

  const aplicarColumnaCadena = (grupo, lista) => (tipo, valor) =>
    cambiarCadenaValores(
      lista
        .filter((f) => grupo !== "relaciones" || esRelacionVisible(f.clave, tipo))
        .map((f) => ({ tipo, grupo, clave: f.clave, valor })),
    );
  const aplicarFilaCadena = (grupo) => (fila, valor) =>
    cambiarCadenaValores(
      TABS_TIPO_PERSONA.filter((t) => grupo !== "relaciones" || esRelacionVisible(fila.id, t.id)).map((t) => ({
        tipo: t.id,
        grupo,
        clave: fila.id,
        valor,
      })),
    );

  const columnasTipos = TABS_TIPO_PERSONA.map((t) => ({
    id: t.id,
    etiqueta: t.label,
    marca: tiposConCambios.has(t.id) ? <i className={styles.puntoCambio} aria-label="con cambios" /> : null,
  }));

  const filasTerceros = documentosCatalogo
    .filter((doc) =>
      pasaFiltro(
        doc.descripcion,
        doc.id,
        relacionesCatalogo.map((r) => valorTercero(r.id, doc.id)),
        listaCambiosTerceros.some((c) => c.documentoId === doc.id),
      ),
    )
    .map((doc) => ({
      id: doc.id,
      titulo: doc.descripcion || `Documento #${doc.id}`,
      idCatalogo: doc.id,
      onRenombrar: () => renombrarDocumento(doc.id),
      valor: (rel) => valorTercero(rel, doc.id),
      guardado: (rel) => guardadoTercero(rel, doc.id),
      onCambiar: (rel, valor) => cambiarTerceroValores([{ rel, doc: doc.id, valor }]),
    }));

  const botonActivarDocumento = (
    <button type="button" className={styles.botonTexto} onClick={modelo.activarDocumento}>
      <FiPlus aria-hidden="true" /> Activar documento del catálogo SGR+
    </button>
  );

  const renderPorCadena = () => {
    if (!cadenaId) {
      return (
        <>
          <div className={styles.aviso}>
            <FiInbox aria-hidden="true" />
            Elegí una cadena de valor para ver y cambiar qué pide en el legajo, según el tipo de persona.
          </div>
          <MatrizRequisitos
            editable={false}
            columnas={columnasTipos}
            grupos={[
              {
                id: "documentos",
                titulo: "Documentos de la empresa",
                icono: <FiBriefcase aria-hidden="true" />,
                filas: filasCadena("documentos", docsEmpresa),
                alPie: botonActivarDocumento,
              },
              {
                id: "relaciones",
                titulo: "Terceros que se declaran",
                icono: <FiUsers aria-hidden="true" />,
                filas: filasCadena("relaciones", relaciones),
                alPie: (
                  <button type="button" className={styles.botonTexto} onClick={modelo.activarRelacion}>
                    <FiPlus aria-hidden="true" /> Activar relación del catálogo SGR+
                  </button>
                ),
              },
            ]}
          />
        </>
      );
    }
    if (cargandoRequisitos || !configLocal) return <MatrizCargando />;
    return (
      <MatrizRequisitos
        columnas={columnasTipos}
        deshabilitada={guardando}
        grupos={[
          {
            id: "documentos",
            titulo: "Documentos de la empresa",
            tituloCorto: "Documentos",
            icono: <FiBriefcase aria-hidden="true" />,
            filas: filasCadena("documentos", docsEmpresa),
            vacio: errorDocumentos
              ? "No pudimos cargar los documentos activados. Probá de nuevo en un rato."
              : "Ningún documento coincide con el filtro.",
            onAplicarColumna: aplicarColumnaCadena("documentos", docsEmpresa),
            onAplicarFila: aplicarFilaCadena("documentos"),
            alPie: botonActivarDocumento,
          },
          {
            id: "relaciones",
            titulo: "Terceros que se declaran",
            tituloCorto: "Terceros",
            icono: <FiUsers aria-hidden="true" />,
            filas: filasCadena("relaciones", relaciones),
            vacio: "Ninguna relación coincide con el filtro.",
            onAplicarColumna: aplicarColumnaCadena("relaciones", relaciones),
            onAplicarFila: aplicarFilaCadena("relaciones"),
            alPie: (
              <button type="button" className={styles.botonTexto} onClick={modelo.activarRelacion}>
                <FiPlus aria-hidden="true" /> Activar relación del catálogo SGR+
              </button>
            ),
          },
        ]}
      />
    );
  };

  const renderTerceros = () => {
    if (cargandoTerceros || cargandoDocumentos || cargandoRelaciones || verificando) return <MatrizCargando />;
    if (errorTerceros || errorDocumentos) {
      return (
        <div className={styles.vacio}>
          <FiAlertCircle aria-hidden="true" />
          <span>
            {errorTerceros
              ? "No pudimos cargar los documentos configurados para los terceros. Probá de nuevo en un rato."
              : "No pudimos cargar los documentos activados. Probá de nuevo en un rato."}
          </span>
        </div>
      );
    }
    return (
      <MatrizRequisitos
        editable
        deshabilitada={soloLecturaTerceros || guardando}
        columnas={relacionesCatalogo.map((r) => ({
          id: r.id,
          etiqueta: r.descripcion || `#${r.id}`,
          onRenombrar: () => renombrarRelacion(r.id),
        }))}
        grupos={[
          {
            id: "documentos",
            titulo: "Documentos de la persona",
            tituloCorto: "Documentos",
            icono: <FiFileText aria-hidden="true" />,
            filas: filasTerceros,
            vacio: "Ningún documento coincide con el filtro.",
            onAplicarColumna: soloLecturaTerceros
              ? null
              : (rel, valor) =>
                  cambiarTerceroValores(filasTerceros.map((f) => ({ rel, doc: f.id, valor }))),
            onAplicarFila: soloLecturaTerceros
              ? null
              : (fila, valor) =>
                  cambiarTerceroValores(relacionesCatalogo.map((r) => ({ rel: r.id, doc: fila.id, valor }))),
            alPie: botonActivarDocumento,
          },
        ]}
        pie={{
          titulo: "Lo que se pide",
          valor: (rel) => <span className={styles.resumenColumna}>{resumenPedidos(docsLocal?.[rel])}</span>,
        }}
      />
    );
  };

  const detalleCambios = [
    listaCambiosCadena.length > 0 && detallePorTipo(listaCambiosCadena),
    listaCambiosTerceros.length > 0 &&
      `${listaCambiosTerceros.length} en documentos de terceros (todas las cadenas)`,
  ]
    .filter(Boolean)
    .join(" · ");

  const solapas = esMobile
    ? [
        { id: "cadena", texto: "Por cadena", icono: <FiGrid aria-hidden="true" /> },
        { id: "catalogo", texto: "Catálogo SGR+", icono: <FiBook aria-hidden="true" /> },
      ]
    : [
        { id: "cadena", texto: "Por cadena", icono: <FiGrid aria-hidden="true" /> },
        { id: "terceros", texto: "Documentos de terceros", icono: <FiUsers aria-hidden="true" /> },
      ];
  const solapaActiva = solapas.some((s) => s.id === solapa) ? solapa : "cadena";
  const conCadena = solapaActiva === "cadena";

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Requisitos del legajo</h1>
          <p>
            {solapaActiva === "terceros"
              ? "Qué documentos se le piden a cada persona según su relación con la empresa."
              : esMobile
                ? "Qué se le pide a la empresa y a sus terceros."
                : "Clic en una celda para cambiarla: no se pide → opcional → obligatorio."}
          </p>
        </div>
        {conCadena && (
          <div className={styles.selectorCadena}>
            {cargandoCadenas || verificando ? (
              <Skeleton height="3rem" width="100%" radius="0.75rem" />
            ) : (
              <CadenaSelectCard
                options={cadenas}
                value={cadenaId}
                onChange={cambiarCadena}
                placeholder="Elegí una cadena de valor"
                compacta
              />
            )}
          </div>
        )}
      </div>

      <div className={styles.solapas} role="tablist">
        {solapas.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={solapaActiva === s.id}
            className={`${styles.solapa} ${solapaActiva === s.id ? styles.solapaActiva : ""}`}
            onClick={() => setSolapa(s.id)}
          >
            {s.icono}
            {s.texto}
            {s.id === "terceros" && listaCambiosTerceros.length > 0 && <i className={styles.puntoCambio} />}
          </button>
        ))}
      </div>

      {esMobile ? (
        <VistaMobile modelo={modelo} solapa={solapaActiva} />
      ) : (
        <>
          {solapaActiva === "terceros" && (
            <div className={styles.alcance}>
              <FiGlobe aria-hidden="true" />
              <span>
                <b>Vale para todas las cadenas.</b> Una persona con dos relaciones (por ejemplo accionista y fiador)
                carga en cada una lo de esa relación; un archivo ya cargado cuenta para las dos.
              </span>
            </div>
          )}
          {solapaActiva === "terceros" && soloLecturaTerceros && !errorTerceros && (
            <div className={styles.aviso}>
              <FiLock aria-hidden="true" /> Solo un administrador general puede cambiar los documentos de los
              terceros.
            </div>
          )}
          <div className={styles.herramientas}>
            <label className={styles.buscador}>
              <FiSearch aria-hidden="true" />
              <input
                type="text"
                placeholder="Filtrar por nombre o ID"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                aria-label="Filtrar filas por nombre o ID"
              />
            </label>
            <div className={styles.filtros} role="radiogroup" aria-label="Qué filas mostrar">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={filtro === f.id}
                  className={`${styles.filtro} ${filtro === f.id ? styles.filtroActivo : ""}`}
                  onClick={() => setFiltro(f.id)}
                >
                  {f.texto}
                  {f.id === "cambios" && totalCambios > 0 && ` · ${totalCambios}`}
                </button>
              ))}
            </div>
            <span className={styles.leyenda} aria-hidden="true">
              <span>
                <i className={styles.leyendaObligatorio} /> Obligatorio
              </span>
              <span>
                <i className={styles.leyendaOpcional} /> Opcional
              </span>
              <span>
                <i className={styles.leyendaNo} /> No se pide
              </span>
            </span>
          </div>
          <div className={styles.matrizContenedor}>
            {solapaActiva === "terceros" ? renderTerceros() : renderPorCadena()}
          </div>
        </>
      )}

      {(!esMobile || totalCambios > 0) && (
        <div className={`${styles.barra} ${totalCambios > 0 ? styles.barraCambios : ""}`}>
          <span className={styles.barraEstado}>
            {totalCambios > 0 ? (
              <>
                <FiAlertCircle aria-hidden="true" />
                {totalCambios} cambio{totalCambios === 1 ? "" : "s"} sin guardar
              </>
            ) : (
              "Sin cambios"
            )}
          </span>
          {detalleCambios && <span className={styles.barraDetalle}>{detalleCambios}</span>}
          <span className={styles.barraAcciones}>
            <Button variant="adminNeutro" onClick={restablecer} disabled={guardando || totalCambios === 0}>
              <FiRotateCcw aria-hidden="true" /> Restablecer
            </Button>
            <Button
              variant="blue"
              onClick={() => setConfirmacionAbierta(true)}
              isLoading={guardando}
              disabled={guardando || totalCambios === 0}
            >
              <FiCheck aria-hidden="true" /> Guardar
            </Button>
          </span>
        </div>
      )}

      <ConfirmacionModal
        isOpen={confirmacionAbierta}
        onClose={() => !guardando && setConfirmacionAbierta(false)}
        onConfirm={guardar}
        titulo="Guardar requisitos"
        mensaje={
          <div className={styles.confirmacion}>
            {listaCambiosCadena.length > 0 && (
              <p>
                <b>{nombreCadena}:</b> {listaCambiosCadena.length} cambio
                {listaCambiosCadena.length === 1 ? "" : "s"} (
                {[...tiposConCambios].map(etiquetaTipo).join(", ")}).
              </p>
            )}
            {listaCambiosTerceros.length > 0 && (
              <p>
                <b>Documentos de terceros:</b> {listaCambiosTerceros.length} cambio
                {listaCambiosTerceros.length === 1 ? "" : "s"}. Se aplican a todos los legajos de todas las cadenas.
              </p>
            )}
          </div>
        }
        variant="blue"
        confirmText="Guardar"
        cancelText="Cancelar"
        confirmVariant="blue"
        cancelVariant="outlineBlue"
        isLoading={guardando}
        maxWidth="30rem"
      />

      <ConfirmacionModal
        isOpen={cadenaPendiente !== null}
        onClose={() => setCadenaPendiente(null)}
        onConfirm={confirmarCambioDeCadena}
        titulo="Cambiar de cadena"
        mensaje={`Tenés ${listaCambiosCadena.length} cambio${listaCambiosCadena.length === 1 ? "" : "s"} sin guardar en ${nombreCadena}. Si cambiás de cadena se descartan (los de documentos de terceros se mantienen).`}
        variant="blue"
        tone="warning"
        confirmText="Descartar y cambiar"
        cancelText="Seguir editando"
        confirmVariant="blue"
        cancelVariant="outlineBlue"
        maxWidth="30rem"
      />

      {modalRelacion && (
        <TipoRelacionSocioModal
          key={modalRelacion.item?.tiporelacionsocioid ?? "nueva"}
          isOpen
          onClose={() => setModalRelacion(null)}
          itemEditar={modalRelacion.item}
          idsActivos={relacionesCatalogo.map((r) => r.id)}
        />
      )}
      {modalDocumento && (
        <TipoDocumentoArchivoModal
          key={modalDocumento.item?.tipodocumentoarchivoid ?? "nuevo"}
          isOpen
          onClose={() => setModalDocumento(null)}
          itemEditar={modalDocumento.item}
          idsActivos={documentosCatalogo.map((d) => d.id)}
        />
      )}
    </div>
  );
}

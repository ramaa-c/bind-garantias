import React, { useMemo, useState, useSyncExternalStore } from "react";
import { FiAlertCircle, FiCheck, FiFileText, FiRotateCcw, FiSliders, FiUsers } from "react-icons/fi";
import { toast } from "sonner";
import { Button } from "../../../components/ui";
import { TipoRelacionSocioModal } from "../../../components/features/admin/TipoRelacionSocioModal/TipoRelacionSocioModal";
import { TipoDocumentoArchivoModal } from "../../../components/features/admin/TipoDocumentoArchivoModal/TipoDocumentoArchivoModal";
import { ConfirmacionModal } from "../../../components/ui/ConfirmacionModal/ConfirmacionModal";
import { useTiposRelacionSocioActivos } from "../../../hooks/useTipoRelacionSocio";
import { useTiposDocumentoArchivoActivos } from "../../../hooks/useTipoDocumentoArchivo";
import { useDocumentosPorRelacion, useGuardarDocumentosDeRelacion } from "../../../hooks/useDocumentosPorRelacion";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { esAdminGeneralToken } from "../../../api/tokenApi";
import { normalizarCatalogoActivo } from "../../../utils/relacionesTercerosUtils";
import { mensajeNegocio } from "../../../utils/mensajesError";
import { PestanaRelaciones } from "./requisitosLegajo/PestanaRelaciones";
import { PestanaDocumentos } from "./requisitosLegajo/PestanaDocumentos";
import { PestanaCadena } from "./requisitosLegajo/PestanaCadena";
import {
  NO_SE_PIDE,
  cambiosDeTerceros,
  copiar,
  normalizarDocumentosActivos,
  ordenDocumentoPersona,
  resumenPedidos,
} from "./requisitosLegajo/requisitosLegajoUtils";
import styles from "./requisitosLegajo/RequisitosLegajo.module.css";
import { Pestanas } from "../../../components/ui/Pestanas/Pestanas";
import { TAREAS, HABILITADO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";
import { usePermisos } from "../../../hooks/useSeguridad";

const MQ_MOBILE = "(max-width: 63.99rem)";
const suscribirMobile = (avisar) => {
  const mq = window.matchMedia(MQ_MOBILE);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
};
const useEsMobile = () =>
  useSyncExternalStore(suscribirMobile, () => window.matchMedia(MQ_MOBILE).matches, () => false);

const SOLAPAS = [
  { id: "relaciones", texto: "Relaciones de terceros", corto: "Relaciones", icono: <FiUsers aria-hidden="true" /> },
  { id: "documentos", texto: "Tipos de documento", corto: "Documentos", icono: <FiFileText aria-hidden="true" /> },
  { id: "cadena", texto: "Parametrización por cadena", corto: "Por cadena", icono: <FiSliders aria-hidden="true" /> },
];

// Relaciones de terceros, tipos de documento y la parametrización por
// cadena en una sola pantalla, cada una en su solapa. Lo que se le pide a
// cada tercero (api/TipoRelacionSocioTipoDocumento) vale para todas las
// cadenas y se edita desde Relaciones o desde Tipos de documento: las dos
// solapas comparten los cambios sin guardar.
export default function RequisitosLegajo() {
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const esMobile = useEsMobile();
  const [solapaElegida, setSolapa] = useState("relaciones");
  const { permiso, pantalla } = usePermisos();
  const pantallaRelaciones = pantalla(TAREAS.RelacionesTerceros);
  const pantallaDocumentos = pantalla(TAREAS.TiposDocumento);
  const solapasVisibles = SOLAPAS.filter(({ id }) =>
    id === "documentos"
      ? pantallaDocumentos.visible
      : id === "relaciones"
        ? pantallaRelaciones.visible
        : pantallaDocumentos.visible || pantallaRelaciones.visible,
  );
  const solapa = solapasVisibles.some(({ id }) => id === solapaElegida) ? solapaElegida : solapasVisibles[0]?.id;
  const permisoGuardarTerceros = permiso(TAREAS.TiposDocumento, "btnGuardarPorRelacion");

  const { data: relacionesData, isLoading: cargandoRelaciones } = useTiposRelacionSocioActivos();
  const {
    data: documentosData,
    isLoading: cargandoDocumentos,
    isError: errorDocumentos,
  } = useTiposDocumentoArchivoActivos();
  const relaciones = useMemo(
    () => (verificando ? [] : normalizarCatalogoActivo(relacionesData)),
    [relacionesData, verificando],
  );
  const documentos = useMemo(
    () => (verificando || errorDocumentos ? [] : normalizarDocumentosActivos(documentosData).sort(ordenDocumentoPersona)),
    [documentosData, verificando, errorDocumentos],
  );

  // ── Documentos de cada tercero (globales) ──
  const { configuracion, isLoading: cargandoTerceros, isError: errorTerceros } = useDocumentosPorRelacion();
  const { mutateAsync: guardarDocumentosDeRelacion } = useGuardarDocumentosDeRelacion();
  const [docsLocal, setDocsLocal] = useState(null);
  const [docsSincronizados, setDocsSincronizados] = useState(null);
  if (!cargandoTerceros && configuracion !== docsSincronizados) {
    // Al volver a consultar después de un guardado se conservan las
    // relaciones que seguían con cambios (por ejemplo, si una falló).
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
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cambios = errorTerceros ? [] : cambiosDeTerceros(docsLocal, configuracion);
  const relacionesConCambios = [...new Set(cambios.map((c) => c.relacionId))];
  const nombreRelacion = (id) => relaciones.find((r) => r.id === id)?.descripcion || `#${id}`;

  const tercero = {
    cargando: cargandoTerceros || !docsLocal,
    error: errorTerceros,
    soloLectura: !esAdminGeneralToken() || errorTerceros || permisoGuardarTerceros !== HABILITADO,
    guardando,
    valor: (rel, doc) => docsLocal?.[rel]?.[doc] ?? NO_SE_PIDE,
    guardado: (rel, doc) => configuracion?.[rel]?.[doc] ?? NO_SE_PIDE,
    resumen: (rel) => resumenPedidos(docsLocal?.[rel]),
    cambiar: (lista) =>
      setDocsLocal((prev) => {
        const siguiente = { ...prev };
        lista.forEach(({ rel, doc, valor }) => {
          siguiente[rel] = { ...siguiente[rel], [doc]: valor };
        });
        return siguiente;
      }),
  };

  const restablecer = () => {
    setDocsLocal(copiar(configuracion));
    toast.success("Configuración restablecida a la última guardada");
  };

  const guardar = async () => {
    setGuardando(true);
    const fallidas = [];
    for (const relacionId of relacionesConCambios) {
      const valores = Object.fromEntries(
        cambios
          .filter((c) => c.relacionId === relacionId)
          .map((c) => [c.documentoId, docsLocal[relacionId]?.[c.documentoId] ?? NO_SE_PIDE]),
      );
      try {
        await guardarDocumentosDeRelacion({ tipoRelacionSocioId: relacionId, valores });
      } catch (error) {
        fallidas.push({ relacionId, error });
      }
    }
    setGuardando(false);
    setConfirmacionAbierta(false);
    if (fallidas.length === 0) {
      toast.success("Documentos de los terceros guardados");
    } else {
      toast.error(`No se pudieron guardar los documentos de ${fallidas.map((f) => nombreRelacion(f.relacionId)).join(", ")}`, {
        description: mensajeNegocio(fallidas[0].error, "Revisá la configuración y volvé a intentar."),
      });
    }
  };

  // ── Catálogo: alta y renombre ──
  const [modalRelacion, setModalRelacion] = useState(null);
  const [modalDocumento, setModalDocumento] = useState(null);
  const renombrarRelacion = (id) => {
    const item = relaciones.find((r) => r.id === id);
    if (item) setModalRelacion({ item: { tiporelacionsocioid: item.id, descripcion: item.descripcion } });
  };
  const renombrarDocumento = (id) => {
    const item = documentos.find((d) => d.id === id);
    if (item) setModalDocumento({ item: { tipodocumentoarchivoid: item.id, descripcion: item.descripcion } });
  };

  if (bloqueado) return null;

  const pieTerceros = (
    <div className={styles.paramPie}>
      <span className={`${styles.pieEstado} ${cambios.length > 0 ? styles.pieEstadoCambios : ""}`}>
        {tercero.soloLectura && !errorTerceros ? (
          esAdminGeneralToken() ? (
            TEXTO_SIN_PERMISO
          ) : (
            "Solo un administrador general puede cambiar esta configuración"
          )
        ) : cambios.length > 0 ? (
          <>
            <FiAlertCircle aria-hidden="true" />
            {cambios.length} cambio{cambios.length === 1 ? "" : "s"} sin guardar ·{" "}
            {relacionesConCambios.map(nombreRelacion).join(", ")}
          </>
        ) : (
          "Sin cambios"
        )}
      </span>
      {!tercero.soloLectura && (
        <>
          <Button variant="neutro" onClick={restablecer} disabled={guardando || cambios.length === 0}>
            <FiRotateCcw aria-hidden="true" /> Restablecer
          </Button>
          <Button
            variant="primario"
            onClick={() => setConfirmacionAbierta(true)}
            isLoading={guardando}
            disabled={guardando || cambios.length === 0}
          >
            <FiCheck aria-hidden="true" /> Guardar
          </Button>
        </>
      )}
    </div>
  );

  const cargandoCatalogos = verificando || cargandoRelaciones || cargandoDocumentos;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Relaciones y documentos</h1>
        <p>Qué relaciones y documentos usa la web, qué se le pide a cada tercero y a la empresa en cada cadena.</p>
      </div>

      <Pestanas
        etiqueta="Secciones"
        className={styles.solapas}
        valor={solapa}
        onChange={setSolapa}
        opciones={solapasVisibles.map(({ id, texto, corto, icono }) => ({
          valor: id,
          etiqueta: texto,
          etiquetaCorta: corto,
          icono,
          contador:
            cargandoCatalogos || id === "cadena" ? undefined : id === "relaciones" ? relaciones.length : documentos.length,
          adorno: id !== "cadena" && cambios.length > 0 && <i className={styles.puntoCambio} aria-label="con cambios" />,
        }))}
      />

      {/* Las tres quedan montadas para no perder los cambios al cambiar de solapa. */}
      <div className={styles.solapaContenido} hidden={solapa !== "relaciones"}>
        <PestanaRelaciones
          relaciones={relaciones}
          documentos={documentos}
          cargando={cargandoCatalogos}
          tercero={tercero}
          pie={pieTerceros}
          onRenombrar={renombrarRelacion}
          onActivar={() => setModalRelacion({ item: null })}
          esMobile={esMobile}
        />
      </div>
      <div className={styles.solapaContenido} hidden={solapa !== "documentos"}>
        <PestanaDocumentos
          documentos={documentos}
          relaciones={relaciones}
          cargando={cargandoCatalogos}
          error={errorDocumentos}
          tercero={tercero}
          pie={pieTerceros}
          onRenombrar={renombrarDocumento}
          onActivar={() => setModalDocumento({ item: null })}
          onIrACadena={() => setSolapa("cadena")}
          esMobile={esMobile}
        />
      </div>
      <div className={styles.solapaContenido} hidden={solapa !== "cadena"}>
        <PestanaCadena verificando={verificando} resumenTercero={tercero.resumen} esMobile={esMobile} />
      </div>

      <ConfirmacionModal
        isOpen={confirmacionAbierta}
        onClose={() => !guardando && setConfirmacionAbierta(false)}
        onConfirm={guardar}
        titulo="Guardar documentos"
        mensaje={`Los cambios se aplican a todos los legajos en todas las cadenas de valor: a partir de ahora se le van a pedir estos documentos a cada ${relacionesConCambios.map(nombreRelacion).join(", ")}. ¿Querés guardarlos?`}
        confirmText="Guardar"
        cancelText="Cancelar"
        isLoading={guardando}
      />

      {modalRelacion && (
        <TipoRelacionSocioModal
          key={modalRelacion.item?.tiporelacionsocioid ?? "nueva"}
          isOpen
          onClose={() => setModalRelacion(null)}
          itemEditar={modalRelacion.item}
          idsActivos={relaciones.map((r) => r.id)}
        />
      )}
      {modalDocumento && (
        <TipoDocumentoArchivoModal
          key={modalDocumento.item?.tipodocumentoarchivoid ?? "nuevo"}
          isOpen
          onClose={() => setModalDocumento(null)}
          itemEditar={modalDocumento.item}
          idsActivos={documentos.map((d) => d.id)}
        />
      )}
    </div>
  );
}

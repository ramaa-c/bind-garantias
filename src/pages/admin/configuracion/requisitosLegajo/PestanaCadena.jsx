import React, { useState } from "react";
import { FiAlertCircle, FiBriefcase, FiCheck, FiInbox, FiLink, FiRotateCcw, FiUsers } from "react-icons/fi";
import { toast } from "sonner";
import { Button, Skeleton } from "../../../../components/ui";
import { CadenaSelectCard } from "../../../../components/features/admin/CadenaSelectCard/CadenaSelectCard";
import { ConfirmacionModal } from "../../../../components/ui/ConfirmacionModal/ConfirmacionModal";
import { useRelationMetadata } from "../../../../hooks/useTipoRelacionSocio";
import { useDocumentMetadata } from "../../../../hooks/useTipoDocumentoArchivo";
import { useObtenerTodasWebConEstado } from "../../../../hooks/useCadenaValor";
import { useRequisitos } from "../../../../hooks/useRequisitos";
import { TABS_TIPO_PERSONA, esRelacionVisible } from "../../../../utils/relacionesTercerosUtils";
import { DOCUMENTOS_REQUISITOS } from "../../../../constants/documentosRequisitos";
import { mensajeNegocio } from "../../../../utils/mensajesError";
import { CabeceraPanel, Conteo, ListaRequisitos } from "./PanelRequisitos";
import {
  NO_SE_PIDE,
  cambiosDeCadena,
  contarValores,
  copiar,
  detallePorTipo,
  idDeRelacion,
} from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";
import { Pestanas } from "../../../../components/ui/Pestanas/Pestanas";
import { TAREAS, HABILITADO, TEXTO_SIN_PERMISO } from "../../../../seguridad/permisos";
import { usePermisos } from "../../../../hooks/useSeguridad";

const AYUDAS_DOCUMENTOS = {
  0: "No se mostrará esta carga en el legajo del cliente",
  2: "Se mostrará la carga pero el cliente puede continuar sin adjuntarlo",
  1: "El cliente debe subir obligatoriamente el documento para finalizar",
};
const AYUDAS_RELACIONES = {
  0: "Se ocultará esta pestaña/paso completamente",
  2: "Se mostrará pero el cliente puede no declarar registros",
  1: "El cliente debe declarar al menos un registro para continuar",
};

const comoLista = (data) => (Array.isArray(data) ? data : data?.items || data?.data || []);
function ListaCadena({ titulo, icono, filas, grupo, tipo, local, guardado, onCambiar, ayudas, deshabilitado }) {
  const valorDe = (fuente, clave) => fuente?.[tipo]?.[grupo]?.[clave] ?? NO_SE_PIDE;
  const conteo = contarValores(filas.map((f) => valorDe(local, f.clave)));
  return (
    <section className={styles.panel} aria-label={titulo}>
      <CabeceraPanel
        icono={icono}
        titulo={titulo}
        sub={<Conteo {...conteo} />}
        distribucion={conteo}
      />
      <ListaRequisitos
        vacio={filas.length === 0 ? { texto: "No hay nada habilitado para parametrizar." } : null}
        ayudas={ayudas}
        disabled={deshabilitado}
        filas={filas.map((f) => ({
          key: f.clave,
          titulo: f.titulo,
          detalle: f.desc,
          valor: valorDe(local, f.clave),
          guardado: valorDe(guardado, f.clave),
        }))}
        onCambiar={(fila, valor) => onCambiar([{ clave: fila.key, valor }])}
        onAplicarTodos={(valor) => onCambiar(filas.map((f) => ({ clave: f.clave, valor })))}
      />
    </section>
  );
}

/** Parametrización por cadena: documentos de la empresa y terceros, por tipo de persona. */
export function PestanaCadena({ verificando, resumenTercero, esMobile }) {
  const { permiso, pantalla } = usePermisos();
  const verDocumentos = pantalla(TAREAS.TiposDocumento).visible;
  const verRelaciones = pantalla(TAREAS.RelacionesTerceros).visible;
  const editaDocumentos = pantalla(TAREAS.TiposDocumento).permiso === HABILITADO;
  const editaRelaciones = permiso(TAREAS.RelacionesTerceros, "btnGuardarParametrizacion") === HABILITADO;
  const puedeGuardar = editaDocumentos || editaRelaciones;
  const [cadenaId, setCadenaId] = useState("");
  const [cadenaPendiente, setCadenaPendiente] = useState(null);
  const [tipo, setTipo] = useState("sa");
  const [grupoMobileElegido, setGrupoMobile] = useState("documentos");
  const [configLocal, setConfigLocal] = useState(null);
  const [requisitosSincronizados, setRequisitosSincronizados] = useState(null);
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);

  const { data: cadenasData, isLoading: cargandoCadenasApi } = useObtenerTodasWebConEstado();
  // Las activas primero; las inactivas quedan al final (el select ya las
  // muestra apagadas y con "(INACTIVA)").
  const cadenas = verificando
    ? []
    : [...comoLista(cadenasData)].sort((a, b) => Number(!a.activaOperativa) - Number(!b.activaOperativa));
  const cargandoCadenas = cargandoCadenasApi || verificando;
  const { relationMetadata } = useRelationMetadata();
  const { tituloDe, estaHabilitado } = useDocumentMetadata();
  const { requisitos, updateRequisitos, isUpdating, isLoading: cargandoRequisitos } = useRequisitos(cadenaId);

  // Se copia recién cuando terminó de cargar: mientras carga, useRequisitos
  // devuelve valores por defecto que no son los de esta cadena.
  if (cadenaId && requisitos && !cargandoRequisitos && requisitos !== requisitosSincronizados) {
    setRequisitosSincronizados(requisitos);
    setConfigLocal(copiar(requisitos));
  }

  const cambios = cadenaId ? cambiosDeCadena(configLocal, requisitos) : [];
  const tiposConCambios = new Set(cambios.map((c) => c.tipo));
  const nombreCadena =
    cadenas.find((c) => String(c.cadenavalorid) === String(cadenaId))?.denominacion || "la cadena";

  const elegirCadena = (valor) => {
    const id = String(valor);
    if (id === cadenaId) return;
    if (cambios.length > 0) {
      setCadenaPendiente(id);
      return;
    }
    setCadenaId(id);
    setConfigLocal(null);
    setRequisitosSincronizados(null);
  };

  const cambiar = (grupo) => (lista) =>
    setConfigLocal((prev) => {
      if (!prev) return prev;
      const actual = { ...prev[tipo]?.[grupo] };
      lista.forEach(({ clave, valor }) => {
        actual[clave] = valor;
      });
      return { ...prev, [tipo]: { ...prev[tipo], [grupo]: actual } };
    });

  const restablecer = () => {
    if (!requisitos) return;
    setConfigLocal(copiar(requisitos));
    toast.success("Configuración restablecida a la última guardada");
  };

  const confirmarGuardar = () => {
    updateRequisitos(configLocal, {
      onSuccess: () => {
        toast.success("Configuración de la cadena guardada");
        setConfirmacionAbierta(false);
      },
      onError: (error) => {
        toast.error("Ocurrió un error al guardar la configuración", { description: mensajeNegocio(error, "") });
        setConfirmacionAbierta(false);
      },
    });
  };

  const docsEmpresa = DOCUMENTOS_REQUISITOS.filter(({ key }) => estaHabilitado(key)).map(({ key, desc }) => ({
    clave: key,
    titulo: tituloDe(key) || key,
    desc,
  }));
  const relaciones = relationMetadata
    .filter(({ key }) => esRelacionVisible(key, tipo))
    .map(({ key, title, desc }) => {
      const id = idDeRelacion(key);
      const docs = id ? resumenTercero(id) : null;
      return { clave: key, titulo: title, desc: docs && docs !== "Ninguno" ? `${desc} Pide ${docs.toLowerCase()}.` : desc };
    });

  const cargando = cargandoRequisitos || !configLocal;
  const propsLista = { tipo, local: configLocal, guardado: requisitos };
  const grupoMobile = !verDocumentos ? "relaciones" : !verRelaciones ? "documentos" : grupoMobileElegido;

  return (
    <div className={styles.cadenaContenido}>
      <div className={styles.cadenaControles}>
        <div className={styles.selectorCadena}>
          {cargandoCadenas ? (
            <Skeleton height="3rem" width="100%" radius="0.75rem" />
          ) : (
            <CadenaSelectCard
              options={cadenas}
              value={cadenaId}
              onChange={elegirCadena}
              placeholder="Elegí una cadena de valor"
              compacta
            />
          )}
        </div>
        {cadenaId && <span className={styles.rotulo}>Tipo de persona</span>}
        {cadenaId && (
          <Pestanas
            etiqueta="Tipo de persona"
            valor={tipo}
            onChange={setTipo}
            opciones={TABS_TIPO_PERSONA.map((t) => ({
              valor: t.id,
              etiqueta: t.label,
              adorno: tiposConCambios.has(t.id) && <i className={styles.puntoCambio} aria-label="con cambios sin guardar" />,
            }))}
          />
        )}
        <span className={styles.notaCadena}>También se edita desde Cadenas de valor → Requisitos</span>
      </div>

      {!cadenaId && (
        <section className={`${styles.panel} ${styles.sinCadena}`} aria-label="Sin cadena elegida">
          <span className={styles.icono} aria-hidden="true">
            <FiLink />
          </span>
          <h2>Elegí una cadena de valor</h2>
          <p>
            Vas a ver qué documentos se le piden a la empresa y qué terceros tiene que declarar, según el tipo de
            persona.
          </p>
        </section>
      )}

      {cadenaId && esMobile && verDocumentos && verRelaciones && (
        <Pestanas
          llenar
          etiqueta="Grupo de requisitos"
          valor={grupoMobile}
          onChange={setGrupoMobile}
          opciones={[
            { valor: "documentos", etiqueta: "Empresa", contador: docsEmpresa.length },
            { valor: "relaciones", etiqueta: "Terceros", contador: relaciones.length },
          ]}
        />
      )}

      {!cadenaId ? null : cargando ? (
        <div className={styles.dosColumnas}>
          {["Documentos de la empresa", "Terceros que se declaran"].map((titulo) => (
            <section key={titulo} className={styles.panel} aria-label={titulo}>
              <CabeceraPanel icono={<FiInbox />} titulo={titulo} />
              <ListaRequisitos cargando />
            </section>
          ))}
        </div>
      ) : (
        <div className={styles.dosColumnas}>
          {verDocumentos && (!esMobile || grupoMobile === "documentos") && (
            <ListaCadena
              titulo="Documentos de la empresa"
              icono={<FiBriefcase />}
              filas={docsEmpresa}
              grupo="documentos"
              onCambiar={cambiar("documentos")}
              ayudas={AYUDAS_DOCUMENTOS}
              deshabilitado={isUpdating || !editaDocumentos}
              {...propsLista}
            />
          )}
          {verRelaciones && (!esMobile || grupoMobile === "relaciones") && (
            <ListaCadena
              titulo="Terceros que se declaran"
              icono={<FiUsers />}
              filas={relaciones}
              grupo="relaciones"
              onCambiar={cambiar("relaciones")}
              ayudas={AYUDAS_RELACIONES}
              deshabilitado={isUpdating || !editaRelaciones}
              {...propsLista}
            />
          )}
        </div>
      )}

      {cadenaId && (
        <div className={`${styles.paramPie} ${styles.pieSuelto}`}>
          <span className={`${styles.pieEstado} ${cambios.length > 0 ? styles.pieEstadoCambios : ""}`}>
            {!puedeGuardar ? (
              TEXTO_SIN_PERMISO
            ) : cambios.length > 0 ? (
              <>
                <FiAlertCircle aria-hidden="true" />
                {cambios.length} cambio{cambios.length === 1 ? "" : "s"} sin guardar · {detallePorTipo(cambios)}
              </>
            ) : (
              "Sin cambios"
            )}
          </span>
          {puedeGuardar && (
            <>
              <Button variant="neutro" onClick={restablecer} disabled={isUpdating || cambios.length === 0}>
                <FiRotateCcw aria-hidden="true" /> Restablecer
              </Button>
              <Button
                variant="primario"
                onClick={() => setConfirmacionAbierta(true)}
                isLoading={isUpdating}
                disabled={isUpdating || cambios.length === 0}
              >
                <FiCheck aria-hidden="true" /> Guardar
              </Button>
            </>
          )}
        </div>
      )}

      <ConfirmacionModal
        isOpen={confirmacionAbierta}
        onClose={() => setConfirmacionAbierta(false)}
        onConfirm={confirmarGuardar}
        titulo="Guardar configuración"
        mensaje={`¿Guardar la parametrización de ${nombreCadena}? Hay ${cambios.length} cambio${cambios.length === 1 ? "" : "s"} (${detallePorTipo(cambios)}).`}
        confirmText="Guardar"
        cancelText="Cancelar"
        isLoading={isUpdating}
      />
      <ConfirmacionModal
        isOpen={cadenaPendiente !== null}
        onClose={() => setCadenaPendiente(null)}
        onConfirm={() => {
          setCadenaId(cadenaPendiente);
          setConfigLocal(null);
          setRequisitosSincronizados(null);
          setCadenaPendiente(null);
        }}
        titulo="Cambiar de cadena"
        mensaje={`Tenés ${cambios.length} cambio${cambios.length === 1 ? "" : "s"} sin guardar en ${nombreCadena}. Si cambiás de cadena se descartan.`}
        tono="advertencia"
        confirmText="Descartar y cambiar"
        cancelText="Seguir editando"
        confirmVariant="primario"
        maxWidth="30rem"
      />
    </div>
  );
}

export default PestanaCadena;

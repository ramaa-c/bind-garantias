import React, { useState } from "react";
import { FiAlertCircle, FiBriefcase, FiCheck, FiChevronRight, FiInbox, FiRotateCcw, FiSearch, FiUsers } from "react-icons/fi";
import { toast } from "sonner";
import { Button, Skeleton } from "../../../../components/ui";
import { CadenaSelectCard } from "../../../../components/features/admin/CadenaSelectCard/CadenaSelectCard";
import { ConfirmacionModal } from "../../../../components/features/shared/ConfirmacionModal/ConfirmacionModal";
import { useRelationMetadata } from "../../../../hooks/useTipoRelacionSocio";
import { useDocumentMetadata } from "../../../../hooks/useTipoDocumentoArchivo";
import { useObtenerTodasWebConEstado } from "../../../../hooks/useCadenaValor";
import { useRequisitos } from "../../../../hooks/useRequisitos";
import { TABS_TIPO_PERSONA, esRelacionVisible } from "../../../../utils/relacionesTercerosUtils";
import { DOCUMENTOS_REQUISITOS } from "../../../../constants/documentosRequisitos";
import { mensajeNegocio } from "../../../../utils/mensajesError";
import { TripleRequisito } from "./ControlesRequisito";
import { NO_SE_PIDE, OBLIGATORIO, OPCIONAL, cambiosDeCadena, copiar, detallePorTipo, idDeRelacion } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";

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
const valorComun = (valores) =>
  valores.length > 0 && valores.every((v) => v === valores[0]) ? valores[0] : null;
const iniciales = (nombre) =>
  String(nombre || "CV")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

function ListaRequisitos({ titulo, icono, filas, grupo, tipo, local, guardado, onCambiar, ayudas, deshabilitado }) {
  const valores = filas.map((f) => local?.[tipo]?.[grupo]?.[f.clave] ?? NO_SE_PIDE);
  const obligatorios = valores.filter((v) => v === OBLIGATORIO).length;
  const opcionales = valores.filter((v) => v === OPCIONAL).length;
  return (
    <section className={styles.panel} aria-label={titulo}>
      <div className={styles.panelCabecera}>
        <span className={styles.panelIcono} aria-hidden="true">
          {icono}
        </span>
        <div className={styles.panelTitulos}>
          <h2>{titulo}</h2>
          <span>
            {obligatorios} obligatorio{obligatorios === 1 ? "" : "s"} · {opcionales} opcional
            {opcionales === 1 ? "" : "es"}
          </span>
        </div>
        <div className={styles.aplicarTodos}>
          <span className={styles.rotulo}>Aplicar a todos</span>
          <TripleRequisito
            valor={valorComun(valores)}
            onCambiar={(v) => onCambiar(filas.map((f) => ({ clave: f.clave, valor: v })))}
            etiqueta={`Aplicar a todos: ${titulo}`}
            ayudas={ayudas}
            disabled={deshabilitado}
          />
        </div>
      </div>
      <div className={styles.paramCuerpo}>
        {filas.length === 0 ? (
          <div className={styles.vacio}>
            <FiInbox aria-hidden="true" />
            <span>No hay nada habilitado para parametrizar.</span>
          </div>
        ) : (
          <div className={styles.relaciones}>
            {filas.map((fila) => (
              <div key={fila.clave} className={styles.relacion}>
                <div className={styles.relacionTextos}>
                  <strong>{fila.titulo}</strong>
                  {fila.desc && <span>{fila.desc}</span>}
                </div>
                <TripleRequisito
                  valor={local?.[tipo]?.[grupo]?.[fila.clave] ?? NO_SE_PIDE}
                  guardado={guardado?.[tipo]?.[grupo]?.[fila.clave] ?? NO_SE_PIDE}
                  onCambiar={(v) => onCambiar([{ clave: fila.clave, valor: v }])}
                  etiqueta={fila.titulo}
                  ayudas={ayudas}
                  disabled={deshabilitado}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Parametrización por cadena: documentos de la empresa y terceros, por tipo de persona. */
export function PestanaCadena({ verificando, resumenTercero, esMobile }) {
  const [cadenaId, setCadenaId] = useState("");
  const [cadenaPendiente, setCadenaPendiente] = useState(null);
  const [tipo, setTipo] = useState("sa");
  const [grupoMobile, setGrupoMobile] = useState("documentos");
  const [busqueda, setBusqueda] = useState("");
  const [configLocal, setConfigLocal] = useState(null);
  const [requisitosSincronizados, setRequisitosSincronizados] = useState(null);
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);

  const { data: cadenasData, isLoading: cargandoCadenasApi } = useObtenerTodasWebConEstado();
  const cadenas = verificando ? [] : comoLista(cadenasData);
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

  if (!cadenaId) {
    const termino = busqueda.trim().toLowerCase();
    const filtradas = cadenas.filter((c) => !termino || String(c.denominacion || "").toLowerCase().includes(termino));
    return (
      <div className={styles.cadenaInicio}>
        <div className={styles.cadenaInicioCabecera}>
          <div className={styles.buscador}>
            <FiSearch className={styles.buscadorIcono} aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar cadena de valor"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar cadena de valor"
            />
          </div>
          <span className={styles.rotulo}>Elegí una cadena para ver qué pide en el legajo, según el tipo de persona.</span>
        </div>
        {cargandoCadenas ? (
          <div className={styles.cadenas}>
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} height="4.25rem" width="100%" radius="0.9rem" />
            ))}
          </div>
        ) : filtradas.length === 0 ? (
          <div className={styles.vacio}>
            <FiInbox aria-hidden="true" />
            <span>{cadenas.length === 0 ? "No hay cadenas de valor web." : "Ninguna cadena coincide con la búsqueda."}</span>
          </div>
        ) : (
          <div className={styles.cadenas}>
            {filtradas.map((c) => (
              <button
                key={c.cadenavalorid}
                type="button"
                className={`${styles.cadenaTarjeta} ${!c.activaOperativa ? styles.cadenaInactiva : ""}`}
                onClick={() => elegirCadena(c.cadenavalorid)}
              >
                <span className={styles.cadenaAvatar} aria-hidden="true">
                  {iniciales(c.denominacion)}
                </span>
                <span className={styles.catalogoTextos}>
                  <span className={styles.catalogoNombre}>{c.denominacion || "Cadena sin nombre"}</span>
                  <span className={styles.catalogoSub}>
                    ID {c.cadenavalorid}
                    {!c.activaOperativa && " · inactiva"}
                  </span>
                </span>
                <FiChevronRight aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const cargando = cargandoRequisitos || !configLocal;
  const propsLista = { tipo, local: configLocal, guardado: requisitos, deshabilitado: isUpdating };

  return (
    <div className={styles.cadenaContenido}>
      <div className={styles.cadenaControles}>
        <div className={styles.selectorCadena}>
          <CadenaSelectCard
            options={cadenas}
            value={cadenaId}
            onChange={elegirCadena}
            placeholder="Elegí una cadena de valor"
            compacta
          />
        </div>
        <span className={styles.rotulo}>Tipo de persona</span>
        <div className={styles.tipos} role="tablist" aria-label="Tipo de persona">
          {TABS_TIPO_PERSONA.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tipo === t.id}
              className={`${styles.tipo} ${tipo === t.id ? styles.tipoActivo : ""}`}
              onClick={() => setTipo(t.id)}
            >
              {t.label}
              {tiposConCambios.has(t.id) && <i className={styles.puntoCambio} aria-label="con cambios sin guardar" />}
            </button>
          ))}
        </div>
        <span className={styles.notaCadena}>También se edita desde Cadenas de valor → Requisitos</span>
      </div>

      {esMobile && (
        <div className={styles.segmento} role="tablist">
          {[
            ["documentos", `Empresa · ${docsEmpresa.length}`],
            ["relaciones", `Terceros · ${relaciones.length}`],
          ].map(([id, texto]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={grupoMobile === id}
              className={grupoMobile === id ? styles.segmentoActivo : ""}
              onClick={() => setGrupoMobile(id)}
            >
              {texto}
            </button>
          ))}
        </div>
      )}

      {cargando ? (
        <div className={styles.dosColumnas}>
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className={styles.paramCuerpo}>
              {Array.from({ length: 5 }).map((__, j) => (
                <Skeleton key={j} height="3.25rem" width="100%" radius="0.6rem" />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.dosColumnas}>
          {(!esMobile || grupoMobile === "documentos") && (
            <ListaRequisitos
              titulo="Documentos de la empresa"
              icono={<FiBriefcase />}
              filas={docsEmpresa}
              grupo="documentos"
              onCambiar={cambiar("documentos")}
              ayudas={AYUDAS_DOCUMENTOS}
              {...propsLista}
            />
          )}
          {(!esMobile || grupoMobile === "relaciones") && (
            <ListaRequisitos
              titulo="Terceros que se declaran"
              icono={<FiUsers />}
              filas={relaciones}
              grupo="relaciones"
              onCambiar={cambiar("relaciones")}
              ayudas={AYUDAS_RELACIONES}
              {...propsLista}
            />
          )}
        </div>
      )}

      <div className={`${styles.paramPie} ${styles.pieSuelto}`}>
        <span className={`${styles.pieEstado} ${cambios.length > 0 ? styles.pieEstadoCambios : ""}`}>
          {cambios.length > 0 ? (
            <>
              <FiAlertCircle aria-hidden="true" />
              {cambios.length} cambio{cambios.length === 1 ? "" : "s"} sin guardar · {detallePorTipo(cambios)}
            </>
          ) : (
            "Sin cambios"
          )}
        </span>
        <Button variant="adminNeutro" onClick={restablecer} disabled={isUpdating || cambios.length === 0}>
          <FiRotateCcw aria-hidden="true" /> Restablecer
        </Button>
        <Button
          variant="blue"
          onClick={() => setConfirmacionAbierta(true)}
          isLoading={isUpdating}
          disabled={isUpdating || cambios.length === 0}
        >
          <FiCheck aria-hidden="true" /> Guardar
        </Button>
      </div>

      <ConfirmacionModal
        isOpen={confirmacionAbierta}
        onClose={() => setConfirmacionAbierta(false)}
        onConfirm={confirmarGuardar}
        titulo="Guardar configuración"
        mensaje={`¿Guardar la parametrización de ${nombreCadena}? Hay ${cambios.length} cambio${cambios.length === 1 ? "" : "s"} (${detallePorTipo(cambios)}).`}
        variant="blue"
        confirmText="Guardar"
        cancelText="Cancelar"
        confirmVariant="blue"
        cancelVariant="outlineBlue"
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
        variant="blue"
        tone="warning"
        confirmText="Descartar y cambiar"
        cancelText="Seguir editando"
        confirmVariant="blue"
        cancelVariant="outlineBlue"
        maxWidth="30rem"
      />
    </div>
  );
}

export default PestanaCadena;

import React, { useState } from "react";
import { FiAlertCircle, FiChevronLeft, FiEdit2, FiGlobe, FiInbox, FiPlus, FiSearch } from "react-icons/fi";
import { Button, Skeleton } from "../../../../components/ui";
import { TripleRequisito } from "./ControlesRequisito";
import styles from "./RequisitosLegajo.module.css";

const AYUDAS = {
  0: "No se le pide este documento al tercero",
  2: "Se muestra la carga pero el cliente puede no adjuntarlo",
  1: "El cliente debe adjuntarlo para cada tercero de este tipo",
};

const FilaSkeleton = () => (
  <div className={styles.catalogoFila}>
    <Skeleton width="2.2rem" height="1.2rem" radius="0.35rem" />
    <Skeleton width="55%" height="0.85rem" />
  </div>
);

const textoPedidos = (resumen) => (resumen === "Ninguno" ? "No pide documentos" : `Pide ${resumen}`);

const valorComun = (valores) =>
  valores.length > 0 && valores.every((v) => v === valores[0]) ? valores[0] : null;

/**
 * Catálogo de relaciones (izquierda) y los documentos que se le piden a la
 * relación elegida (derecha). Los documentos valen para todas las cadenas.
 */
export function PestanaRelaciones({
  relaciones,
  documentos,
  cargando,
  tercero,
  pie,
  onRenombrar,
  onActivar,
  esMobile,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [elegidaId, setElegidaId] = useState(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  const elegida = relaciones.find((r) => r.id === elegidaId) || relaciones[0] || null;
  const termino = busqueda.trim().toLowerCase();
  const filtradas = relaciones.filter(
    (r) => !termino || r.descripcion.toLowerCase().includes(termino) || String(r.id).includes(termino),
  );

  const elegir = (id) => {
    setElegidaId(id);
    setDetalleAbierto(true);
  };

  const verCatalogo = !esMobile || !detalleAbierto;
  const verDetalle = !esMobile || detalleAbierto;

  const valores = elegida ? documentos.map((d) => tercero.valor(elegida.id, d.id)) : [];

  const renderDetalle = () => {
    if (tercero.cargando || cargando) {
      return (
        <div className={styles.paramCuerpo}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height="3.25rem" width="100%" radius="0.6rem" />
          ))}
        </div>
      );
    }
    if (tercero.error) {
      return (
        <div className={styles.vacio}>
          <FiAlertCircle aria-hidden="true" />
          <span>No pudimos cargar los documentos configurados para los terceros. Probá de nuevo en un rato.</span>
        </div>
      );
    }
    if (!elegida) {
      return (
        <div className={styles.vacio}>
          <FiInbox aria-hidden="true" />
          <span>Activá una relación para definir qué documentos se le piden.</span>
        </div>
      );
    }
    if (documentos.length === 0) {
      return (
        <div className={styles.vacio}>
          <FiInbox aria-hidden="true" />
          <span>No hay documentos activados. Activalos en Tipos de documento para poder pedirlos.</span>
        </div>
      );
    }
    return (
      <>
        {!tercero.soloLectura && (
          <div className={styles.paramControles}>
            <div className={styles.aplicarTodos}>
              <span className={styles.rotulo}>Aplicar a todos</span>
              <TripleRequisito
                valor={valorComun(valores)}
                onCambiar={(v) => tercero.cambiar(documentos.map((d) => ({ rel: elegida.id, doc: d.id, valor: v })))}
                etiqueta="Aplicar a todos"
                ayudas={AYUDAS}
                disabled={tercero.guardando}
              />
            </div>
          </div>
        )}
        <div className={styles.paramCuerpo}>
          <div className={styles.relaciones}>
            {documentos.map((doc) => (
              <div key={doc.id} className={styles.relacion}>
                <div className={styles.relacionTextos}>
                  <strong>
                    <span className={styles.idTag}>#{doc.id}</span> {doc.descripcion || `Documento #${doc.id}`}
                  </strong>
                </div>
                <TripleRequisito
                  valor={tercero.valor(elegida.id, doc.id)}
                  guardado={tercero.guardado(elegida.id, doc.id)}
                  onCambiar={(v) => tercero.cambiar([{ rel: elegida.id, doc: doc.id, valor: v }])}
                  etiqueta={doc.descripcion}
                  ayudas={AYUDAS}
                  disabled={tercero.soloLectura || tercero.guardando}
                />
              </div>
            ))}
          </div>
        </div>
      </>
    );
  };

  return (
    <div className={styles.layout}>
      {verCatalogo && (
        <section className={styles.panel} aria-label="Catálogo de relaciones">
          <div className={styles.panelCabecera}>
            <h2>Catálogo de relaciones</h2>
            {!cargando && <span className={styles.contador}>{relaciones.length}</span>}
            <Button type="button" variant="adminSuave" size="sm" onClick={onActivar} className={styles.btnNueva}>
              <FiPlus aria-hidden="true" /> Nueva
            </Button>
          </div>
          <div className={styles.buscador}>
            <FiSearch className={styles.buscadorIcono} aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar por descripción o ID"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar relación por descripción o ID"
            />
          </div>
          <div className={styles.catalogo}>
            {cargando ? (
              Array.from({ length: 5 }).map((_, i) => <FilaSkeleton key={i} />)
            ) : filtradas.length === 0 ? (
              <div className={styles.vacio}>
                <FiInbox aria-hidden="true" />
                <span>
                  {relaciones.length === 0
                    ? "Todavía no hay relaciones activadas para la web."
                    : "Ninguna relación coincide con la búsqueda."}
                </span>
              </div>
            ) : (
              filtradas.map((rel) => (
                <div
                  key={rel.id}
                  className={`${styles.catalogoFila} ${elegida?.id === rel.id ? styles.catalogoFilaActiva : ""}`}
                >
                  <button
                    type="button"
                    className={styles.catalogoElegir}
                    onClick={() => elegir(rel.id)}
                    aria-pressed={elegida?.id === rel.id}
                  >
                    <span className={styles.idTag}>#{rel.id}</span>
                    <span className={styles.catalogoTextos}>
                      <span className={styles.catalogoNombre}>{rel.descripcion || "-"}</span>
                      <span className={styles.catalogoSub}>{textoPedidos(tercero.resumen(rel.id))}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={styles.editBtn}
                    onClick={() => onRenombrar(rel.id)}
                    title="Editar descripción"
                    aria-label={`Editar ${rel.descripcion}`}
                  >
                    <FiEdit2 size={13} aria-hidden="true" /> Editar
                  </button>
                </div>
              ))
            )}
          </div>
          <p className={styles.panelNota}>
            El ID es el del catálogo real de SGR+ y no cambia: acá solo se define el nombre que ve el cliente. Una vez
            activada, una relación no se puede desactivar.
          </p>
        </section>
      )}

      {verDetalle && (
        <section className={styles.panel} aria-label="Documentos del tercero">
          <div className={styles.panelCabecera}>
            {esMobile && (
              <button type="button" className={styles.volver} onClick={() => setDetalleAbierto(false)}>
                <FiChevronLeft aria-hidden="true" /> Relaciones
              </button>
            )}
            <div className={styles.panelTitulos}>
              <h2>{elegida ? `Documentos de ${elegida.descripcion}` : "Documentos del tercero"}</h2>
              <span>Lo que se le pide a cada tercero de este tipo cuando la empresa lo carga.</span>
            </div>
            <span className={styles.alcanceGlobal}>
              <FiGlobe aria-hidden="true" /> Todas las cadenas
            </span>
          </div>
          {renderDetalle()}
          {pie}
        </section>
      )}
    </div>
  );
}

export default PestanaRelaciones;

import React, { useState } from "react";
import {
  FiAlertCircle,
  FiArrowRight,
  FiChevronLeft,
  FiEdit2,
  FiGlobe,
  FiInbox,
  FiPlus,
  FiSearch,
  FiSliders,
} from "react-icons/fi";
import { Button, Skeleton } from "../../../../components/ui";
import { TripleRequisito } from "./ControlesRequisito";
import { NO_SE_PIDE } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";

const AYUDAS = {
  0: "No se le pide este documento a este tercero",
  2: "Se muestra la carga pero el cliente puede no adjuntarlo",
  1: "El cliente debe adjuntarlo para cada tercero de este tipo",
};

const FilaSkeleton = () => (
  <div className={styles.catalogoFila}>
    <Skeleton width="2.2rem" height="1.2rem" radius="0.35rem" />
    <Skeleton width="55%" height="0.85rem" />
  </div>
);

/**
 * Catálogo de documentos (izquierda) y a qué terceros se le pide el elegido
 * (derecha): el mismo dato que la pestaña Relaciones, visto desde el
 * documento.
 */
export function PestanaDocumentos({
  documentos,
  relaciones,
  cargando,
  error,
  tercero,
  pie,
  onRenombrar,
  onActivar,
  onIrACadena,
  esMobile,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [elegidoId, setElegidoId] = useState(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  const elegido = documentos.find((d) => d.id === elegidoId) || documentos[0] || null;
  const termino = busqueda.trim().toLowerCase();
  const filtrados = documentos.filter(
    (d) => !termino || d.descripcion.toLowerCase().includes(termino) || String(d.id).includes(termino),
  );

  const loPiden = (docId) =>
    relaciones.filter((r) => tercero.valor(r.id, docId) !== NO_SE_PIDE).map((r) => r.descripcion);

  const elegir = (id) => {
    setElegidoId(id);
    setDetalleAbierto(true);
  };
  const verCatalogo = !esMobile || !detalleAbierto;
  const verDetalle = !esMobile || detalleAbierto;

  const renderCatalogo = () => {
    if (cargando) return Array.from({ length: 6 }).map((_, i) => <FilaSkeleton key={i} />);
    if (error) {
      return (
        <div className={styles.vacio}>
          <FiAlertCircle aria-hidden="true" />
          <span>No pudimos cargar los documentos habilitados. Probá de nuevo en un rato.</span>
        </div>
      );
    }
    if (filtrados.length === 0) {
      return (
        <div className={styles.vacio}>
          <FiInbox aria-hidden="true" />
          <span>
            {documentos.length === 0
              ? "Todavía no hay documentos habilitados para la web."
              : "Ningún documento coincide con la búsqueda."}
          </span>
        </div>
      );
    }
    return filtrados.map((doc) => {
      const piden = loPiden(doc.id);
      return (
        <div key={doc.id} className={`${styles.catalogoFila} ${elegido?.id === doc.id ? styles.catalogoFilaActiva : ""}`}>
          <button
            type="button"
            className={styles.catalogoElegir}
            onClick={() => elegir(doc.id)}
            aria-pressed={elegido?.id === doc.id}
          >
            <span className={styles.idTag}>#{doc.id}</span>
            <span className={styles.catalogoTextos}>
              <span className={styles.catalogoNombre}>{doc.descripcion || "-"}</span>
              <span className={styles.catalogoSub}>
                {piden.length > 0 ? `Lo piden: ${piden.join(", ")}` : "No se le pide a ningún tercero"}
              </span>
            </span>
          </button>
          <button
            type="button"
            className={styles.editBtn}
            onClick={() => onRenombrar(doc.id)}
            title="Editar nombre"
            aria-label={`Editar ${doc.descripcion}`}
          >
            <FiEdit2 size={13} aria-hidden="true" /> Editar
          </button>
        </div>
      );
    });
  };

  const renderDetalle = () => {
    if (cargando || tercero.cargando) {
      return (
        <div className={styles.paramCuerpo}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} height="3.25rem" width="100%" radius="0.6rem" />
          ))}
        </div>
      );
    }
    if (!elegido) {
      return (
        <div className={styles.vacio}>
          <FiInbox aria-hidden="true" />
          <span>Elegí un documento para ver a quién se le pide.</span>
        </div>
      );
    }
    return (
      <div className={styles.paramCuerpo}>
        <div className={styles.seccionTitulo}>
          A qué terceros se les pide
          <i aria-hidden="true" />
          <span className={styles.alcanceGlobal}>
            <FiGlobe aria-hidden="true" /> Todas las cadenas
          </span>
        </div>
        {tercero.error ? (
          <div className={styles.vacio}>
            <FiAlertCircle aria-hidden="true" />
            <span>No pudimos cargar los documentos configurados para los terceros.</span>
          </div>
        ) : relaciones.length === 0 ? (
          <div className={styles.vacio}>
            <FiInbox aria-hidden="true" />
            <span>Todavía no hay relaciones activadas.</span>
          </div>
        ) : (
          <div className={styles.grillaTerceros}>
            {relaciones.map((rel) => (
              <div key={rel.id} className={styles.terceroTarjeta}>
                <strong>{rel.descripcion || `#${rel.id}`}</strong>
                <TripleRequisito
                  valor={tercero.valor(rel.id, elegido.id)}
                  guardado={tercero.guardado(rel.id, elegido.id)}
                  onCambiar={(v) => tercero.cambiar([{ rel: rel.id, doc: elegido.id, valor: v }])}
                  etiqueta={`${elegido.descripcion} para ${rel.descripcion}`}
                  ayudas={AYUDAS}
                  disabled={tercero.soloLectura || tercero.guardando}
                />
              </div>
            ))}
          </div>
        )}

        <div className={styles.seccionTitulo}>
          A la empresa
          <i aria-hidden="true" />
        </div>
        <div className={styles.aviso}>
          <FiSliders aria-hidden="true" />
          <span>
            A la empresa se le pide según la cadena de valor y el tipo de persona.{" "}
            <button type="button" className={styles.botonTexto} onClick={onIrACadena}>
              Ver en Parametrización por cadena <FiArrowRight aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.layout}>
      {verCatalogo && (
        <section className={styles.panel} aria-label="Catálogo de documentos">
          <div className={styles.panelCabecera}>
            <h2>Catálogo de documentos</h2>
            {!cargando && !error && <span className={styles.contador}>{documentos.length}</span>}
            <Button type="button" variant="adminSuave" size="sm" onClick={onActivar} className={styles.btnNueva}>
              <FiPlus aria-hidden="true" /> Nuevo
            </Button>
          </div>
          <div className={styles.buscador}>
            <FiSearch className={styles.buscadorIcono} aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar por nombre o ID"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar documento por nombre o ID"
            />
          </div>
          <div className={styles.catalogo}>{renderCatalogo()}</div>
          <p className={styles.panelNota}>
            El ID es el del catálogo real de SGR+ y no cambia: acá solo se define qué documentos están disponibles para
            la web y el nombre que ve el cliente.
          </p>
        </section>
      )}

      {verDetalle && (
        <section className={styles.panel} aria-label="Detalle del documento">
          <div className={styles.panelCabecera}>
            {esMobile && (
              <button type="button" className={styles.volver} onClick={() => setDetalleAbierto(false)}>
                <FiChevronLeft aria-hidden="true" /> Documentos
              </button>
            )}
            <div className={styles.panelTitulos}>
              <h2>
                {elegido ? (
                  <>
                    {elegido.descripcion} <span className={styles.idTag}>#{elegido.id}</span>
                  </>
                ) : (
                  "Documento"
                )}
              </h2>
              <span>Nombre que ve el cliente. El ID es el del catálogo de SGR+.</span>
            </div>
            {elegido && (
              <button
                type="button"
                className={styles.editBtn}
                onClick={() => onRenombrar(elegido.id)}
                aria-label={`Editar ${elegido.descripcion}`}
              >
                <FiEdit2 size={13} aria-hidden="true" /> Editar
              </button>
            )}
          </div>
          {renderDetalle()}
          {pie}
        </section>
      )}
    </div>
  );
}

export default PestanaDocumentos;

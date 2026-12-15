import React, { useState } from "react";
import { FiAlertCircle, FiArrowRight, FiEdit2, FiFileText, FiGlobe, FiSliders } from "react-icons/fi";
import { Catalogo, CabeceraPanel, Conteo, ListaRequisitos } from "./PanelRequisitos";
import { NO_SE_PIDE, contarValores } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";
import { BotonIcono } from "../../../../components/ui/BotonIcono/BotonIcono";
import { ConPermiso } from "../../../../components/guards/ConPermiso/ConPermiso";
import { TAREAS } from "../../../../seguridad/permisos";

const AYUDAS = {
  0: "No se le pide este documento a este tercero",
  2: "Se muestra la carga pero el cliente puede no adjuntarlo",
  1: "El cliente debe adjuntarlo para cada tercero de este tipo",
};

/**
 * Catálogo de documentos (izquierda) y a qué terceros se le pide el elegido
 * (derecha): el mismo dato que la solapa Relaciones, visto desde el documento.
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
  const [elegidoId, setElegidoId] = useState(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const elegido = documentos.find((d) => d.id === elegidoId) || documentos[0] || null;

  const loPiden = (docId) =>
    relaciones.filter((r) => tercero.valor(r.id, docId) !== NO_SE_PIDE).map((r) => r.descripcion);
  const conteo = elegido ? contarValores(relaciones.map((r) => tercero.valor(r.id, elegido.id))) : null;

  const vacio = tercero.error
    ? {
        icono: <FiAlertCircle aria-hidden="true" />,
        texto: "No pudimos cargar los documentos configurados para los terceros. Probá de nuevo en un rato.",
      }
    : !elegido
      ? { texto: "Elegí un documento para ver a quién se le pide." }
      : relaciones.length === 0
        ? { texto: "Todavía no hay relaciones activadas." }
        : null;

  return (
    <div className={styles.layout}>
      {(!esMobile || !detalleAbierto) && (
        <Catalogo
          titulo="Tipos de documento"
          icono={<FiFileText />}
          items={documentos.map((d) => {
            const piden = loPiden(d.id);
            return {
              id: d.id,
              titulo: d.descripcion,
              sub: piden.length ? (
                <span className={styles.itemSubTexto}>Lo piden: {piden.join(", ")}</span>
              ) : (
                <span className={styles.conteoVacio}>No se le pide a ningún tercero</span>
              ),
            };
          })}
          elegidoId={esMobile ? null : elegido?.id}
          onElegir={(id) => {
            setElegidoId(id);
            setDetalleAbierto(true);
          }}
          onEditar={onRenombrar}
          onNuevo={onActivar}
          textoNuevo="Nuevo"
          tarea={TAREAS.TiposDocumento}
          controlNuevo="btnNuevo"
          controlGrilla="grdTiposDocumento"
          controlEditar="grdTiposDocumento.Editar"
          placeholder="Buscar por nombre o ID"
          nota="El ID es el del catálogo real de SGR+ y no cambia: acá se define qué documentos están disponibles para la web y el nombre que ve el cliente."
          cargando={cargando}
          error={error ? "No pudimos cargar los documentos habilitados. Probá de nuevo en un rato." : null}
          textoVacio="Todavía no hay documentos habilitados para la web."
        />
      )}

      {(!esMobile || detalleAbierto) && (
        <section className={styles.panel} aria-label="A quién se le pide el documento">
          <CabeceraPanel
            icono={<FiFileText />}
            titulo={elegido ? elegido.descripcion : "Documento"}
            etiqueta={elegido && <span className={styles.idTag}>#{elegido.id}</span>}
            sub={
              conteo ? (
                <>
                  <span>A qué terceros se les pide</span>
                  <Conteo {...conteo} vacio="No se le pide a ningún tercero" />
                </>
              ) : null
            }
            extra={
              <>
                <span className={styles.alcanceGlobal}>
                  <FiGlobe aria-hidden="true" /> Todas las cadenas
                </span>
                {elegido && (
                  <ConPermiso tarea={TAREAS.TiposDocumento} control="grdTiposDocumento.Editar">
                    <BotonIcono
                      variant="fantasma"
                      className={styles.botonIcono}
                      icon={FiEdit2}
                      onClick={() => onRenombrar(elegido.id)}
                      title="Editar el nombre"
                      etiqueta={`Editar ${elegido.descripcion}`}
                    />
                  </ConPermiso>
                )}
              </>
            }
            distribucion={conteo}
            onVolver={esMobile ? () => setDetalleAbierto(false) : null}
            textoVolver="Documentos"
          />
          <ListaRequisitos
            cargando={cargando || tercero.cargando}
            vacio={vacio}
            ayudas={AYUDAS}
            disabled={tercero.soloLectura || tercero.guardando}
            filas={
              elegido
                ? relaciones.map((rel) => ({
                    key: rel.id,
                    titulo: rel.descripcion || `#${rel.id}`,
                    prefijo: <span className={styles.idTag}>#{rel.id}</span>,
                    valor: tercero.valor(rel.id, elegido.id),
                    guardado: tercero.guardado(rel.id, elegido.id),
                  }))
                : []
            }
            onCambiar={(fila, valor) => tercero.cambiar([{ rel: fila.key, doc: elegido.id, valor }])}
            onAplicarTodos={(valor) =>
              tercero.cambiar(relaciones.map((r) => ({ rel: r.id, doc: elegido.id, valor })))
            }
            pie={
              <div className={styles.filaEnlace}>
                <span className={styles.icono} aria-hidden="true">
                  <FiSliders />
                </span>
                <span>
                  <strong>A la empresa</strong>
                  <span>Se le pide según la cadena de valor y el tipo de persona.</span>
                </span>
                <button type="button" className={styles.botonTexto} onClick={onIrACadena}>
                  Parametrización por cadena <FiArrowRight aria-hidden="true" />
                </button>
              </div>
            }
          />
          {pie}
        </section>
      )}
    </div>
  );
}

export default PestanaDocumentos;

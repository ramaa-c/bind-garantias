import React, { useState } from "react";
import { FiAlertCircle, FiGlobe, FiUsers } from "react-icons/fi";
import { Catalogo, CabeceraPanel, Conteo, ListaRequisitos } from "./PanelRequisitos";
import { contarValores } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";
import { TAREAS } from "../../../../seguridad/permisos";

const AYUDAS = {
  0: "No se le pide este documento al tercero",
  2: "Se muestra la carga pero el cliente puede no adjuntarlo",
  1: "El cliente debe adjuntarlo para cada tercero de este tipo",
};

/**
 * Catálogo de relaciones (izquierda) y los documentos que se le piden a la
 * relación elegida (derecha). Los documentos valen para todas las cadenas.
 */
export function PestanaRelaciones({ relaciones, documentos, cargando, tercero, pie, onRenombrar, onActivar, esMobile }) {
  const [elegidaId, setElegidaId] = useState(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const elegida = relaciones.find((r) => r.id === elegidaId) || relaciones[0] || null;

  const conteoDe = (relId) => contarValores(documentos.map((d) => tercero.valor(relId, d.id)));
  const conteo = elegida ? conteoDe(elegida.id) : null;

  const vacio = tercero.error
    ? {
        icono: <FiAlertCircle aria-hidden="true" />,
        texto: "No pudimos cargar los documentos configurados para los terceros. Probá de nuevo en un rato.",
      }
    : !elegida
      ? { texto: "Activá una relación para definir qué documentos se le piden." }
      : documentos.length === 0
        ? { texto: "No hay documentos activados. Activalos en Tipos de documento para poder pedirlos." }
        : null;

  return (
    <div className={styles.layout}>
      {(!esMobile || !detalleAbierto) && (
        <Catalogo
          titulo="Relaciones"
          icono={<FiUsers />}
          items={relaciones.map((r) => {
            const c = conteoDe(r.id);
            return { id: r.id, titulo: r.descripcion, sub: <Conteo {...c} vacio="No pide documentos" /> };
          })}
          elegidoId={esMobile ? null : elegida?.id}
          onElegir={(id) => {
            setElegidaId(id);
            setDetalleAbierto(true);
          }}
          onEditar={onRenombrar}
          onNuevo={onActivar}
          textoNuevo="Nueva"
          tarea={TAREAS.RelacionesTerceros}
          controlNuevo="btnNueva"
          controlGrilla="grdRelaciones"
          controlEditar="grdRelaciones.Editar"
          placeholder="Buscar por nombre o ID"
          nota="El ID es el del catálogo real de SGR+ y no cambia: acá se define el nombre que ve el cliente. Una vez activada, una relación no se puede desactivar."
          cargando={cargando}
          textoVacio="Todavía no hay relaciones activadas para la web."
        />
      )}

      {(!esMobile || detalleAbierto) && (
        <section className={styles.panel} aria-label="Documentos del tercero">
          <CabeceraPanel
            icono={<FiUsers />}
            titulo={elegida ? elegida.descripcion : "Documentos del tercero"}
            etiqueta={elegida && <span className={styles.idTag}>#{elegida.id}</span>}
            sub={
              conteo ? (
                <>
                  <span>Documentos que se le piden a cada uno al cargarlo</span>
                  <Conteo {...conteo} />
                </>
              ) : null
            }
            extra={
              <span className={styles.alcanceGlobal}>
                <FiGlobe aria-hidden="true" /> Todas las cadenas
              </span>
            }
            distribucion={conteo}
            onVolver={esMobile ? () => setDetalleAbierto(false) : null}
            textoVolver="Relaciones"
          />
          <ListaRequisitos
            cargando={cargando || tercero.cargando}
            vacio={vacio}
            ayudas={AYUDAS}
            disabled={tercero.soloLectura || tercero.guardando}
            filas={
              elegida
                ? documentos.map((doc) => ({
                    key: doc.id,
                    titulo: doc.descripcion || `Documento #${doc.id}`,
                    prefijo: <span className={styles.idTag}>#{doc.id}</span>,
                    valor: tercero.valor(elegida.id, doc.id),
                    guardado: tercero.guardado(elegida.id, doc.id),
                  }))
                : []
            }
            onCambiar={(fila, valor) => tercero.cambiar([{ rel: elegida.id, doc: fila.key, valor }])}
            onAplicarTodos={(valor) =>
              tercero.cambiar(documentos.map((d) => ({ rel: elegida.id, doc: d.id, valor })))
            }
          />
          {pie}
        </section>
      )}
    </div>
  );
}

export default PestanaRelaciones;

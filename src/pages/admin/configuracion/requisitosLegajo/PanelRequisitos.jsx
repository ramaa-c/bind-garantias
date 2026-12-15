import React, { useState } from "react";
import { FiChevronLeft, FiChevronRight, FiEdit2, FiInbox, FiInfo, FiPlus } from "react-icons/fi";
import { Button, Skeleton } from "../../../../components/ui";
import { TripleRequisito } from "./ControlesRequisito";
import { NO_SE_PIDE, OBLIGATORIO, OPCIONAL } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";
import { PuntoEstado } from "../../../../components/ui/PuntoEstado/PuntoEstado";
import { CampoBusqueda } from "../../../../components/ui/CampoBusqueda/CampoBusqueda";
import { EstadoVacio } from "../../../../components/ui/EstadoVacio/EstadoVacio";
import { BotonIcono } from "../../../../components/ui/BotonIcono/BotonIcono";
import { ConPermiso } from "../../../../components/guards/ConPermiso/ConPermiso";
import { OCULTO } from "../../../../seguridad/permisos";
import { usePermisos } from "../../../../hooks/useSeguridad";

const valorComun = (valores) =>
  valores.length > 0 && valores.every((v) => v === valores[0]) ? valores[0] : null;

const ESTADO = { [OBLIGATORIO]: "obligatorio", [OPCIONAL]: "opcional", [NO_SE_PIDE]: "no" };

/** "● 3 obligatorios ● 2 opcionales" (puntos de color). */
export function Conteo({ obligatorios, opcionales, vacio = "No se pide nada" }) {
  if (!obligatorios && !opcionales) return <span className={styles.conteoVacio}>{vacio}</span>;
  return (
    <span className={styles.conteo}>
      {obligatorios > 0 && (
        <span>
          <PuntoEstado tono="acento" />
          {obligatorios} obligatorio{obligatorios === 1 ? "" : "s"}
        </span>
      )}
      {opcionales > 0 && (
        <span>
          <PuntoEstado tono="advertencia" />
          {opcionales} opcional{opcionales === 1 ? "" : "es"}
        </span>
      )}
    </span>
  );
}

/** Línea al pie de la cabecera: cuánto es obligatorio, opcional y no se pide. */
function LineaDistribucion({ obligatorios, opcionales, total }) {
  if (!total) return <span className={styles.linea} aria-hidden="true" />;
  return (
    <span className={styles.linea} aria-hidden="true">
      <i className={styles.lineaObligatorio} style={{ width: `${(obligatorios / total) * 100}%` }} />
      <i className={styles.lineaOpcional} style={{ width: `${(opcionales / total) * 100}%` }} />
    </span>
  );
}

/** Cabecera de los paneles de detalle: ícono, título, resumen y la línea. */
export function CabeceraPanel({ icono, titulo, etiqueta, sub, extra, distribucion, onVolver, textoVolver }) {
  return (
    <div className={styles.cabecera}>
      {onVolver && (
        <button type="button" className={styles.volver} onClick={onVolver}>
          <FiChevronLeft aria-hidden="true" /> {textoVolver}
        </button>
      )}
      <div className={styles.cabeceraFila}>
        <span className={styles.icono} aria-hidden="true">
          {icono}
        </span>
        <div className={styles.cabeceraTextos}>
          <h2>
            <span className={styles.cabeceraTitulo}>{titulo}</span>
            {etiqueta}
          </h2>
          {sub && <div className={styles.cabeceraSub}>{sub}</div>}
        </div>
        {extra && <div className={styles.cabeceraExtra}>{extra}</div>}
      </div>
      {distribucion && <LineaDistribucion {...distribucion} />}
    </div>
  );
}

/**
 * Lista de requisitos con el control de tres estados. "Aplicar a todos" es
 * la primera fila, así queda alineado con el resto.
 */
export function ListaRequisitos({ filas, onCambiar, onAplicarTodos, ayudas, disabled = false, cargando, vacio, pie }) {
  if (cargando) {
    return (
      <div className={styles.lista}>
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className={styles.filaSkeleton}>
            <Skeleton width="40%" height="0.9rem" />
            <Skeleton width="19rem" height="2.1rem" radius="0.6rem" />
          </div>
        ))}
      </div>
    );
  }
  if (vacio) {
    return (
      <EstadoVacio borde={false} icon={vacio.icono || FiInbox} message={vacio.texto} />
    );
  }
  const valores = filas.map((f) => f.valor);
  return (
    <div className={styles.lista} role="list">
      {onAplicarTodos && !disabled && (
        <div className={styles.filaTodos}>
          <span>Aplicar a todos</span>
          <TripleRequisito valor={valorComun(valores)} onCambiar={onAplicarTodos} etiqueta="Aplicar a todos" ayudas={ayudas} />
        </div>
      )}
      {filas.map((fila) => (
        <div key={fila.key} className={styles.fila} data-estado={ESTADO[fila.valor] || "no"} role="listitem">
          <div className={styles.filaTextos}>
            <strong>
              {fila.prefijo}
              <span className={styles.filaTitulo}>{fila.titulo}</span>
            </strong>
            {fila.detalle && <span>{fila.detalle}</span>}
          </div>
          <TripleRequisito
            valor={fila.valor}
            guardado={fila.guardado}
            onCambiar={(v) => onCambiar(fila, v)}
            etiqueta={fila.titulo}
            ayudas={ayudas}
            disabled={disabled}
          />
        </div>
      ))}
      {pie}
    </div>
  );
}

/** Catálogo de SGR+ (relaciones o documentos) con buscador y selección. */
export function Catalogo({
  titulo,
  icono,
  items,
  elegidoId,
  onElegir,
  onEditar,
  onNuevo,
  textoNuevo,
  tarea,
  controlNuevo,
  controlGrilla,
  controlEditar,
  placeholder,
  nota,
  cargando,
  error,
  textoVacio,
}) {
  const [busqueda, setBusqueda] = useState("");
  const termino = busqueda.trim().toLowerCase();
  const filtrados = items.filter(
    (i) => !termino || i.titulo.toLowerCase().includes(termino) || String(i.id).includes(termino),
  );

  const grillaVisible = usePermisos().permiso(tarea, controlGrilla) !== OCULTO;

  const renderLista = () => {
    if (!grillaVisible) {
      return <EstadoVacio borde={false} icon={FiInbox} message="Tu perfil no tiene habilitado este catálogo." />;
    }
    if (cargando) {
      return Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className={styles.itemSkeleton}>
          <Skeleton width="2.25rem" height="2.25rem" radius="0.65rem" />
          <Skeleton width="55%" height="0.85rem" />
        </div>
      ));
    }
    if (error) {
      return (
        <EstadoVacio borde={false} tono="error" icon={FiInbox} message={error} />
      );
    }
    if (filtrados.length === 0) {
      return (
        <EstadoVacio
          borde={false}
          icon={FiInbox}
          message={items.length === 0 ? textoVacio : "Nada coincide con la búsqueda."}
        />
      );
    }
    return filtrados.map((item) => {
      const activo = item.id === elegidoId;
      return (
        <div key={item.id} className={`${styles.item} ${activo ? styles.itemActivo : ""}`}>
          <button
            type="button"
            className={styles.itemElegir}
            onClick={() => onElegir(item.id)}
            aria-pressed={activo}
          >
            <span className={styles.itemIcono} aria-hidden="true">
              {icono}
            </span>
            <span className={styles.itemTextos}>
              <span className={styles.itemNombre}>
                {item.titulo || "-"}
                <span className={styles.idTag}>#{item.id}</span>
              </span>
              <span className={styles.itemSub}>{item.sub}</span>
            </span>
            <FiChevronRight className={styles.itemFlecha} aria-hidden="true" />
          </button>
          <ConPermiso tarea={tarea} control={controlEditar}>
            <BotonIcono
              variant="fantasma"
              className={styles.botonIcono}
              icon={FiEdit2}
              onClick={() => onEditar(item.id)}
              title="Editar el nombre"
              etiqueta={`Editar ${item.titulo}`}
            />
          </ConPermiso>
        </div>
      );
    });
  };

  return (
    <section className={`${styles.panel} ${styles.panelCatalogo}`} aria-label={titulo}>
      <div className={styles.catalogoCabecera}>
        <h2>
          {titulo}
          {!cargando && !error && grillaVisible && <span className={styles.contador}>{items.length}</span>}
        </h2>
        <ConPermiso tarea={tarea} control={controlNuevo}>
          <Button type="button" variant="suave" tamano="sm" onClick={onNuevo}>
            <FiPlus aria-hidden="true" /> {textoNuevo}
          </Button>
        </ConPermiso>
      </div>
      <CampoBusqueda
        className={styles.buscador}
        placeholder={placeholder}
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        aria-label={placeholder}
        onLimpiar={() => setBusqueda("")}
      />
      <div className={styles.items}>{renderLista()}</div>
      <p className={styles.nota}>
        <FiInfo aria-hidden="true" />
        <span>{nota}</span>
      </p>
    </section>
  );
}

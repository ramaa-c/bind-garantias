import React, { useRef } from "react";
import styles from "./Pestanas.module.css";

export const Pestanas = ({
  opciones = [],
  valor,
  onChange,
  variante = "segmentada",
  tamano = "md",
  modo = "pestanas",
  etiqueta,
  llenar = false,
  sinLinea = false,
  idPanel,
  className = "",
}) => {
  const refs = useRef({});
  const esFiltro = modo === "filtro";
  const habilitadas = opciones.filter((o) => !o.deshabilitada);

  const mover = (e, actual) => {
    const teclas = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!teclas.includes(e.key) || habilitadas.length === 0) return;
    e.preventDefault();
    const i = habilitadas.findIndex((o) => o.valor === actual);
    let destino = i;
    if (e.key === "ArrowRight") destino = (i + 1) % habilitadas.length;
    if (e.key === "ArrowLeft") destino = (i - 1 + habilitadas.length) % habilitadas.length;
    if (e.key === "Home") destino = 0;
    if (e.key === "End") destino = habilitadas.length - 1;
    const siguiente = habilitadas[destino];
    onChange(siguiente.valor);
    refs.current[siguiente.valor]?.focus();
  };

  const hayActiva = opciones.some((o) => o.valor === valor);

  return (
    <div
      className={`${styles.pestanas} ${styles[variante] || ""} ${tamano === "lg" ? styles.lg : ""} ${llenar ? styles.llenar : ""} ${sinLinea ? styles.sinLinea : ""} ${className}`}
      role={esFiltro ? "radiogroup" : "tablist"}
      aria-label={etiqueta}
    >
      {opciones.map((o, indice) => {
        const activa = o.valor === valor;
        const enfocable = activa || (!hayActiva && indice === 0);
        const boton = (
          <button
            key={o.valor}
            ref={(el) => {
              refs.current[o.valor] = el;
            }}
            type="button"
            id={idPanel ? `${idPanel}-tab-${o.valor}` : undefined}
            role={esFiltro ? "radio" : "tab"}
            aria-selected={esFiltro ? undefined : activa}
            aria-checked={esFiltro ? activa : undefined}
            aria-controls={!esFiltro && activa ? idPanel : undefined}
            tabIndex={enfocable ? 0 : -1}
            disabled={o.deshabilitada}
            title={o.title}
            className={`${styles.opcion} ${activa ? styles.activa : ""}`}
            onClick={() => onChange(o.valor)}
            onKeyDown={(e) => mover(e, o.valor)}
          >
            {o.tono && <span className={styles.punto} data-tono={o.tono} aria-hidden="true" />}
            {o.icono && (
              <span className={styles.icono} aria-hidden="true">
                {o.icono}
              </span>
            )}
            {o.etiquetaCorta ? (
              <>
                <span className={styles.textoLargo}>{o.etiqueta}</span>
                <span className={styles.textoCorto}>{o.etiquetaCorta}</span>
              </>
            ) : (
              o.etiqueta
            )}
            {o.cargando ? (
              <span className={`${styles.contador} ${styles.contadorCargando}`} aria-hidden="true" />
            ) : (
              o.contador !== undefined &&
              o.contador !== null && (
                <span className={styles.contador} data-tono={o.tonoContador}>
                  {o.contador}
                </span>
              )
            )}
            {o.adorno}
          </button>
        );
        if (!o.accion) return boton;
        return (
          <span key={o.valor} className={styles.conAccion}>
            {boton}
            <button
              type="button"
              className={styles.accion}
              aria-label={o.accion.etiqueta}
              title={o.accion.etiqueta}
              onClick={o.accion.onClick}
              disabled={o.accion.deshabilitada}
            >
              {o.accion.icono}
            </button>
          </span>
        );
      })}
    </div>
  );
};

export default Pestanas;

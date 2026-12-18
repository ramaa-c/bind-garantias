import React, { forwardRef } from "react";
import styles from "./Tabla.module.css";

export const Tabla = forwardRef(function Tabla(
  {
    columnas = [],
    cargando = false,
    filasCargando = 6,
    renderCargando,
    mostrarVacio = false,
    vacio,
    etiqueta,
    className = "",
    tablaClassName = "",
    barra,
    children,
  },
  ref,
) {
  let cuerpo = children;
  if (cargando && renderCargando) {
    cuerpo = Array.from({ length: filasCargando }).map((_, i) => renderCargando(i));
  } else if (mostrarVacio) {
    cuerpo = (
      <tr>
        <td colSpan={columnas.length} className={styles.celdaVacia}>
          {vacio}
        </td>
      </tr>
    );
  }

  return (
    <div className={`${styles.caja} ${className}`}>
      {barra && <div className={styles.barra}>{barra}</div>}
      <div className={styles.scroll} ref={ref}>
        <table className={`${styles.tabla} ${tablaClassName}`} aria-label={etiqueta} aria-busy={cargando || undefined}>
          <thead>
            <tr>
              {columnas.map((c, i) => (
                <th
                  key={c.clave ?? i}
                  scope="col"
                  title={c.title}
                  className={c.numerica ? styles.numerica : undefined}
                  style={{ width: c.ancho, textAlign: c.alineacion }}
                >
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{cuerpo}</tbody>
        </table>
      </div>
    </div>
  );
});

export const FilaTabla = ({ onClick, className = "", children, ...props }) => {
  const alTeclear = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick(e);
    }
  };

  return (
    <tr
      className={`${onClick ? styles.clickeable : ""} ${className}`}
      onClick={onClick}
      onKeyDown={onClick ? alTeclear : undefined}
      tabIndex={onClick ? 0 : undefined}
      {...props}
    >
      {children}
    </tr>
  );
};

export const AccionFila = ({ icono, tono, children, className = "", ...props }) => (
  <button type="button" className={`${styles.accion} ${className}`} data-tono={tono} {...props}>
    {icono && (
      <span className={styles.accionIcono} aria-hidden="true">
        {icono}
      </span>
    )}
    {children && <span className={styles.accionTexto}>{children}</span>}
  </button>
);

export default Tabla;

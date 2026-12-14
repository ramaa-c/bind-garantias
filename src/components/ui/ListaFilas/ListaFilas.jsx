import React from "react";
import { FiChevronRight } from "react-icons/fi";
import styles from "./ListaFilas.module.css";

export const ListaFilas = ({ variante = "plana", etiqueta, className = "", children, ...props }) => (
  <ul className={`${styles.lista} ${className}`} data-variante={variante} aria-label={etiqueta} {...props}>
    {children}
  </ul>
);

const armarGrilla = (partes) => ({
  columnas: partes.map(([, ancho]) => ancho).join(" "),
  areas: `"${partes.map(([area]) => area).join(" ")}"`,
});

export const FilaLista = ({
  inicio,
  titulo,
  etiquetas,
  meta,
  lado,
  acciones,
  accionesDebajo = false,
  onClick,
  etiqueta,
  tono,
  chevron = Boolean(onClick),
  columnas,
  className = "",
  style,
  ...props
}) => {
  const chevronMovil = chevron === true;

  const escritorio = armarGrilla(
    [
      inicio && ["inicio", "auto"],
      ["cuerpo", "minmax(0, 1fr)"],
      lado && ["lado", "auto"],
      acciones && ["acciones", "auto"],
      chevron && ["chevron", "auto"],
    ].filter(Boolean),
  );

  const primeraLinea = [
    inicio && ["inicio", "auto"],
    ["cuerpo", "minmax(0, 1fr)"],
    lado && ["lado", "auto"],
    acciones && !accionesDebajo && ["acciones", "auto"],
    chevronMovil && ["chevron", "auto"],
  ].filter(Boolean);
  const movil = armarGrilla(primeraLinea);
  if (acciones && accionesDebajo) {
    const segunda = primeraLinea.map(([area]) => (area === "inicio" ? "inicio" : "acciones"));
    movil.areas = `${movil.areas} "${segunda.join(" ")}"`;
  }

  return (
    <li
      className={`${styles.fila} ${onClick ? styles.clickeable : ""} ${className}`}
      data-tono={tono}
      style={{
        "--fila-columnas": columnas || escritorio.columnas,
        "--fila-areas": escritorio.areas,
        "--fila-columnas-movil": movil.columnas,
        "--fila-areas-movil": movil.areas,
        ...style,
      }}
      {...props}
    >
      {onClick && <button type="button" className={styles.cubre} onClick={onClick} aria-label={etiqueta} />}
      {inicio && <span className={styles.inicio}>{inicio}</span>}
      <span className={styles.cuerpo}>
        <span className={styles.linea}>
          <span className={styles.titulo}>{titulo}</span>
          {etiquetas && <span className={styles.etiquetas}>{etiquetas}</span>}
        </span>
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
      {lado && <span className={styles.lado}>{lado}</span>}
      {acciones && <span className={styles.acciones}>{acciones}</span>}
      {chevron && (
        <FiChevronRight className={`${styles.chevron} ${chevronMovil ? "" : styles.soloEscritorio}`} aria-hidden="true" />
      )}
    </li>
  );
};

export default ListaFilas;

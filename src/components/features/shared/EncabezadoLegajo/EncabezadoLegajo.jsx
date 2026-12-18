import React from "react";
import { FiFile } from "react-icons/fi";
import styles from "./EncabezadoLegajo.module.css";

export function EncabezadoLegajo({ icono = FiFile, titulo, extra, descripcion, accion }) {
  return (
    <header className={styles.encabezado}>
      <span className={styles.icono} aria-hidden="true">
        {React.createElement(icono)}
      </span>
      <div className={styles.texto}>
        <div className={styles.tituloFila}>
          <h4 className={styles.titulo} title={titulo}>{titulo}</h4>
          {extra}
        </div>
        {descripcion && <p className={styles.descripcion}>{descripcion}</p>}
      </div>
      {accion && <div className={styles.accion}>{accion}</div>}
    </header>
  );
}

export default EncabezadoLegajo;

import React from "react";
import { FiAlertCircle, FiCheckCircle, FiCircle } from "react-icons/fi";
import styles from "./TerceroDetalle.module.css";

export function ColumnaDetalle({ titulo, resumen, children }) {
  return (
    <section className={styles.columna}>
      <h4 className={styles.titulo}>
        {titulo}
        {resumen && <span className={styles.resumen}>{resumen}</span>}
      </h4>
      {children}
    </section>
  );
}

const ESTADOS = {
  completo: { Icono: FiCheckCircle, texto: null },
  falta: { Icono: FiAlertCircle, texto: "Falta" },
  opcional: { Icono: FiCircle, texto: "Opcional" },
};

export function FilaVerificacion({ estado, etiqueta, valor }) {
  const { Icono, texto } = ESTADOS[estado];
  const detalle = estado === "completo" ? valor : texto;
  return (
    <li className={styles.fila} data-estado={estado}>
      <Icono className={styles.filaIcono} aria-hidden="true" />
      <span className={styles.filaEtiqueta}>{etiqueta}</span>
      {detalle && (
        <span className={styles.filaValor} title={estado === "completo" ? valor : undefined}>
          {detalle}
        </span>
      )}
    </li>
  );
}

export default ColumnaDetalle;

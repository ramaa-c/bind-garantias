import React from "react";
import { OPCIONES_REQUISITO } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";

/**
 * Control de tres estados (No mostrar · Opcional · Obligatorio). Con
 * `guardado`, si el valor cambió respecto de lo guardado queda marcado.
 * `ayudas` es el texto del title de cada opción, por valor.
 */
export function TripleRequisito({ valor, guardado, onCambiar, etiqueta, ayudas = {}, disabled = false }) {
  const cambiado = guardado !== undefined && valor !== null && valor !== guardado;
  return (
    <div className={`${styles.triple} ${cambiado ? styles.tripleCambiado : ""}`} role="radiogroup" aria-label={etiqueta}>
      {OPCIONES_REQUISITO.map((opcion) => (
        <button
          key={opcion.valor}
          type="button"
          role="radio"
          aria-checked={valor === opcion.valor}
          className={`${styles.opcion} ${valor === opcion.valor ? styles[opcion.clase] : ""}`}
          onClick={() => onCambiar(opcion.valor)}
          title={ayudas[opcion.valor]}
          disabled={disabled}
        >
          {opcion.texto}
        </button>
      ))}
    </div>
  );
}

export default TripleRequisito;

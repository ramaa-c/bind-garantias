import React from "react";
import styles from "./PuntoEstado.module.css";

export const PuntoEstado = ({ tono = "neutro", vivo = false, pulso = false, cargando = false, className = "", ...props }) => (
  <span
    className={[styles.punto, vivo ? styles.vivo : "", pulso ? styles.pulso : "", cargando ? styles.cargando : "", className].filter(Boolean).join(" ")}
    data-tono={tono}
    aria-hidden="true"
    {...props}
  />
);

export default PuntoEstado;

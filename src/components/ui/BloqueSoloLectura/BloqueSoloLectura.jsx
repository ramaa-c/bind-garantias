import React from "react";
import styles from "./BloqueSoloLectura.module.css";

export const BloqueSoloLectura = ({ activo = false, className = "", children }) => (
  <fieldset className={`${styles.bloque} ${className}`} disabled={activo} data-solo-lectura={activo || undefined}>
    {children}
  </fieldset>
);

export default BloqueSoloLectura;

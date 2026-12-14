import React, { isValidElement } from "react";
import { FiInfo, FiAlertTriangle, FiCheckCircle, FiXCircle } from "react-icons/fi";
import styles from "./Aviso.module.css";

const ICONOS = {
  info: FiInfo,
  exito: FiCheckCircle,
  advertencia: FiAlertTriangle,
  error: FiXCircle,
};

export const Aviso = ({ children, tono = "info", titulo, icon, layout = "box", className = "", role, ...props }) => {
  const Icono = ICONOS[tono] || ICONOS.info;
  const icono = icon ? (isValidElement(icon) ? icon : React.createElement(icon)) : <Icono />;
  const rol = role || (tono === "error" || tono === "advertencia" ? "alert" : "status");

  return (
    <div className={`${styles.aviso} ${styles[layout] || ""} ${className}`} data-tono={tono} role={rol} {...props}>
      <span className={styles.icono} aria-hidden="true">
        {icono}
      </span>
      <div className={styles.contenido}>
        {titulo && <strong className={styles.titulo}>{titulo}</strong>}
        {children}
      </div>
    </div>
  );
};

export default Aviso;

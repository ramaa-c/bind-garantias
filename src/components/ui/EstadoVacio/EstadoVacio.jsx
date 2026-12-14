import React, { isValidElement } from "react";
import { Button } from "../Button/Button";
import styles from "./EstadoVacio.module.css";

export const EstadoVacio = ({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  tamano = "md",
  tono,
  borde = true,
  className = "",
  children,
}) => {
  const clases = [styles.vacio, styles[tamano], borde ? styles.conBorde : "", className].filter(Boolean).join(" ");
  const icono = icon ? (isValidElement(icon) ? icon : React.createElement(icon)) : null;

  return (
    <div className={clases} data-tono={tono}>
      {icono && (
        <span className={styles.icono} aria-hidden="true">
          {icono}
        </span>
      )}
      {title && <p className={styles.titulo}>{title}</p>}
      {message && <p className={styles.mensaje}>{message}</p>}
      {actionLabel && onAction && (
        <Button variant="secundario" tamano="sm" onClick={onAction} className={styles.accion}>
          {actionLabel}
        </Button>
      )}
      {children && <div className={styles.extra}>{children}</div>}
    </div>
  );
};

export default EstadoVacio;

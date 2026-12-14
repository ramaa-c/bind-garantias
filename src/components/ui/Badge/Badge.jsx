import React from "react";
import styles from "./Badge.module.css";

export const Badge = ({
  children,
  tono = "neutro",
  forma = "pill",
  tamano = "sm",
  punto = false,
  icono,
  className = "",
  ...props
}) => {
  const clases = [styles.badge, styles[forma], styles[tamano], className].filter(Boolean).join(" ");

  return (
    <span className={clases} data-tono={tono} {...props}>
      {punto && <span className={styles.punto} aria-hidden="true" />}
      {icono && (
        <span className={styles.icono} aria-hidden="true">
          {icono}
        </span>
      )}
      {children}
    </span>
  );
};

export default Badge;

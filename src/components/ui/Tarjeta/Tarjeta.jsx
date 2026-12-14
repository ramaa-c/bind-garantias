import React, { forwardRef } from "react";
import styles from "./Tarjeta.module.css";

export const Tarjeta = forwardRef(function Tarjeta(
  { as = "div", padding = "md", acento, interactiva = false, className = "", children, ...props },
  ref,
) {
  const clases = [
    styles.tarjeta,
    styles[padding],
    acento ? styles.conAcento : "",
    interactiva ? styles.interactiva : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return React.createElement(as, { ref, className: clases, "data-tono": acento, ...props }, children);
});

export default Tarjeta;

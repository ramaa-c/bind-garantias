import React, { forwardRef } from "react";
import { FiSearch, FiX } from "react-icons/fi";
import styles from "./CampoBusqueda.module.css";

export const CampoBusqueda = forwardRef(function CampoBusqueda(
  { value, onLimpiar, placeholder = "Buscar", className = "", children, "aria-label": ariaLabel, ...props },
  ref,
) {
  const hayTexto = value !== undefined && value !== null && String(value).length > 0;

  return (
    <label className={`${styles.campo} ${className}`}>
      <FiSearch className={styles.icono} aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        className={styles.input}
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        autoComplete="off"
        {...props}
      />
      {onLimpiar && hayTexto && (
        <button type="button" className={styles.limpiar} onClick={onLimpiar} aria-label="Limpiar búsqueda">
          <FiX aria-hidden="true" />
        </button>
      )}
      {children}
    </label>
  );
});

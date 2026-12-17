import React from "react";
import styles from "./Switch.module.css";

export const Switch = ({
  checked = false,
  onChange,
  disabled = false,
  tamano = "md",
  label,
  etiqueta,
  id,
}) => {
  const handleToggle = () => {
    if (disabled) return;
    onChange?.(!checked);
  };

  return (
    <label className={`${styles.wrapper} ${disabled ? styles.disabled : ""}`} htmlFor={id}>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-label={etiqueta ?? (typeof label === "string" ? label : undefined)}
        disabled={disabled}
        className={`${styles.track} ${styles[tamano] || styles.md} ${checked ? styles.checked : ""}`}
        onClick={handleToggle}
      >
        <span className={styles.thumb} />
      </button>
      {label && <span className={styles.label}>{label}</span>}
    </label>
  );
};

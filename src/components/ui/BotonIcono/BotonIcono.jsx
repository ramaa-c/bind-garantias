import React, { forwardRef } from "react";
import { FiCheck, FiX } from "react-icons/fi";
import { Spinner } from "../Spinner/Spinner";
import styles from "./BotonIcono.module.css";

const TAMANO_ICONO = { sm: 14, md: 16, lg: 18 };

export const BotonIcono = forwardRef(function BotonIcono(
  {
    icon: Icono,
    icono,
    etiqueta,
    title,
    variant = "neutro",
    tamano = "md",
    tono,
    isLoading = false,
    isDone = false,
    atenuado = false,
    disabled = false,
    className = "",
    ...props
  },
  ref,
) {
  const tamanoIcono = TAMANO_ICONO[tamano] ?? TAMANO_ICONO.md;
  let contenido = icono ?? (Icono ? <Icono size={tamanoIcono} aria-hidden="true" /> : null);
  if (isLoading) contenido = <Spinner tamano="sm" />;
  else if (isDone) contenido = <FiCheck size={tamanoIcono} aria-hidden="true" />;

  return (
    <button
      ref={ref}
      type="button"
      className={`${styles.boton} ${styles[variant] || ""} ${styles[tamano] || ""} ${isDone ? styles.hecho : ""} ${className}`}
      data-tono={tono}
      data-atenuado={atenuado || undefined}
      aria-label={etiqueta ?? title}
      aria-busy={isLoading || undefined}
      title={title ?? etiqueta}
      disabled={disabled || isLoading || isDone}
      {...props}
    >
      {contenido}
    </button>
  );
});

export const BotonCerrar = forwardRef(function BotonCerrar({ etiqueta = "Cerrar", ...props }, ref) {
  return <BotonIcono ref={ref} icon={FiX} etiqueta={etiqueta} {...props} />;
});

export default BotonIcono;

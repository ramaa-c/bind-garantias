import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useEscape } from "../../../hooks/useEscape";
import styles from "./Drawer.module.css";

export const Drawer = ({
  isOpen,
  onClose,
  children,
  ancho = "md",
  etiqueta,
  etiquetadoPor,
  pausado = false,
  enfoqueInicialRef,
  className = "",
}) => {
  const panelRef = useRef(null);

  useEscape(() => {
    if (!pausado) onClose();
  }, isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;
    const html = document.documentElement;
    const previoBody = document.body.style.overflow;
    const previoHtml = html.style.overflow;
    document.body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    const enfoque = setTimeout(() => {
      (enfoqueInicialRef?.current || panelRef.current)?.focus();
    }, 50);
    return () => {
      clearTimeout(enfoque);
      document.body.style.overflow = previoBody;
      html.style.overflow = previoHtml;
    };
  }, [isOpen, enfoqueInicialRef]);

  if (!isOpen) return null;

  return createPortal(
    <div className={styles.capa}>
      <div className={styles.fondo} onClick={() => !pausado && onClose()} aria-hidden="true" />
      <aside
        ref={panelRef}
        className={`${styles.panel} ${styles[ancho] || ""} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={etiquetadoPor ? undefined : etiqueta}
        aria-labelledby={etiquetadoPor}
        tabIndex={-1}
      >
        {children}
      </aside>
    </div>,
    document.body,
  );
};

export default Drawer;

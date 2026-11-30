import React, { useEffect, useRef, useState } from "react";
import { FiChevronDown, FiMoreHorizontal } from "react-icons/fi";
import { OPCIONES_REQUISITO, siguienteValor, textoDeValor } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";

const CLASE_CELDA = { 0: styles.celdaNo, 1: styles.celdaObligatorio, 2: styles.celdaOpcional };

/** Celda de la matriz: cada clic avanza al siguiente estado. */
export function CeldaRequisito({ valor, guardado, onCambiar, etiqueta, disabled = false }) {
  const cambiada = valor !== guardado;
  return (
    <button
      type="button"
      className={`${styles.celda} ${CLASE_CELDA[valor] || styles.celdaNo} ${cambiada ? styles.celdaCambiada : ""}`}
      onClick={() => onCambiar(siguienteValor(valor))}
      disabled={disabled}
      aria-label={`${etiqueta}: ${textoDeValor(valor)}. Cambiar`}
      title={cambiada ? `Antes: ${textoDeValor(guardado)}` : "Clic para cambiar"}
    >
      {valor === 0 ? "—" : textoDeValor(valor)}
    </button>
  );
}

/** Control de tres estados (mobile y paneles). */
export function TripleRequisito({ valor, guardado, onCambiar, etiqueta, disabled = false, corto = false }) {
  return (
    <div
      className={`${styles.triple} ${guardado !== undefined && valor !== guardado ? styles.tripleCambiado : ""}`}
      role="radiogroup"
      aria-label={etiqueta}
    >
      {OPCIONES_REQUISITO.map((opcion) => (
        <button
          key={opcion.valor}
          type="button"
          role="radio"
          aria-checked={valor === opcion.valor}
          className={`${styles.opcion} ${valor === opcion.valor ? styles[opcion.clase] : ""}`}
          onClick={() => onCambiar(opcion.valor)}
          disabled={disabled}
        >
          {corto ? opcion.corto : opcion.texto}
        </button>
      ))}
    </div>
  );
}

/** Menú chico con los tres estados, para aplicar a una columna o a una fila. */
export function MenuAplicar({ etiqueta, onElegir, disabled = false, icono = "flecha", texto = "aplicar" }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrar = (e) => {
      if (!ref.current?.contains(e.target)) setAbierto(false);
    };
    const escape = (e) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);

  return (
    <span className={styles.menuAplicar} ref={ref}>
      <button
        type="button"
        className={icono === "puntos" ? styles.botonIcono : styles.botonAplicar}
        onClick={() => setAbierto((v) => !v)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={etiqueta}
        title={etiqueta}
      >
        {icono === "puntos" ? (
          <FiMoreHorizontal aria-hidden="true" />
        ) : (
          <>
            {texto} <FiChevronDown aria-hidden="true" />
          </>
        )}
      </button>
      {abierto && (
        <span className={styles.menuLista} role="menu">
          <span className={styles.menuTitulo}>{etiqueta}</span>
          {OPCIONES_REQUISITO.map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              role="menuitem"
              className={`${styles.menuItem} ${styles[`menu_${opcion.clase}`]}`}
              onClick={() => {
                onElegir(opcion.valor);
                setAbierto(false);
              }}
            >
              <i aria-hidden="true" />
              {opcion.texto}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

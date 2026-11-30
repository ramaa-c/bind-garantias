import React from "react";
import { FiEdit2 } from "react-icons/fi";
import { CeldaRequisito, MenuAplicar } from "./ControlesRequisito";
import styles from "./RequisitosLegajo.module.css";

/**
 * Matriz de requisitos (escritorio). Filas agrupadas; cada columna es un
 * tipo de persona o una relación. `valor(columna)` devuelve null cuando la
 * celda no aplica. Sin `editable`, las celdas no se muestran (sin cadena).
 */
export function MatrizRequisitos({ columnas, grupos, editable = true, deshabilitada = false, pie }) {
  const ancho = { gridTemplateColumns: `minmax(19rem, 2.2fr) repeat(${columnas.length}, minmax(6.5rem, 1fr))` };
  // El mínimo se fija a mano: con max-content las fracciones se estiran.
  const minimo = { minWidth: `calc(21rem + ${columnas.length} * 6.85rem)` };

  return (
    <div className={styles.matriz} style={minimo} role="table" aria-rowcount={grupos.reduce((n, g) => n + g.filas.length, 0)}>
      <div className={`${styles.mFila} ${styles.mCabecera}`} style={ancho} role="row">
        <span role="columnheader" />
        {columnas.map((col) => (
          <span key={col.id} role="columnheader" className={styles.mColumna}>
            <span className={styles.mColumnaTitulo} title={col.etiqueta}>
              {col.etiqueta}
              {col.marca}
              {col.onRenombrar && (
                <button
                  type="button"
                  className={styles.botonIcono}
                  onClick={col.onRenombrar}
                  aria-label={`Renombrar ${col.etiqueta}`}
                  title="Renombrar"
                >
                  <FiEdit2 aria-hidden="true" />
                </button>
              )}
            </span>
          </span>
        ))}
      </div>

      {grupos.map((grupo) => (
        <div key={grupo.id} role="rowgroup">
          <div className={`${styles.mFila} ${styles.mGrupo}`} style={ancho} role="row">
            <span className={styles.mGrupoTitulo}>
              {grupo.icono}
              {grupo.titulo}
              <span className={styles.contador}>{grupo.filas.length}</span>
            </span>
            {columnas.map((col) => (
              <span key={col.id} className={styles.mCeldaCentro}>
                {editable && grupo.onAplicarColumna && grupo.filas.length > 0 && (
                  <MenuAplicar
                    etiqueta={`${grupo.tituloCorto || grupo.titulo} · ${col.etiqueta}`}
                    onElegir={(v) => grupo.onAplicarColumna(col.id, v)}
                    disabled={deshabilitada}
                  />
                )}
              </span>
            ))}
          </div>

          {grupo.filas.length === 0 && grupo.vacio && <p className={styles.mVacio}>{grupo.vacio}</p>}

          {grupo.filas.map((fila) => (
            <div key={fila.id} className={`${styles.mFila} ${styles.mDato}`} style={ancho} role="row">
              <span className={styles.mNombre} role="rowheader">
                {fila.idCatalogo && <span className={styles.idTag}>#{fila.idCatalogo}</span>}
                <span className={styles.mNombreTextos}>
                  <b title={fila.titulo}>{fila.titulo}</b>
                  {fila.sub && <span>{fila.sub}</span>}
                </span>
                <span className={styles.mHerramientas}>
                  {fila.onRenombrar && (
                    <button
                      type="button"
                      className={styles.botonIcono}
                      onClick={fila.onRenombrar}
                      aria-label={`Renombrar ${fila.titulo}`}
                      title="Renombrar"
                    >
                      <FiEdit2 aria-hidden="true" />
                    </button>
                  )}
                  {editable && grupo.onAplicarFila && (
                    <MenuAplicar
                      icono="puntos"
                      etiqueta={`${fila.titulo} · todas las columnas`}
                      onElegir={(v) => grupo.onAplicarFila(fila, v)}
                      disabled={deshabilitada}
                    />
                  )}
                </span>
              </span>
              {columnas.map((col) => {
                const valor = editable ? fila.valor(col.id) : undefined;
                return (
                  <span key={col.id} className={styles.mCeldaCentro} role="cell">
                    {!editable ? null : valor === null ? (
                      <span className={styles.noAplica}>no aplica</span>
                    ) : (
                      <CeldaRequisito
                        valor={valor}
                        guardado={fila.guardado(col.id)}
                        onCambiar={(v) => fila.onCambiar(col.id, v)}
                        etiqueta={`${fila.titulo} en ${col.etiqueta}`}
                        disabled={deshabilitada}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          ))}

          {grupo.alPie && <div className={styles.mAccion}>{grupo.alPie}</div>}
        </div>
      ))}

      {pie && (
        <div className={`${styles.mFila} ${styles.mPie}`} style={ancho} role="row">
          <span>{pie.titulo}</span>
          {columnas.map((col) => (
            <span key={col.id} className={styles.mCeldaCentro}>
              {pie.valor(col.id)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default MatrizRequisitos;

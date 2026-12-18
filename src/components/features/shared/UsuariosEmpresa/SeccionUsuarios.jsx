import React, { useId } from "react";
import { Skeleton } from "../../../ui/Skeleton/Skeleton";
import { ListaFilas } from "../../../ui/ListaFilas/ListaFilas";
import styles from "./UsuariosEmpresa.module.css";

export function SeccionUsuarios({ titulo, cantidad, resumen, cargando = false, filasCargando = 3, children }) {
  const id = useId();
  return (
    <section className={styles.seccion} aria-labelledby={id}>
      <div className={styles.seccionCabecera}>
        <h2 id={id} className={styles.seccionTitulo}>
          {titulo} {!cargando && cantidad != null && <span className={styles.cuenta}>{cantidad}</span>}
        </h2>
        {!cargando && resumen && <span className={styles.resumen}>{resumen}</span>}
      </div>
      <ListaFilas variante="agrupada" etiqueta={titulo}>
        {cargando
          ? Array.from({ length: filasCargando }).map((_, i) => (
              <li key={i} className={styles.filaEsqueleto}>
                <Skeleton height="3.25rem" radius="var(--radio-lg)" />
              </li>
            ))
          : children}
      </ListaFilas>
    </section>
  );
}

export default SeccionUsuarios;

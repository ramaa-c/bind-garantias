import React from "react";
import { FiInfo } from "react-icons/fi";
import styles from "../../DocumentosLegajo.module.css";

const EMAIL_SOPORTE = "soporte@bind.com.ar";

export function AvisoRevisionTercero() {
  return (
    <div className={styles.avisoRevisionTercero} role="note">
      <FiInfo size={14} className={styles.avisoRevisionTerceroIcono} aria-hidden="true" />
      <p className={styles.avisoRevisionTerceroTexto}>
        Estamos revisando los datos de esta persona. Para conocer su situación o completar
        información, escribinos a{" "}
        <a href={`mailto:${EMAIL_SOPORTE}`} className={styles.avisoRevisionTerceroLink}>
          {EMAIL_SOPORTE}
        </a>
        .
      </p>
    </div>
  );
}


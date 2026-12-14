import React from "react";
import { FiChevronRight, FiCheck, FiX, FiSlash } from "react-icons/fi";
import { tonoDeEstado } from "../../../../utils/tonoDeEstado";
import { Badge } from "../../../ui/Badge/Badge";
import { PuntoEstado } from "../../../ui/PuntoEstado/PuntoEstado";
import styles from "./FilaSolicitudHistorial.module.css";

const ICONO_POR_TONO = {
  exito: FiCheck,
  error: FiX,
};

export const FilaSolicitudHistorial = ({ solicitud, onVerDetalle }) => {
  const tono = tonoDeEstado("solicitud", solicitud.tipoLimiteEstadoId, solicitud.estado);
  const Icono = ICONO_POR_TONO[tono] || FiSlash;
  const verDetalle = () => onVerDetalle?.(solicitud);

  return (
    <button
      type="button"
      className={styles.fila}
      onClick={verDetalle}
      aria-label={`Ver detalle de la solicitud N° ${solicitud.id}`}
    >
      <PuntoEstado tono={tono} vivo />

      <span className={styles.info}>
        <span className={styles.tipo}>
          {solicitud.tipo || "Operación"}
          {solicitud.lineaNombre && solicitud.lineaNombre !== solicitud.tipo && (
            <span className={styles.linea}> · {solicitud.lineaNombre}</span>
          )}
        </span>
        <span className={styles.meta}>
          N° {solicitud.id} · {solicitud.fecha || "-"}
        </span>
      </span>

      <span className={styles.lado}>
        <span className={styles.monto}>
          <span className={styles.moneda}>{solicitud.moneda || "$"}</span> {solicitud.monto}
        </span>
        <Badge tono={tono} icono={<Icono />} className={styles.pill}>
          {solicitud.estado}
        </Badge>
      </span>

      <FiChevronRight className={styles.chevron} aria-hidden="true" />
    </button>
  );
};

export default FilaSolicitudHistorial;

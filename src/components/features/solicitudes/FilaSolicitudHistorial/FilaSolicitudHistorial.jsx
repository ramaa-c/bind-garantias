import React from "react";
import { FiCheck, FiX, FiSlash } from "react-icons/fi";
import { tonoDeEstado } from "../../../../utils/tonoDeEstado";
import { Badge } from "../../../ui/Badge/Badge";
import { PuntoEstado } from "../../../ui/PuntoEstado/PuntoEstado";
import { FilaLista } from "../../../ui/ListaFilas/ListaFilas";
import styles from "./FilaSolicitudHistorial.module.css";

const ICONO_POR_TONO = {
  exito: FiCheck,
  error: FiX,
};

export const FilaSolicitudHistorial = ({ solicitud, onVerDetalle }) => {
  const tono = tonoDeEstado("solicitud", solicitud.tipoLimiteEstadoId, solicitud.estado);
  const Icono = ICONO_POR_TONO[tono] || FiSlash;

  return (
    <FilaLista
      tono={tono}
      onClick={() => onVerDetalle?.(solicitud)}
      etiqueta={`Ver detalle de la solicitud N° ${solicitud.id}`}
      inicio={<PuntoEstado tono={tono} vivo />}
      titulo={
        <>
          {solicitud.tipo || "Operación"}
          {solicitud.lineaNombre && solicitud.lineaNombre !== solicitud.tipo && (
            <span className={styles.linea}> · {solicitud.lineaNombre}</span>
          )}
        </>
      }
      meta={`N° ${solicitud.id} · ${solicitud.fecha || "-"}`}
      lado={
        <span className={styles.lado}>
          <span className={styles.monto}>
            <span className={styles.moneda}>{solicitud.moneda || "$"}</span> {solicitud.monto}
          </span>
          <Badge tono={tono} icono={<Icono />} className={styles.pill}>
            {solicitud.estado}
          </Badge>
        </span>
      }
    />
  );
};

export default FilaSolicitudHistorial;

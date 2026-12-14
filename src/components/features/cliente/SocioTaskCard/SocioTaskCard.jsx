import React from "react";
import { FiCheckCircle, FiAlertCircle, FiEdit2, FiTrash2 } from "react-icons/fi";
import styles from "./SocioTaskCard.module.css";
import { PuntoEstado } from "../../../ui/PuntoEstado/PuntoEstado";
import { Badge } from "../../../ui/Badge/Badge";

export const SocioTaskCard = ({ socio, index, isCompleto, intentoAvanzar, onEdit, onDelete }) => {
  const tonoPunto = isCompleto ? "exito" : intentoAvanzar ? "error" : "advertencia";


  const rowClass = isCompleto
    ? styles.rowSuccess
    : intentoAvanzar
    ? styles.rowError
    : "";

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onEdit(index);
        }
      }}
      className={`${styles.row} ${rowClass}`}
      onClick={() => onEdit(index)}
    >
      <PuntoEstado tono={tonoPunto} />

      <div className={styles.info}>
        <strong className={styles.nombre}>{socio.nombre}</strong>
        <span className={styles.sub}>CUIT {socio.cuit}</span>
      </div>

      <span className={styles.participacion}>{socio.participacion}%</span>

      <Badge tono={tonoPunto} className={styles.badge}>
        {isCompleto ? "Completo" : "Pendiente"}
      </Badge>

      <button
        type="button"
        className={styles.editBtn}
        onClick={(e) => { e.stopPropagation(); onEdit(index); }}
        title="Editar"
      >
        <FiEdit2 size={13} />
      </button>

      {onDelete && (
        <button
          type="button"
          className={styles.deleteBtn}
          onClick={(e) => { e.stopPropagation(); onDelete(index); }}
          title="Eliminar"
        >
          <FiTrash2 size={13} />
        </button>
      )}
    </div>
  );
};
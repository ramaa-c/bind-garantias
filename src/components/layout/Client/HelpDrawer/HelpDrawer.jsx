import React from "react";
import { FiX } from "react-icons/fi";
import { Drawer } from "../../../ui/Drawer/Drawer";
import { Badge } from "../../../ui/Badge/Badge";
import { PanelDudas } from "../../../features/shared/PanelDudas/PanelDudas";
import styles from "./HelpDrawer.module.css";

export function HelpDrawer({ isOpen, onClose }) {
  return (
    <Drawer isOpen={isOpen} onClose={onClose} etiqueta="Dudas frecuentes">
      <div className={styles.cabecera}>
        <Badge tono="acento" forma="tag">
          Centro de Ayuda
        </Badge>
        <button
          type="button"
          className={styles.cerrar}
          onClick={onClose}
          aria-label="Cerrar"
        >
          <FiX size={16} />
        </button>
      </div>
      <div className={styles.cuerpo}>
        <PanelDudas />
      </div>
    </Drawer>
  );
}

import React from "react";
import { Drawer } from "../../../ui/Drawer/Drawer";
import { Badge } from "../../../ui/Badge/Badge";
import { PanelDudas } from "../../../features/cliente/PanelDudas/PanelDudas";
import styles from "./HelpDrawer.module.css";
import { BotonCerrar } from "../../../ui/BotonIcono/BotonIcono";

export function HelpDrawer({ isOpen, onClose }) {
  return (
    <Drawer isOpen={isOpen} onClose={onClose} etiqueta="Dudas frecuentes">
      <div className={styles.cabecera}>
        <Badge tono="acento" forma="tag">
          Centro de Ayuda
        </Badge>
        <BotonCerrar tamano="lg" onClick={onClose} />
      </div>
      <div className={styles.cuerpo}>
        <PanelDudas />
      </div>
    </Drawer>
  );
}

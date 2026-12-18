import React from "react";
import { FiBriefcase, FiClock, FiMail, FiShield } from "react-icons/fi";
import { Badge } from "../../../ui/Badge/Badge";
import { FilaLista } from "../../../ui/ListaFilas/ListaFilas";
import { ROL_ADMIN, ROL_VENDOR } from "../../../../hooks/useUsuariosEmpresa";
import { ETIQUETA_ROL, formatearFechaAcceso, inicialesDeEmail } from "./usuariosEmpresa";
import styles from "./UsuariosEmpresa.module.css";

const TONO_ROL = {
  [ROL_ADMIN]: "acento",
  [ROL_VENDOR]: "info",
};

export function FilaUsuarioEmpresa({ usuario, invitacion = false, etiquetasExtra, acciones }) {
  if (invitacion) {
    return (
      <FilaLista
        inicio={
          <span className={styles.avatar} data-invitacion="" aria-hidden="true">
            <FiMail />
          </span>
        }
        titulo={
          <span className={styles.emailInvitacion} title={usuario.email}>
            {usuario.nombre || usuario.email}
          </span>
        }
        etiquetas={
          <Badge tono="advertencia" icono={<FiClock />}>
            Pendiente
          </Badge>
        }
        meta={`${usuario.nombre ? `${usuario.email} · ` : ""}Todavía no se registró`}
        acciones={acciones}
      />
    );
  }

  return (
    <FilaLista
      inicio={
        <span className={styles.avatar} aria-hidden="true">
          {inicialesDeEmail(usuario.email)}
        </span>
      }
      titulo={<span title={usuario.email}>{usuario.email}</span>}
      etiquetas={
        <>
          {usuario.esVos && <Badge>Vos</Badge>}
          <Badge tono={TONO_ROL[usuario.rol] || "neutro"}>
            {usuario.rol === ROL_ADMIN && <FiShield aria-hidden="true" />}
            {usuario.rol === ROL_VENDOR && <FiBriefcase aria-hidden="true" />}
            {ETIQUETA_ROL[usuario.rol]}
          </Badge>
          {etiquetasExtra}
        </>
      }
      meta={usuario.desde ? `Con acceso desde el ${formatearFechaAcceso(usuario.desde)}` : "Con acceso"}
      acciones={acciones}
    />
  );
}

export default FilaUsuarioEmpresa;

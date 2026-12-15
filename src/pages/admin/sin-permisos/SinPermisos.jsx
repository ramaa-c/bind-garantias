import React from "react";
import { useNavigate } from "react-router-dom";
import { FiAlertTriangle, FiLock, FiLogOut } from "react-icons/fi";
import { Button, EstadoVacio } from "../../../components/ui";
import { useAuthStore } from "../../../store/useAuthStore";
import styles from "./SinPermisos.module.css";

export default function SinPermisos({ error = false, onReintentar }) {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((state) => state.clearAuth);

  const cerrarSesion = () => {
    clearAuth();
    navigate("/login");
  };

  return (
    <div className={styles.contenedor}>
      <EstadoVacio
        icon={error ? <FiAlertTriangle /> : <FiLock />}
        tono={error ? "error" : "advertencia"}
        title={error ? "No pudimos cargar tus permisos" : "No tenés permisos asignados en la web"}
        message={
          error
            ? "Hubo un problema al consultar los permisos de tu perfil. Probá de nuevo en unos segundos."
            : "Tu perfil de SGR+ no tiene ninguna pantalla habilitada en el panel. Consultá con el administrador de SGR+."
        }
        actionLabel={error ? "Reintentar" : undefined}
        onAction={error ? onReintentar : undefined}
      >
        <Button variant="neutro" tamano="sm" icono={<FiLogOut />} onClick={cerrarSesion}>
          Cerrar sesión
        </Button>
      </EstadoVacio>
    </div>
  );
}

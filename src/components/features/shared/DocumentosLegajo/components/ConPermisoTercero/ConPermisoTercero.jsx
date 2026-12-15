import React from "react";
import { useLegajoAdmin } from "../../../../../../context/legajoAdminContext";
import { ConPermiso } from "../../../../../guards/ConPermiso/ConPermiso";
import { TAREAS } from "../../../../../../seguridad/permisos";

export const ConPermisoTercero = ({ control, children }) => {
  const esAdmin = useLegajoAdmin();
  if (!esAdmin) return children;
  return (
    <ConPermiso tarea={TAREAS.EmpresaTerceros} control={control}>
      {children}
    </ConPermiso>
  );
};

export default ConPermisoTercero;

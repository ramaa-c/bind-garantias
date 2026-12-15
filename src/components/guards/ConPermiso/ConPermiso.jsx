import { Children, cloneElement, isValidElement } from "react";
import { usePermisos } from "../../../hooks/useSeguridad";
import { DESHABILITADO, HABILITADO, OCULTO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";

const deshabilitar = (hijo) =>
  isValidElement(hijo)
    ? cloneElement(hijo, { disabled: true, title: hijo.props.title ?? TEXTO_SIN_PERMISO })
    : hijo;

export const ConPermiso = ({ tarea, control, siOculto = null, children }) => {
  const { permiso } = usePermisos();
  const valor = permiso(tarea, control);

  if (valor === OCULTO) return siOculto;

  if (typeof children === "function") {
    return children({
      permiso: valor,
      habilitado: valor === HABILITADO,
      deshabilitado: valor === DESHABILITADO,
    });
  }

  if (valor === HABILITADO) return children;

  return Children.map(children, deshabilitar);
};

export default ConPermiso;

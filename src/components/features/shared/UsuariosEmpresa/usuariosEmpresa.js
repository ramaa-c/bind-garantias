import { ROL_ADMIN, ROL_USUARIO, ROL_VENDOR } from "../../../../hooks/useUsuariosEmpresa";

export const ETIQUETA_ROL = {
  [ROL_ADMIN]: "Administrador",
  [ROL_USUARIO]: "Usuario",
  [ROL_VENDOR]: "Vendor",
};

export const formatearFechaAcceso = (iso) => {
  if (!iso) return "";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "short" }).format(fecha);
};

export const inicialesDeEmail = (email) => {
  const local = String(email || "").split("@")[0];
  const partes = local.split(/[._\-+]+/).filter(Boolean);
  return ((partes[0]?.[0] || "") + (partes[1]?.[0] || partes[0]?.[1] || "")).toUpperCase() || "?";
};

export const rolDeVinculo = (vinculo) =>
  vinculo.esVendorCadena ? ROL_VENDOR : vinculo.esAdministradorCuit ? ROL_ADMIN : ROL_USUARIO;

const plural = (cantidad, singular, varios) => `${cantidad} ${cantidad === 1 ? singular : varios}`;

export const resumenRoles = (usuarios) => {
  const admins = usuarios.filter((u) => u.rol === ROL_ADMIN).length;
  const comunes = usuarios.filter((u) => u.rol === ROL_USUARIO).length;
  const vendors = usuarios.filter((u) => u.rol === ROL_VENDOR).length;
  return [
    plural(admins, "administrador", "administradores"),
    plural(comunes, "usuario", "usuarios"),
    vendors > 0 && plural(vendors, "vendor", "vendors"),
  ]
    .filter(Boolean)
    .join(" · ");
};

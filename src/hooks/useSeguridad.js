import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { seguridadService } from "../services/seguridadService";
import { queryClient } from "../api/queryClient";
import { esAdminGeneralToken } from "../api/tokenApi";
import { useAuthStore } from "../store/useAuthStore";
import {
  CLAVE_PERMISOS,
  CONTROL_PANTALLA,
  DESHABILITADO,
  HABILITADO,
  MENU_ADMIN,
  OCULTO,
  ORDEN_MENU_ADMIN,
  existeEnCatalogo,
  leerPermiso,
  pantallasDeRuta,
  rutaAdmin,
} from "../seguridad/permisos";

export { CLAVE_PERMISOS };
export const CLAVE_PERFILES = ["seguridad", "perfiles"];
export const CLAVE_PERMISOS_PERFIL = ["seguridad", "perfil"];

export const ESTADO_PERMISOS = Object.freeze({
  NO_APLICA: "noAplica",
  CARGANDO: "cargando",
  ACTIVO: "activo",
  SIN_SEGURIDAD: "sinSeguridad",
  SIN_ACCESO: "sinAcceso",
  ERROR: "error",
});

const ESTADOS_SIN_RESTRICCION = [ESTADO_PERMISOS.NO_APLICA, ESTADO_PERMISOS.SIN_SEGURIDAD];

export const recargarPermisos = () => queryClient.invalidateQueries({ queryKey: CLAVE_PERMISOS });

const avisarControlDesconocido = (tarea, control) => {
  if (import.meta.env.DEV && !existeEnCatalogo(tarea, control)) {
    console.warn(`Permiso fuera del catálogo: ${tarea}/${control}`);
  }
};

const consultarPermisos = async () => {
  try {
    return { estado: ESTADO_PERMISOS.ACTIVO, ...(await seguridadService.obtenerPermisos()) };
  } catch (error) {
    const status = error?.response?.status;
    if (status === 404) return { estado: ESTADO_PERMISOS.SIN_SEGURIDAD };
    if (status === 403) return { estado: ESTADO_PERMISOS.SIN_ACCESO };
    throw error;
  }
};

const resolverEstado = (aplica, consulta) => {
  if (!aplica) return ESTADO_PERMISOS.NO_APLICA;
  if (consulta.data) return consulta.data.estado;
  if (consulta.isError) return ESTADO_PERMISOS.ERROR;
  return ESTADO_PERMISOS.CARGANDO;
};

export const usePermisos = () => {
  const email = useAuthStore((state) => state.user?.email || "");
  const aplica = !!email && esAdminGeneralToken();

  const consulta = useQuery({
    queryKey: [...CLAVE_PERMISOS, email],
    queryFn: consultarPermisos,
    enabled: aplica,
    staleTime: Infinity,
    retryOnMount: false,
    retry: (fallas, error) => !error?.response && fallas < 2,
  });

  const estado = resolverEstado(aplica, consulta);
  const permisos = consulta.data?.permisos;
  const sinRestriccion = ESTADOS_SIN_RESTRICCION.includes(estado);

  const permiso = useCallback(
    (tarea, control) => {
      avisarControlDesconocido(tarea, control);
      if (sinRestriccion) return HABILITADO;
      if (estado !== ESTADO_PERMISOS.ACTIVO) return OCULTO;
      return leerPermiso(permisos, tarea, control);
    },
    [estado, permisos, sinRestriccion],
  );

  const puedeVer = useCallback((tarea, control) => permiso(tarea, control) !== OCULTO, [permiso]);
  const puedeUsar = useCallback((tarea, control) => permiso(tarea, control) === HABILITADO, [permiso]);

  const pantalla = useCallback(
    (tarea) => {
      const valor = permiso(tarea, CONTROL_PANTALLA);
      return { permiso: valor, visible: valor !== OCULTO, soloLectura: valor === DESHABILITADO };
    },
    [permiso],
  );

  const accion = useCallback(
    (tarea, control, tareaDestino) => {
      const valor = permiso(tarea, control);
      const destino = tareaDestino ? permiso(tareaDestino, CONTROL_PANTALLA) : HABILITADO;
      const destinoVisible = destino !== OCULTO;
      return {
        permiso: valor,
        visible: valor !== OCULTO && destinoVisible,
        habilitado: valor === HABILITADO && destinoVisible,
      };
    },
    [permiso],
  );

  return useMemo(
    () => ({
      estado,
      cargando: estado === ESTADO_PERMISOS.CARGANDO,
      perfilId: consulta.data?.perfilid ?? null,
      perfil: consulta.data?.perfil ?? "",
      permiso,
      puedeVer,
      puedeUsar,
      pantalla,
      accion,
      recargar: recargarPermisos,
    }),
    [estado, consulta.data, permiso, puedeVer, puedeUsar, pantalla, accion],
  );
};

export const useMenuAdmin = () => {
  const permisos = usePermisos();
  const { puedeUsar, puedeVer, estado } = permisos;
  const conApiSeguridad = estado === ESTADO_PERMISOS.ACTIVO;

  const itemVisible = useCallback(
    (clave) => {
      const item = MENU_ADMIN[clave];
      if (!item) return false;
      if (item.requiereApiSeguridad && !conApiSeguridad) return false;
      if (item.grupo && !puedeUsar(item.grupo.tarea, item.grupo.control)) return false;
      if (!item.menus.some(({ tarea, control }) => puedeUsar(tarea, control))) return false;
      const pantallas = item.pantallas ?? pantallasDeRuta(item.path) ?? [];
      return !pantallas.length || pantallas.some(({ tarea, control }) => puedeVer(tarea, control));
    },
    [puedeUsar, puedeVer, conApiSeguridad],
  );

  const rutaVisible = useCallback(
    (pathname) => {
      const ruta = rutaAdmin(pathname);
      if (!ruta) return true;
      if (ruta.requiereApiSeguridad && !conApiSeguridad) return false;
      return ruta.pantallas.some(({ tarea, control }) => puedeVer(tarea, control));
    },
    [puedeVer, conApiSeguridad],
  );

  const primeraRutaVisible = useMemo(
    () => ORDEN_MENU_ADMIN.find((clave) => itemVisible(clave)),
    [itemVisible],
  );

  return useMemo(
    () => ({
      ...permisos,
      itemVisible,
      rutaVisible,
      primeraRutaVisible: primeraRutaVisible ? MENU_ADMIN[primeraRutaVisible].path : null,
    }),
    [permisos, itemVisible, rutaVisible, primeraRutaVisible],
  );
};

export const usePermiso = (tarea, control) => usePermisos().permiso(tarea, control);

export const usePerfilesSeguridad = ({ habilitado = true } = {}) =>
  useQuery({
    queryKey: CLAVE_PERFILES,
    queryFn: seguridadService.obtenerPerfiles,
    enabled: habilitado,
    staleTime: 5 * 60 * 1000,
  });

export const usePermisosPerfil = (perfilId) =>
  useQuery({
    queryKey: [...CLAVE_PERMISOS_PERFIL, perfilId],
    queryFn: () => seguridadService.obtenerPermisosPerfil(perfilId),
    enabled: perfilId !== null && perfilId !== undefined && perfilId !== "",
  });

export const useGuardarPermisosPerfil = () => {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ perfilId, cambios }) => seguridadService.guardarPermisosPerfil(perfilId, cambios),
    onSuccess: (data, { perfilId }) => {
      cliente.setQueryData([...CLAVE_PERMISOS_PERFIL, perfilId], data);
      recargarPermisos();
    },
  });
};

export const useActualizarCatalogoPermisos = () => {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: seguridadService.actualizarCatalogo,
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: CLAVE_PERMISOS_PERFIL });
      recargarPermisos();
    },
  });
};

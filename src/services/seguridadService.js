import api from "../api/axios";
import { seguridadAdapter } from "../adapters/seguridadAdapter";
import { opcionesJsonConFallbackLatin1 } from "../utils/decodificarJson";

export const seguridadService = {
  obtenerPermisos: async () =>
    (await api.get("api/seguridad/permisos", { noRetry: true, silencioso: true })).data,

  obtenerPerfiles: async () =>
    (await api.get("api/seguridad/perfiles", opcionesJsonConFallbackLatin1)).data,

  obtenerPermisosPerfil: async (perfilId) =>
    (await api.get(`api/seguridad/perfiles/${perfilId}/permisos`)).data,

  guardarPermisosPerfil: async (perfilId, cambios) =>
    (
      await api.put(
        `api/seguridad/perfiles/${perfilId}/permisos`,
        seguridadAdapter.adaptarCambiosPermisos(cambios),
      )
    ).data,

  actualizarCatalogo: async (catalogo) =>
    (await api.post("api/seguridad/catalogo", seguridadAdapter.adaptarCatalogo(catalogo))).data,
};

export default seguridadService;

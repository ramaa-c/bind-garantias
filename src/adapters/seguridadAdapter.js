import { normalizarClaves } from "../utils/normalizarClaves";

export const seguridadAdapter = {
  adaptarCambiosPermisos: (cambios = []) => ({
    permisos: cambios.map((cambio) => {
      const c = normalizarClaves(cambio);
      return { tarea: c.tarea, control: c.control, permiso: c.permiso };
    }),
  }),

  adaptarCatalogo: (catalogo) => ({
    tareas: (normalizarClaves(catalogo).tareas || []).map((item) => {
      const t = normalizarClaves(item);
      return {
        tarea: t.tarea,
        descripcion: t.descripcion,
        controles: (t.controles || []).map((control) => {
          const c = normalizarClaves(control);
          return { control: c.control, detalle: c.detalle };
        }),
      };
    }),
  }),
};

export default seguridadAdapter;

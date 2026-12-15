import catalogo from "./catalogoPermisos.json";

export const HABILITADO = "Habilitado";
export const DESHABILITADO = "Deshabilitado";
export const OCULTO = "Oculto";

export const VALORES_PERMISO = [HABILITADO, DESHABILITADO, OCULTO];

export const CONTROL_PANTALLA = "_Pantalla";
export const CONTROL_MENU = "_Menu";

export const CLAVE_PERMISOS = ["seguridad", "permisos"];

export const catalogoPermisos = catalogo;

export const TAREAS = Object.freeze(
  Object.fromEntries(catalogo.tareas.map(({ tarea }) => [tarea.replace(/^WEB_/, ""), tarea])),
);

const controlesPorTarea = new Map(
  catalogo.tareas.map(({ tarea, controles }) => [
    tarea.toLowerCase(),
    new Set(controles.map(({ control }) => control.toLowerCase())),
  ]),
);

export const existeEnCatalogo = (tarea, control) =>
  !!tarea && !!control && !!controlesPorTarea.get(tarea.toLowerCase())?.has(control.toLowerCase());

export const normalizarPermiso = (valor) => {
  const texto = String(valor ?? "").trim().toLowerCase();
  return VALORES_PERMISO.find((permiso) => permiso.toLowerCase() === texto) ?? OCULTO;
};

export const leerPermiso = (permisos, tarea, control) => {
  if (!permisos || !tarea || !control) return OCULTO;
  return normalizarPermiso(permisos[tarea.toLowerCase()]?.[control.toLowerCase()]);
};

export const TEXTO_SIN_PERMISO = "Tu perfil no tiene habilitada esta acción";

export const MENSAJE_SIN_PERMISO_API = "No tiene permiso para realizar esta operacion";

const sinTildes = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

export const esRechazoPorPermiso = (error) => {
  if (error?.response?.status !== 403) return false;
  const cuerpo = error.response.data;
  const mensaje = typeof cuerpo === "string" ? cuerpo : cuerpo?.message;
  return sinTildes(mensaje).startsWith(sinTildes(MENSAJE_SIN_PERMISO_API));
};

const pantalla = (tarea) => ({ tarea, control: CONTROL_PANTALLA });

export const PANTALLAS_POR_RUTA = [
  { ruta: /^\/admin\/?$/, pantallas: [pantalla(TAREAS.MisPendientes)] },
  { ruta: /^\/admin\/empresas\/?$/, pantallas: [pantalla(TAREAS.Empresas)] },
  { ruta: /^\/admin\/empresas\/[^/]+\/?$/, pantallas: [pantalla(TAREAS.EmpresaDetalle)] },
  { ruta: /^\/admin\/usuarios\/?$/, pantallas: [pantalla(TAREAS.Usuarios)] },
  { ruta: /^\/admin\/terminos\/?$/, pantallas: [pantalla(TAREAS.Terminos)] },
  { ruta: /^\/admin\/cadenas-valor\/?$/, pantallas: [pantalla(TAREAS.CadenasValor)] },
  { ruta: /^\/admin\/cadenas-cda\/?$/, pantallas: [pantalla(TAREAS.CdasPorCadena)] },
  { ruta: /^\/admin\/cdas\/?$/, pantallas: [pantalla(TAREAS.CdasGlobales)] },
  { ruta: /^\/admin\/cdas\/[^/]+\/?$/, pantallas: [pantalla(TAREAS.CdaForm)] },
  { ruta: /^\/admin\/lineas-productos\/?$/, pantallas: [pantalla(TAREAS.LineasProducto)] },
  { ruta: /^\/admin\/lineas-cadenas\/?$/, pantallas: [pantalla(TAREAS.LineasCadena)] },
  { ruta: /^\/admin\/modo-offline\/?$/, pantallas: [pantalla(TAREAS.ModoOffline)] },
  {
    ruta: /^\/admin\/relaciones-documentos\/?$/,
    pantallas: [pantalla(TAREAS.RelacionesTerceros), pantalla(TAREAS.TiposDocumento)],
  },
  { ruta: /^\/admin\/variables-parametrizacion\/?$/, pantallas: [pantalla(TAREAS.VariablesParametrizables)] },
  { ruta: /^\/admin\/seguridad\/?$/, pantallas: [pantalla(TAREAS.SeguridadWeb)], requiereApiSeguridad: true },
];

export const rutaAdmin = (pathname) => PANTALLAS_POR_RUTA.find(({ ruta }) => ruta.test(pathname)) ?? null;

export const pantallasDeRuta = (pathname) => rutaAdmin(pathname)?.pantallas ?? null;

const menu = (tarea, control = CONTROL_MENU) => ({ tarea, control });

export const MENU_ADMIN = {
  misPendientes: { path: "/admin", menus: [menu(TAREAS.TabMisPendientes)] },
  empresas: { path: "/admin/empresas", menus: [menu(TAREAS.TabEmpresas)] },
  cadenasValor: {
    path: "/admin/cadenas-valor",
    grupo: menu(TAREAS.TabCadenasValor),
    menus: [menu(TAREAS.TabCadenasValor, "CadenasValor")],
  },
  lineas: {
    path: "/admin/lineas-cadenas",
    grupo: menu(TAREAS.TabCadenasValor),
    menus: [menu(TAREAS.TabCadenasValor, "Lineas")],
  },
  productosLineas: {
    path: "/admin/lineas-productos",
    grupo: menu(TAREAS.TabCadenasValor),
    menus: [menu(TAREAS.TabCadenasValor, "ProductosLineas")],
  },
  cdasGlobales: {
    path: "/admin/cdas",
    grupo: menu(TAREAS.TabCDAs),
    menus: [menu(TAREAS.TabCDAs, "CDAsGlobales")],
  },
  cdasPorCadena: {
    path: "/admin/cadenas-cda",
    grupo: menu(TAREAS.TabCDAs),
    menus: [menu(TAREAS.TabCDAs, "CDAsPorCadena")],
  },
  usuarios: {
    path: "/admin/usuarios",
    grupo: menu(TAREAS.TabConfiguracion),
    menus: [menu(TAREAS.TabConfiguracion, "Usuarios")],
  },
  relacionesDocumentos: {
    path: "/admin/relaciones-documentos",
    grupo: menu(TAREAS.TabConfiguracion),
    menus: [
      menu(TAREAS.TabConfiguracion, "RelacionesTerceros"),
      menu(TAREAS.TabConfiguracion, "TiposDocumento"),
    ],
  },
  variablesParametrizables: {
    path: "/admin/variables-parametrizacion",
    grupo: menu(TAREAS.TabConfiguracion),
    menus: [menu(TAREAS.TabConfiguracion, "VariablesParametrizables")],
  },
  modoOffline: {
    path: "/admin/modo-offline",
    grupo: menu(TAREAS.TabConfiguracion),
    menus: [menu(TAREAS.TabConfiguracion, "ModoOffline")],
  },
  terminos: {
    path: "/admin/terminos",
    grupo: menu(TAREAS.TabConfiguracion),
    menus: [menu(TAREAS.TabConfiguracion, "TerminosCondiciones")],
  },
  seguridad: {
    path: "/admin/seguridad",
    requiereApiSeguridad: true,
    grupo: menu(TAREAS.TabConfiguracion),
    menus: [menu(TAREAS.TabConfiguracion, "SeguridadWeb")],
  },
  miCuenta: {
    grupo: menu(TAREAS.TabCuenta),
    menus: [menu(TAREAS.TabCuenta, "MiCuenta")],
    pantallas: [pantalla(TAREAS.MiCuenta)],
  },
};

export const ORDEN_MENU_ADMIN = [
  "misPendientes",
  "empresas",
  "cadenasValor",
  "lineas",
  "productosLineas",
  "cdasGlobales",
  "cdasPorCadena",
  "usuarios",
  "relacionesDocumentos",
  "variablesParametrizables",
  "modoOffline",
  "terminos",
  "seguridad",
];

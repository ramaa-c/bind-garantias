import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { FiAlertTriangle, FiKey, FiRefreshCw, FiSave, FiSearch } from "react-icons/fi";
import {
  Acordeon,
  Aviso,
  Badge,
  Button,
  CampoBusqueda,
  ConfirmacionModal,
  EstadoVacio,
  FiltroDesplegable,
  Pestanas,
  SelectSimple,
  Skeleton,
  Tarjeta,
} from "../../../components/ui";
import { ConPermiso } from "../../../components/guards/ConPermiso/ConPermiso";
import {
  useActualizarCatalogoPermisos,
  useGuardarPermisosPerfil,
  usePerfilesSeguridad,
  usePermisos,
  usePermisosPerfil,
} from "../../../hooks/useSeguridad";
import {
  CONTROL_MENU,
  CONTROL_PANTALLA,
  DESHABILITADO,
  HABILITADO,
  OCULTO,
  TAREAS,
  VALORES_PERMISO,
  catalogoPermisos,
  normalizarPermiso,
} from "../../../seguridad/permisos";
import { mensajeDeApi } from "../../../utils/mensajesError";
import l from "../../../components/features/admin/ListadoAdmin/ListadoAdmin.module.css";
import styles from "./PermisosPerfil.module.css";

const SIN_APLICAR = "";

const OPCIONES_APLICAR = [
  { value: SIN_APLICAR, label: "Elegir" },
  ...VALORES_PERMISO.map((valor) => ({ value: valor, label: valor })),
];

const claveCambio = (tarea, control) => `${tarea}|${control}`;

const sinTildes = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const nombreTarea = (descripcion, tarea) =>
  String(descripcion || tarea || "").replace(/^Web\s*-\s*/i, "");

const comoLista = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const TONO_PERMISO = {
  [HABILITADO]: "exito",
  [DESHABILITADO]: "advertencia",
  [OCULTO]: "neutro",
};

const PLURAL_PERMISO = {
  [HABILITADO]: ["habilitado", "habilitados"],
  [DESHABILITADO]: ["deshabilitado", "deshabilitados"],
  [OCULTO]: ["oculto", "ocultos"],
};

const resumenPermisos = (controles, valorDe) => {
  const conteo = new Map(VALORES_PERMISO.map((valor) => [valor, 0]));
  controles.forEach(({ control }) => {
    const valor = valorDe(control);
    conteo.set(valor, (conteo.get(valor) ?? 0) + 1);
  });
  return VALORES_PERMISO.filter((valor) => conteo.get(valor) > 0)
    .map((valor) => {
      const cantidad = conteo.get(valor);
      return `${cantidad} ${PLURAL_PERMISO[valor][cantidad === 1 ? 0 : 1]}`;
    })
    .join(" · ");
};

const avisoJerarquia = (controles, valorDe) => {
  const pantalla = controles.find((c) => c.control === CONTROL_PANTALLA);
  const menu = controles.find((c) => c.control === CONTROL_MENU);
  const raiz = pantalla || menu;
  if (!raiz || controles.length < 2) return null;
  const valor = valorDe(raiz.control);
  if (valor === OCULTO) {
    return pantalla
      ? "La pantalla está oculta para este perfil: el resto de sus controles no tiene efecto."
      : "El menú está oculto para este perfil: sus submenús no tienen efecto.";
  }
  if (valor === DESHABILITADO && pantalla) {
    return "La pantalla queda en solo lectura: ningún control de esta lista puede quedar habilitado.";
  }
  return null;
};

export default function PermisosPerfil() {
  const { pantalla, perfilId: perfilPropioId, puedeUsar } = usePermisos();
  const { soloLectura } = pantalla(TAREAS.SeguridadWeb);
  const puedeGuardar = !soloLectura && puedeUsar(TAREAS.SeguridadWeb, "btnGuardarPermisos");

  const [perfilId, setPerfilId] = useState("");
  const [perfilPendiente, setPerfilPendiente] = useState(null);
  const [cambios, setCambios] = useState(() => new Map());
  const [busqueda, setBusqueda] = useState("");
  const [abiertas, setAbiertas] = useState(() => new Set());
  const [confirmarGuardado, setConfirmarGuardado] = useState(false);

  const { data: perfilesData, isPending: cargandoPerfiles } = usePerfilesSeguridad();
  const { data: permisosPerfil, isFetching: cargandoPermisos, isError, refetch } =
    usePermisosPerfil(perfilId);
  const { mutate: guardar, isPending: guardando } = useGuardarPermisosPerfil();
  const { mutate: actualizarCatalogo, isPending: actualizandoCatalogo } = useActualizarCatalogoPermisos();

  const opcionesPerfil = useMemo(
    () =>
      comoLista(perfilesData).map((p) => ({
        value: String(p.perfilid),
        label: p.descripcion || `Perfil ${p.perfilid}`,
      })),
    [perfilesData],
  );

  const tareas = useMemo(
    () =>
      comoLista(permisosPerfil?.tareas).map((t) => ({
        tarea: t.tarea,
        descripcion: nombreTarea(t.descripcion, t.tarea),
        controles: comoLista(t.controles).map((c) => ({
          control: c.control,
          detalle: c.detalle || c.control,
          permiso: normalizarPermiso(c.permiso),
        })),
      })),
    [permisosPerfil],
  );

  const totalControles = tareas.reduce((total, t) => total + t.controles.length, 0);

  const texto = sinTildes(busqueda.trim());
  const tareasVisibles = useMemo(() => {
    if (!texto) return tareas;
    return tareas
      .map((t) => {
        const coincideTarea = sinTildes(`${t.descripcion} ${t.tarea}`).includes(texto);
        const controles = coincideTarea
          ? t.controles
          : t.controles.filter((c) => sinTildes(`${c.detalle} ${c.control}`).includes(texto));
        return { ...t, controles };
      })
      .filter((t) => t.controles.length > 0);
  }, [tareas, texto]);

  const valorEfectivo = (tarea, control, original) => cambios.get(claveCambio(tarea, control)) ?? original;

  const cambiarPermiso = (tarea, control, original, valor) => {
    setCambios((previos) => {
      const siguientes = new Map(previos);
      const clave = claveCambio(tarea, control);
      if (valor === original) siguientes.delete(clave);
      else siguientes.set(clave, valor);
      return siguientes;
    });
  };

  const aplicarATarea = (tarea, valor) => {
    if (!valor) return;
    setCambios((previos) => {
      const siguientes = new Map(previos);
      tarea.controles.forEach(({ control, permiso }) => {
        const clave = claveCambio(tarea.tarea, control);
        if (valor === permiso) siguientes.delete(clave);
        else siguientes.set(clave, valor);
      });
      return siguientes;
    });
  };

  const elegirPerfil = (valor) => {
    if (valor === perfilId) return;
    if (cambios.size > 0) {
      setPerfilPendiente(valor);
      return;
    }
    setPerfilId(valor);
    setAbiertas(new Set());
  };

  const confirmarCambioDePerfil = () => {
    setCambios(new Map());
    setPerfilId(perfilPendiente);
    setAbiertas(new Set());
    setPerfilPendiente(null);
  };

  const alternarTarea = (tarea, abierta) => {
    setAbiertas((previas) => {
      const siguientes = new Set(previas);
      if (abierta) siguientes.add(tarea);
      else siguientes.delete(tarea);
      return siguientes;
    });
  };

  const esPerfilPropio = perfilPropioId !== null && String(perfilPropioId) === String(perfilId);

  const ejecutarGuardado = () => {
    const lista = [...cambios.entries()].map(([clave, permiso]) => {
      const [tarea, control] = clave.split("|");
      return { tarea, control, permiso };
    });
    guardar(
      { perfilId, cambios: lista },
      {
        onSuccess: () => {
          setConfirmarGuardado(false);
          setCambios(new Map());
          toast.success("Permisos guardados", {
            description: `Se actualizaron ${lista.length} control${lista.length === 1 ? "" : "es"} del perfil.`,
          });
        },
        onError: (error) => {
          setConfirmarGuardado(false);
          if (error?.esSinPermiso) return;
          toast.error("No se guardaron los permisos", {
            description: mensajeDeApi(error, "Ocurrió un error al guardar. No se grabó ningún cambio."),
          });
        },
      },
    );
  };

  const solicitarGuardado = () => {
    if (!cambios.size || guardando) return;
    if (esPerfilPropio) {
      setConfirmarGuardado(true);
      return;
    }
    ejecutarGuardado();
  };

  const ejecutarActualizacionCatalogo = () => {
    actualizarCatalogo(catalogoPermisos, {
      onSuccess: (data) => {
        toast.success("Catálogo actualizado", {
          description: `${data?.tareasnuevas ?? 0} tareas nuevas, ${data?.tareasactualizadas ?? 0} actualizadas y ${
            data?.controles ?? 0
          } controles en total.`,
        });
      },
      onError: (error) => {
        if (error?.esSinPermiso) return;
        toast.error("No se pudo actualizar el catálogo", {
          description: mensajeDeApi(error, "Ocurrió un error al enviar el catálogo."),
        });
      },
    });
  };

  const cambiaSeguridadWeb = [...cambios.keys()].some((clave) => clave.startsWith(`${TAREAS.SeguridadWeb}|`));

  const renderContenido = () => {
    if (!perfilId) {
      return (
        <EstadoVacio
          icon={<FiKey />}
          title="Elegí un perfil de SGR+"
          message="Vas a ver qué puede hacer ese perfil en cada pantalla del panel y vas a poder cambiarlo."
        />
      );
    }

    if (cargandoPermisos && !tareas.length) {
      return (
        <div className={styles.cargando}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height="3rem" />
          ))}
        </div>
      );
    }

    if (isError) {
      return (
        <EstadoVacio
          icon={<FiAlertTriangle />}
          tono="error"
          title="No pudimos cargar los permisos del perfil"
          message="Probá de nuevo en unos segundos."
          actionLabel="Reintentar"
          onAction={refetch}
        />
      );
    }

    if (!tareasVisibles.length) {
      return (
        <EstadoVacio
          icon={<FiSearch />}
          title="Sin resultados"
          message="Ningún control coincide con la búsqueda."
        />
      );
    }

    return (
      <div className={styles.lista}>
        {tareasVisibles.map((t) => {
          const valorDe = (control) =>
            valorEfectivo(t.tarea, control, t.controles.find((c) => c.control === control)?.permiso);
          const aviso = avisoJerarquia(t.controles, valorDe);
          const modificados = t.controles.filter((c) => cambios.has(claveCambio(t.tarea, c.control))).length;
          const tareaCompleta = tareas.find((x) => x.tarea === t.tarea) || t;
          const raiz =
            tareaCompleta.controles.find((c) => c.control === CONTROL_PANTALLA) ||
            tareaCompleta.controles.find((c) => c.control === CONTROL_MENU);
          const valorDeCompleta = (control) =>
            valorEfectivo(
              t.tarea,
              control,
              tareaCompleta.controles.find((c) => c.control === control)?.permiso,
            );
          const estadoRaiz = raiz ? valorDeCompleta(raiz.control) : null;
          const parcial =
            estadoRaiz === HABILITADO &&
            tareaCompleta.controles.some((c) => valorDeCompleta(c.control) !== HABILITADO);
          const resumen = resumenPermisos(tareaCompleta.controles, valorDeCompleta);

          return (
            <Acordeon
              key={t.tarea}
              title={t.descripcion}
              subtitle={`${t.tarea} · ${resumen}${modificados ? ` · ${modificados} sin guardar` : ""}`}
              status={modificados ? "warn" : "default"}
              isOpen={!!texto || abiertas.has(t.tarea)}
              onToggle={(abierta) => alternarTarea(t.tarea, abierta)}
              headerAction={
                <div className={styles.accionesTarea}>
                  {estadoRaiz && (
                    <Badge
                      tono={parcial ? "info" : TONO_PERMISO[estadoRaiz]}
                      punto
                      title={
                        parcial
                          ? raiz.control === CONTROL_PANTALLA
                            ? "La pantalla está habilitada, pero no todos sus controles"
                            : "El menú está habilitado, pero no todos sus submenús"
                          : raiz.control === CONTROL_PANTALLA
                            ? "Estado de la pantalla"
                            : "Estado del menú"
                      }
                    >
                      {parcial ? "Parcial" : estadoRaiz}
                    </Badge>
                  )}
                  {puedeGuardar && (
                    <FiltroDesplegable
                      etiqueta="Aplicar a todo"
                      valor={SIN_APLICAR}
                      opciones={OPCIONES_APLICAR}
                      onChange={(valor) => aplicarATarea(tareaCompleta, valor)}
                    />
                  )}
                </div>
              }
            >
              {aviso && (
                <Aviso tono="advertencia" className={styles.aviso}>
                  {aviso}
                </Aviso>
              )}
              <ul className={styles.controles}>
                {t.controles.map((c) => {
                  const valor = valorEfectivo(t.tarea, c.control, c.permiso);
                  const modificado = cambios.has(claveCambio(t.tarea, c.control));
                  return (
                    <li key={c.control} className={styles.control} data-modificado={modificado || undefined}>
                      <div className={styles.controlTexto}>
                        <span className={styles.controlDetalle}>{c.detalle}</span>
                        <code className={styles.controlNombre}>{c.control}</code>
                      </div>
                      {modificado && (
                        <Badge tono="advertencia" title={`Antes: ${c.permiso}`}>
                          Sin guardar
                        </Badge>
                      )}
                      <Pestanas
                        modo="filtro"
                        etiqueta={`Permiso de ${c.detalle}`}
                        valor={valor}
                        onChange={(nuevo) => cambiarPermiso(t.tarea, c.control, c.permiso, nuevo)}
                        opciones={VALORES_PERMISO.map((opcion) => ({
                          valor: opcion,
                          etiqueta: opcion,
                          deshabilitada: !puedeGuardar && opcion !== valor,
                        }))}
                        className={styles.selector}
                      />
                    </li>
                  );
                })}
              </ul>
            </Acordeon>
          );
        })}
      </div>
    );
  };

  return (
    <div className={styles.pagina}>
      <div className={l.encabezado}>
        <h1>Permisos por perfil</h1>
        {perfilId && totalControles > 0 && (
          <span className={l.resumen}>
            {tareas.length} pantallas y menús · {totalControles} controles
          </span>
        )}
        <div className={l.accionPrincipal}>
          <ConPermiso tarea={TAREAS.SeguridadWeb} control="btnActualizarCatalogo">
            <Button
              variant="secundario"
              tamano="sm"
              icono={<FiRefreshCw />}
              isLoading={actualizandoCatalogo}
              onClick={ejecutarActualizacionCatalogo}
              title="Envía a la API los controles que tiene esta versión del panel"
            >
              Actualizar catálogo
            </Button>
          </ConPermiso>
        </div>
      </div>

      <div className={l.filtros}>
        <SelectSimple
          className={styles.selectorPerfil}
          label="Perfil"
          placeholder={cargandoPerfiles ? "Cargando perfiles..." : "Elegí un perfil"}
          options={opcionesPerfil}
          value={perfilId}
          onChange={elegirPerfil}
          isSearchable
          isLoading={cargandoPerfiles}
          compact
          hideErrorSpace
        />
        <CampoBusqueda
          className={l.buscador}
          placeholder="Buscar pantalla o control"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onLimpiar={() => setBusqueda("")}
          disabled={!perfilId}
        />
      </div>

      {soloLectura && (
        <Aviso tono="info" layout="pill">
          Tu perfil tiene esta pantalla en solo lectura: podés consultar los permisos pero no cambiarlos.
        </Aviso>
      )}

      <div className={styles.contenido}>{renderContenido()}</div>

      {cambios.size > 0 && (
        <Tarjeta padding="sm" className={styles.barraCambios}>
          <span className={styles.resumenCambios}>
            {cambios.size} cambio{cambios.size === 1 ? "" : "s"} sin guardar
          </span>
          <Button variant="neutro" tamano="sm" onClick={() => setCambios(new Map())} disabled={guardando}>
            Descartar
          </Button>
          <ConPermiso tarea={TAREAS.SeguridadWeb} control="btnGuardarPermisos">
            <Button tamano="sm" icono={<FiSave />} isLoading={guardando} onClick={solicitarGuardado}>
              Guardar
            </Button>
          </ConPermiso>
        </Tarjeta>
      )}

      <ConfirmacionModal
        isOpen={perfilPendiente !== null}
        onClose={() => setPerfilPendiente(null)}
        onConfirm={confirmarCambioDePerfil}
        tono="advertencia"
        titulo="Hay cambios sin guardar"
        mensaje="Si cambiás de perfil, se descartan los cambios que todavía no guardaste."
        confirmText="Descartar y cambiar"
        cancelText="Seguir editando"
      />

      <ConfirmacionModal
        isOpen={confirmarGuardado}
        onClose={() => setConfirmarGuardado(false)}
        onConfirm={ejecutarGuardado}
        isLoading={guardando}
        tono="advertencia"
        titulo="Estás cambiando tu propio perfil"
        mensaje="Los cambios se aplican a tu sesión apenas los guardes."
        detalle={
          cambiaSeguridadWeb
            ? "Incluyen permisos de esta pantalla: si te los quitás, vas a dejar de verla. Se pueden recuperar desde SGR+."
            : undefined
        }
        confirmText="Guardar igual"
      />
    </div>
  );
}

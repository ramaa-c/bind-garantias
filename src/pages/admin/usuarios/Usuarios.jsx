import React, { useMemo, useRef, useState } from "react";
import { useDebounce } from "use-debounce";
import { toast } from "sonner";
import { FiInbox, FiLock, FiUnlock } from "react-icons/fi";
import { Paginacion } from "../../../components/ui/Paginacion/Paginacion";
import { Skeleton } from "../../../components/ui/Skeleton/Skeleton";
import { FiltroDesplegable } from "../../../components/ui";
import { ConfirmacionModal } from "../../../components/ui/ConfirmacionModal/ConfirmacionModal";
import {
  useListarUsuarios,
  useBloquearUsuario,
  useDesbloquearUsuario,
} from "../../../hooks/useUsuario";
import { useAuthStore } from "../../../store/useAuthStore";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { useFilasPorPagina } from "../../../hooks/useFilasPorPagina";
import {
  ESTADO_USUARIO,
  esAdministradorActivo,
  esUsuarioBloqueadoPorAdmin,
} from "../../../utils/usuarioUtils";
import styles from "./Usuarios.module.css";
import l from "../../../components/features/admin/ListadoAdmin/ListadoAdmin.module.css";
import { Badge } from "../../../components/ui/Badge/Badge";
import { CampoBusqueda } from "../../../components/ui/CampoBusqueda/CampoBusqueda";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { Tabla, AccionFila } from "../../../components/ui/Tabla/Tabla";
import { usePermisos } from "../../../hooks/useSeguridad";
import { TAREAS, OCULTO, HABILITADO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";

const ELEMENTOS_POR_PAGINA = 8;

const ESTADOS = {
  [ESTADO_USUARIO.ACTIVO]: { label: "Activo", tono: "exito" },
  [ESTADO_USUARIO.PENDIENTE_ACTIVACION]: { label: "Pendiente de activación", tono: "advertencia" },
  [ESTADO_USUARIO.BLOQUEADO]: { label: "Bloqueado por intentos", tono: "error" },
  [ESTADO_USUARIO.BLOQUEADO_ADMIN]: { label: "Bloqueado por admin", tono: "error" },
};

const ESTADO_DESCONOCIDO = { label: "Sin definir", tono: "neutro" };

const FILTROS_POR_DEFECTO = {
  tipo: "todos",
  estado: "todos",
  orden: "recientes",
};

const OPCIONES_TIPO = [
  { value: "todos", label: "Todos" },
  { value: "admin", label: "Administrador" },
  { value: "usuario", label: "Usuario" },
];

const OPCIONES_ESTADO = [
  { value: "todos", label: "Todos" },
  ...Object.entries(ESTADOS).map(([value, { label }]) => ({ value, label })),
];

const OPCIONES_ORDEN = [
  { value: "recientes", label: "Más recientes" },
  { value: "antiguos", label: "Más antiguos" },
  { value: "az", label: "Email A-Z" },
  { value: "za", label: "Email Z-A" },
];

const normalizarLista = (data) => {
  const lista = Array.isArray(data)
    ? data
    : data?.items || data?.data || data?.resultados || data?.list || [];
  return lista.filter((u) => u && typeof u === "object");
};

const leerId = (u) => u?.usuariowebid ?? u?.id ?? null;

const leerEstado = (u) => String(u?.estado ?? "");

const getEstado = (u) => ESTADOS[leerEstado(u)] || ESTADO_DESCONOCIDO;

const formatearFecha = (valor) => {
  if (!valor) return "-";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "-";
  return fecha.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

const getIniciales = (email) => (email ? String(email).slice(0, 2).toUpperCase() : "?");

const mensajeErrorAccion = (error, accion) => {
  const status = error?.response?.status;
  if (!error?.response || status >= 500) return "Ocurrió un error en el servidor. Intentá más tarde.";
  if (status === 403) return "No tenés permisos para realizar esta acción.";
  if (status === 404) return "No se encontró el usuario.";
  if (status === 409 && accion === "desbloquear") {
    return "El usuario no estaba bloqueado por un administrador.";
  }
  return `No se pudo ${accion} al usuario.`;
};

const UsuarioRowSkeleton = () => (
  <tr>
    <td>
      <div className={styles.usuarioCell}>
        <Skeleton width="2.35rem" height="2.35rem" radius="50%" />
        <div className={styles.usuarioInfo}>
          <Skeleton height="0.9rem" width="70%" />
          <Skeleton height="0.7rem" width="30%" style={{ marginTop: "0.4rem" }} />
        </div>
      </div>
    </td>
    <td><Skeleton width="5.5rem" height="1.4rem" radius="pill" /></td>
    <td><Skeleton width="7rem" height="1.4rem" radius="pill" /></td>
    <td><Skeleton width="4.5rem" height="0.8rem" /></td>
    <td><Skeleton width="6.5rem" height="1.9rem" radius="0.5rem" /></td>
  </tr>
);

export default function Usuarios() {
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const emailActual = useAuthStore((state) => state.user?.email || "");
  const [busqueda, setBusqueda] = useState("");
  const [debouncedBusqueda] = useDebounce(busqueda, 300);
  const [tipo, setTipo] = useState(FILTROS_POR_DEFECTO.tipo);
  const [estado, setEstado] = useState(FILTROS_POR_DEFECTO.estado);
  const [orden, setOrden] = useState(FILTROS_POR_DEFECTO.orden);
  const [pagina, setPagina] = useState(1);
  const [accionPendiente, setAccionPendiente] = useState(null);
  const contenedorRef = useRef(null);
  const listaRef = useRef(null);
  const filasPorPagina = useFilasPorPagina(contenedorRef, listaRef, {
    porDefecto: ELEMENTOS_POR_PAGINA,
  });

  const { data: usuariosConsultados, isLoading: cargandoUsuarios, isFetching, isError } = useListarUsuarios();
  const data = verificando ? undefined : usuariosConsultados;
  const isLoading = cargandoUsuarios || verificando;
  const bloquearMutation = useBloquearUsuario();
  const desbloquearMutation = useDesbloquearUsuario();
  const { permiso } = usePermisos();
  const grillaVisible = permiso(TAREAS.Usuarios, "grdUsuarios") !== OCULTO;
  const permisoBloquear = permiso(TAREAS.Usuarios, "grdUsuarios.Bloquear");
  const permisoDesbloquear = permiso(TAREAS.Usuarios, "grdUsuarios.Desbloquear");

  const usuarios = useMemo(() => {
    const termino = debouncedBusqueda.trim().toLowerCase();
    let lista = normalizarLista(data);

    if (termino) {
      lista = lista.filter((u) => String(u.email || "").toLowerCase().includes(termino));
    }

    if (tipo !== FILTROS_POR_DEFECTO.tipo) {
      lista = lista.filter((u) => esAdministradorActivo(u) === (tipo === "admin"));
    }

    if (estado !== FILTROS_POR_DEFECTO.estado) {
      lista = lista.filter((u) => leerEstado(u) === estado);
    }

    return [...lista].sort((a, b) => {
      if (orden === "az") return String(a.email || "").localeCompare(String(b.email || ""));
      if (orden === "za") return String(b.email || "").localeCompare(String(a.email || ""));
      if (orden === "antiguos") return Number(leerId(a)) - Number(leerId(b));
      return Number(leerId(b)) - Number(leerId(a));
    });
  }, [data, debouncedBusqueda, tipo, estado, orden]);

  const totalPaginas = Math.max(1, Math.ceil(usuarios.length / filasPorPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const usuariosPagina = usuarios.slice(
    (paginaActual - 1) * filasPorPagina,
    paginaActual * filasPorPagina,
  );

  const conReinicioDePagina = (setter) => (valor) => {
    setter(valor);
    setPagina(1);
  };

  const hayFiltrosActivos =
    !!busqueda ||
    tipo !== FILTROS_POR_DEFECTO.tipo ||
    estado !== FILTROS_POR_DEFECTO.estado ||
    orden !== FILTROS_POR_DEFECTO.orden;

  const handleLimpiarFiltros = () => {
    setBusqueda("");
    setTipo(FILTROS_POR_DEFECTO.tipo);
    setEstado(FILTROS_POR_DEFECTO.estado);
    setOrden(FILTROS_POR_DEFECTO.orden);
    setPagina(1);
  };

  const handleConfirmarAccion = async () => {
    if (!accionPendiente) return;
    const { usuario, accion } = accionPendiente;
    const mutation = accion === "bloquear" ? bloquearMutation : desbloquearMutation;
    try {
      await mutation.mutateAsync(leerId(usuario));
      toast.success(
        accion === "bloquear" ? "Usuario bloqueado" : "Usuario desbloqueado",
        { description: usuario.email },
      );
      setAccionPendiente(null);
    } catch (error) {
      toast.error(
        accion === "bloquear" ? "No se pudo bloquear" : "No se pudo desbloquear",
        { description: mensajeErrorAccion(error, accion) },
      );
    }
  };

  if (bloqueado) return null;

  const esBloqueo = accionPendiente?.accion === "bloquear";
  const emailPendiente = accionPendiente?.usuario?.email || "este usuario";

  return (
    <div className={styles.container} ref={contenedorRef}>
      <div className={l.encabezado}>
        <h1>Usuarios</h1>
        {!isLoading && (
          <span className={l.resumen}>
            {usuarios.length} usuario{usuarios.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      <div className={l.filtros}>
        <CampoBusqueda
          className={l.buscador}
          placeholder="Buscar por email"
          value={busqueda}
          onChange={(e) => conReinicioDePagina(setBusqueda)(e.target.value)}
          aria-label="Buscar por email"
          onLimpiar={() => conReinicioDePagina(setBusqueda)("")}
        />
        <FiltroDesplegable
          etiqueta="Tipo"
          valor={tipo}
          opciones={OPCIONES_TIPO}
          onChange={conReinicioDePagina(setTipo)}
          valorPorDefecto={FILTROS_POR_DEFECTO.tipo}
        />
        <FiltroDesplegable
          etiqueta="Estado"
          valor={estado}
          opciones={OPCIONES_ESTADO}
          onChange={conReinicioDePagina(setEstado)}
          valorPorDefecto={FILTROS_POR_DEFECTO.estado}
        />
        <FiltroDesplegable
          etiqueta="Orden"
          valor={orden}
          opciones={OPCIONES_ORDEN}
          onChange={conReinicioDePagina(setOrden)}
          valorPorDefecto={FILTROS_POR_DEFECTO.orden}
        />
        {hayFiltrosActivos && (
          <button type="button" className={l.limpiar} onClick={handleLimpiarFiltros}>
            Limpiar
          </button>
        )}
      </div>

      {!grillaVisible ? (
        <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada la grilla de usuarios." />
      ) : (
        <>
        <Tabla
          ref={listaRef}
          tablaClassName={styles.table}
          columnas={[
            { titulo: "Usuario", ancho: "40%" },
            { titulo: "Tipo", ancho: "15%" },
            { titulo: "Estado", ancho: "19%" },
            { titulo: "Alta", ancho: "11%" },
            { ancho: "15%" },
          ]}
          cargando={isLoading}
          filasCargando={6}
          renderCargando={(i) => <UsuarioRowSkeleton key={i} />}
          mostrarVacio={isError || usuariosPagina.length === 0}
          vacio={
            <EstadoVacio
              borde={false}
              icon={FiInbox}
              tono={isError ? "error" : undefined}
              message={
                isError
                  ? "No se pudo cargar el listado de usuarios. Intentá más tarde."
                  : "No se encontraron usuarios que coincidan con los criterios de búsqueda."
              }
            />
          }
        >
          {usuariosPagina.map((u, idx) => {
            const estadoUsuario = getEstado(u);
            const esAdmin = esAdministradorActivo(u);
            const bloqueadoPorAdmin = esUsuarioBloqueadoPorAdmin(u);
            const esUsuarioActual =
              !!emailActual &&
              String(u.email || "").toLowerCase() === emailActual.toLowerCase();
            return (
              <tr key={leerId(u) ?? `${u.email}-${idx}`} data-fila>
                <td>
                  <div className={styles.usuarioCell}>
                    <div className={styles.avatar}>{getIniciales(u.email)}</div>
                    <div className={styles.usuarioInfo}>
                      <span className={styles.email} title={u.email}>
                        {u.email || "-"}
                      </span>
                      <span className={styles.usuarioId}>
                        ID {leerId(u) ?? "-"}
                        {esUsuarioActual && " · Vos"}
                      </span>
                    </div>
                  </div>
                </td>
                <td>
                  <Badge tono={esAdmin ? "acento" : "neutro"} tamano="md">
                    {esAdmin ? "Administrador" : "Usuario"}
                  </Badge>
                </td>
                <td>
                  <Badge tono={estadoUsuario.tono} tamano="md">
                    {estadoUsuario.label}
                  </Badge>
                </td>
                <td className={styles.fecha}>{formatearFecha(u.fchalta)}</td>
                <td className={styles.accionCell}>
                  {bloqueadoPorAdmin
                    ? permisoDesbloquear !== OCULTO && (
                        <AccionFila
                          tono="exito"
                          icono={<FiUnlock />}
                          onClick={() => setAccionPendiente({ usuario: u, accion: "desbloquear" })}
                          disabled={permisoDesbloquear !== HABILITADO}
                          title={permisoDesbloquear !== HABILITADO ? TEXTO_SIN_PERMISO : undefined}
                        >
                          Desbloquear
                        </AccionFila>
                      )
                    : permisoBloquear !== OCULTO && (
                        <AccionFila
                          tono="error"
                          icono={<FiLock />}
                          onClick={() => setAccionPendiente({ usuario: u, accion: "bloquear" })}
                          disabled={esUsuarioActual || permisoBloquear !== HABILITADO}
                          title={
                            permisoBloquear !== HABILITADO
                              ? TEXTO_SIN_PERMISO
                              : esUsuarioActual
                                ? "No podés bloquear tu propia cuenta"
                                : undefined
                          }
                        >
                          Bloquear
                        </AccionFila>
                      )}
                </td>
              </tr>
            );
          })}
        </Tabla>

        {!isLoading && usuarios.length > 0 && (
          <Paginacion
            page={paginaActual}
            onPageChange={setPagina}
            hasMoreData={paginaActual < totalPaginas}
            isLoading={isFetching}
            knownEndPage={totalPaginas}
            totalItems={usuarios.length}
            pageSize={filasPorPagina}
            itemLabel="usuarios"
          />
        )}
        </>
      )}

      <ConfirmacionModal
        isOpen={!!accionPendiente}
        onClose={() => setAccionPendiente(null)}
        onConfirm={handleConfirmarAccion}
        isLoading={bloquearMutation.isPending || desbloquearMutation.isPending}
        tono={esBloqueo ? "peligro" : "advertencia"}
        titulo={esBloqueo ? "Bloquear usuario" : "Desbloquear usuario"}
        mensaje={
          esBloqueo
            ? `${emailPendiente} no va a poder ingresar a la plataforma hasta que un administrador lo desbloquee. Los enlaces que tenga pendientes por mail dejan de funcionar.`
            : `${emailPendiente} va a poder volver a ingresar a la plataforma.`
        }
        confirmText={esBloqueo ? "Bloquear" : "Desbloquear"}
      />
    </div>
  );
}

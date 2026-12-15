import React, { useState } from "react";
import { FiPlus, FiEdit2, FiInbox } from "react-icons/fi";
import { Button, InfoTooltip, Skeleton } from "../../../components/ui";
import { VariableParametrizacionModal } from "../../../components/features/admin/VariableParametrizacionModal/VariableParametrizacionModal";
import { useVariablesParametrizacion } from "../../../hooks/useVariablesParametrizacion";
import styles from "./VariablesParametrizacion.module.css";
import l from "../../../components/features/admin/ListadoAdmin/ListadoAdmin.module.css";
import { CampoBusqueda } from "../../../components/ui/CampoBusqueda/CampoBusqueda";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { Tabla, AccionFila } from "../../../components/ui/Tabla/Tabla";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { usePermisos } from "../../../hooks/useSeguridad";
import { TAREAS, OCULTO, HABILITADO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";

const RowSkeleton = () => (
  <tr>
    <td><Skeleton width="60%" height="0.9rem" /></td>
    <td><Skeleton width="5rem" height="1.25rem" radius="pill" /></td>
    <td style={{ textAlign: "right" }}>
      <Skeleton width="4.75rem" height="1.95rem" radius="0.55rem" style={{ marginLeft: "auto" }} />
    </td>
  </tr>
);

// ABM de las variables de configuración de la plataforma
// (api/VariablesParametrizacion, ticket SGRPLUSPLA-100): valores como
// PorcentajeMinimoSolicitud, que hoy solo se podían cargar/editar pegándole
// directo a la API. Una variable nueva no tiene efecto real hasta que algún
// lugar del código la lea explícitamente - el alta acá solo la deja
// disponible en el catálogo, no la conecta sola a ninguna pantalla.
export default function VariablesParametrizacion() {
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const { permiso } = usePermisos();
  const permisoNueva = permiso(TAREAS.VariablesParametrizables, "btnNuevaVariable");
  const permisoEditar = permiso(TAREAS.VariablesParametrizables, "grdVariables.Editar");
  const grillaVisible = permiso(TAREAS.VariablesParametrizables, "grdVariables") !== OCULTO;
  const [searchTerm, setSearchTerm] = useState("");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [itemEditar, setItemEditar] = useState(null);

  const { data: datosConsultados, isLoading: cargandoVariables } = useVariablesParametrizacion();
  const data = verificando ? undefined : datosConsultados;
  const isLoading = cargandoVariables || verificando;
  const variables = Array.isArray(data) ? data : [];

  const listaFiltrada = variables.filter((item) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return String(item.variable || "").toLowerCase().includes(term);
  });

  const handleAgregar = () => {
    setItemEditar(null);
    setModalAbierto(true);
  };

  const handleEditar = (item) => {
    setItemEditar(item);
    setModalAbierto(true);
  };

  if (bloqueado) return null;

  return (
    <div className={styles.container}>
      <div className={l.encabezado}>
        <h1>Variables parametrizables</h1>
        {!isLoading && (
          <span className={l.resumen}>
            {listaFiltrada.length} variable{listaFiltrada.length !== 1 ? "s" : ""}
          </span>
        )}
        <div className={`${styles.actionsTop} ${l.accionPrincipal}`}>
          <InfoTooltip
            label="¿Cómo funciona esto?"
            texto="Dar de alta una variable nueva acá no alcanza para que tenga efecto: el código todavía tiene que leerla explícitamente en algún lugar de la plataforma."
          />
          {permisoNueva !== OCULTO && (
            <Button
              type="button"
              variant="primario"
              tamano="md"
              onClick={handleAgregar}
              disabled={permisoNueva !== HABILITADO}
              title={permisoNueva !== HABILITADO ? TEXTO_SIN_PERMISO : undefined}
            >
              <FiPlus /> Nueva variable
            </Button>
          )}
        </div>
      </div>

      <div className={l.filtros}>
        <CampoBusqueda
          className={l.buscador}
          placeholder="Buscar por nombre de variable"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Buscar por nombre de variable"
          onLimpiar={() => setSearchTerm("")}
        />
        {searchTerm && (
          <button type="button" className={l.limpiar} onClick={() => setSearchTerm("")}>
            Limpiar
          </button>
        )}
      </div>

      {!grillaVisible ? (
        <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada la grilla de variables." />
      ) : (
        <Tabla
          tablaClassName={styles.table}
          columnas={[
            { titulo: "Variable" },
            { titulo: "Valor", ancho: "9rem" },
            { ancho: "8rem" },
          ]}
          cargando={isLoading}
          filasCargando={4}
          renderCargando={(i) => <RowSkeleton key={i} />}
          mostrarVacio={listaFiltrada.length === 0}
          vacio={
            <EstadoVacio borde={false} icon={FiInbox} message="Todavía no hay variables cargadas." />
          }
        >
          {listaFiltrada.map((item) => (
            <tr key={item.variablesparametrizacionid}>
              <td>{item.variable || "-"}</td>
              <td>
                <span className={styles.valorTag}>{item.valor}</span>
              </td>
              <td style={{ textAlign: "right" }}>
                {permisoEditar !== OCULTO && (
                  <AccionFila
                    icono={<FiEdit2 />}
                    onClick={() => handleEditar(item)}
                    disabled={permisoEditar !== HABILITADO}
                    title={permisoEditar !== HABILITADO ? TEXTO_SIN_PERMISO : "Editar valor"}
                  >
                    Editar
                  </AccionFila>
                )}
              </td>
            </tr>
          ))}
        </Tabla>
      )}

      <VariableParametrizacionModal
        key={`${itemEditar?.variable ?? "nueva"}-${modalAbierto ? "open" : "closed"}`}
        isOpen={modalAbierto}
        onClose={() => setModalAbierto(false)}
        itemEditar={itemEditar}
      />
    </div>
  );
}

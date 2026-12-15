import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiShield, FiLayers, FiEdit2, FiArrowRight } from "react-icons/fi";
import { Modal } from "../../../ui/Modal/Modal";
import { Button } from "../../../ui/Button/Button";
import { Skeleton } from "../../../ui/Skeleton/Skeleton";
import { PANTALLAS_CDA, PANTALLA_LINEAS } from "../../../../utils/pantallasCda";
import { useObtenerGrupoCdaConCdas, esCdaVigenteEnGrupo } from "../../../../hooks/useCadenaValor";
import { getCdaId, getCdaProp } from "../../../../utils/cdaUtils";
import styles from "./CdaConfigModal.module.css";
import { Pestanas } from "../../../ui/Pestanas/Pestanas";
import { EstadoVacio } from "../../../ui/EstadoVacio/EstadoVacio";
import { TAREAS, TEXTO_SIN_PERMISO } from "../../../../seguridad/permisos";
import { usePermisos } from "../../../../hooks/useSeguridad";

const PANTALLAS = [
  { value: PANTALLAS_CDA[0].value, label: "Validación de CUIT", vacio: "la validación de CUIT" },
  { value: PANTALLAS_CDA[1].value, label: "Socios y representantes", vacio: "la validación de socios y representantes" },
  { value: PANTALLA_LINEAS, label: "Alta de línea", vacio: "el alta de línea" },
];

const cdasActivos = (data) => {
  const vistos = new Set();
  return (data?.cdas || []).filter((c) => {
    const id = getCdaId(c);
    if (!esCdaVigenteEnGrupo(c) || vistos.has(id)) return false;
    vistos.add(id);
    return true;
  });
};

const describirCombinacion = (expresion, ids) => {
  const expr = (expresion || "").trim().replace(/\s+/g, " ");
  if (!expr || expr.toLowerCase() === ids.map((id) => `cda${id}`).join(" and ")) {
    return <>Se deben cumplir <strong>todos</strong> los criterios (AND)</>;
  }
  if (expr.toLowerCase() === ids.map((id) => `cda${id}`).join(" or ")) {
    return <>Basta con que se cumpla <strong>alguno</strong> de los criterios (OR)</>;
  }
  return (
    <>
      Expresión personalizada: <code className={styles.codigo}>{expr}</code>
    </>
  );
};

// Vista de solo lectura de los CDAs de una cadena, desde Cadenas de Valor.
// La edición vive en CDAs por cadena (CadenasCda.jsx).
export const CdaConfigModal = ({ isOpen, onClose, activeItem }) => {
  const navigate = useNavigate();
  const editar = usePermisos().accion(TAREAS.CdaConfigCadena, "btnEditarCDAs", TAREAS.CdasPorCadena);
  const [selectedPantalla, setSelectedPantalla] = useState(PANTALLAS[0].value);
  const cadenaId = isOpen ? activeItem?.cadenavalorid : undefined;

  const consultas = {
    [PANTALLAS[0].value]: useObtenerGrupoCdaConCdas(cadenaId, PANTALLAS[0].value),
    [PANTALLAS[1].value]: useObtenerGrupoCdaConCdas(cadenaId, PANTALLAS[1].value),
    [PANTALLAS[2].value]: useObtenerGrupoCdaConCdas(cadenaId, PANTALLAS[2].value),
  };

  const consulta = consultas[selectedPantalla];
  const activos = cdasActivos(consulta.data);
  const pantallaActual = PANTALLAS.find((p) => p.value === selectedPantalla);

  const irAEditar = () => {
    onClose?.();
    navigate(`/admin/cadenas-cda?cadena=${activeItem?.cadenavalorid}&pantalla=${selectedPantalla}`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="CDAs configurados"
      subtitle={[activeItem?.denominacion, activeItem?.cadenavalorid && `ID ${activeItem.cadenavalorid}`]
        .filter(Boolean)
        .join(" · ")}
      icono={<FiShield />}
      maxWidth="860px"
      footer={
        <>
          <span className={styles.ayuda}>Solo lectura. Los cambios se hacen en CDAs por cadena.</span>
          <Button variant="neutro" onClick={onClose}>
            Cerrar
          </Button>
          {editar.visible && (
            <Button
              variant="primario"
              onClick={irAEditar}
              disabled={!editar.habilitado}
              title={editar.habilitado ? undefined : TEXTO_SIN_PERMISO}
            >
              <FiEdit2 aria-hidden="true" /> Editar CDAs
            </Button>
          )}
        </>
      }
    >
      <Pestanas
        variante="subrayada"
        etiqueta="Pantalla"
        className={styles.pestanas}
        valor={selectedPantalla}
        onChange={setSelectedPantalla}
        opciones={PANTALLAS.map((p) => {
          const c = consultas[p.value];
          const cantidad = cdasActivos(c.data).length;
          return {
            valor: p.value,
            etiqueta: p.label,
            cargando: c.isLoading,
            contador: c.isError ? "!" : cantidad > 0 ? cantidad : "—",
            tonoContador: c.isError ? "error" : cantidad > 0 ? "exito" : undefined,
          };
        })}
      />

      {consulta.isLoading ? (
        <div className={styles.cargando}>
          <Skeleton height="2.25rem" radius="0.6rem" />
          <Skeleton height="8rem" radius="0.75rem" />
        </div>
      ) : consulta.isError ? (
        <EstadoVacio
          tamano="sm"
          tono="error"
          message="No se pudieron cargar los CDAs de esta pantalla. Probá de nuevo más tarde."
        />
      ) : activos.length === 0 ? (
        <EstadoVacio tamano="sm" icon={FiShield} message={`Esta cadena no tiene CDAs en ${pantallaActual.vacio}.`}>
          {editar.visible && editar.habilitado && (
            <button type="button" className={styles.enlace} onClick={irAEditar}>
              Configurar en CDAs por cadena <FiArrowRight aria-hidden="true" />
            </button>
          )}
        </EstadoVacio>
      ) : (
        <div className={styles.contenido}>
          <div className={styles.combinacion}>
            <FiLayers aria-hidden="true" />
            <span>
              {describirCombinacion(
                consulta.data?.grupo?.expresionagrupacion,
                activos.map((c) => getCdaId(c)),
              )}
            </span>
          </div>

          <div className={styles.tabla}>
            <div className={`${styles.fila} ${styles.cabecera}`} aria-hidden="true">
              <span>Criterio</span>
              <span>Condición en esta cadena</span>
              <span>Mensaje de rechazo</span>
            </div>
            {activos.map((cda) => {
              const mensaje = getCdaProp(cda, "mensajerechazo");
              return (
                <div key={getCdaId(cda)} className={styles.fila}>
                  <strong className={styles.criterio}>{getCdaProp(cda, "descripcion") || `CDA ${getCdaId(cda)}`}</strong>
                  <span className={styles.condicion} title={`${getCdaProp(cda, "expresion")} ${getCdaProp(cda, "simbolocomparacion")} ${getCdaProp(cda, "valorcomparacion")}`}>
                    {getCdaProp(cda, "expresion")} {getCdaProp(cda, "simbolocomparacion")}
                    <em>{getCdaProp(cda, "valorcomparacion") || "—"}</em>
                  </span>
                  <span className={styles.mensaje} title={mensaje || undefined}>
                    {mensaje || "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
};

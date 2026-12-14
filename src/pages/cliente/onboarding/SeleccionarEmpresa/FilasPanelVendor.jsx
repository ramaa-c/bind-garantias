import React from "react";
import { FiChevronRight, FiCheckCircle, FiClock, FiXCircle, FiSlash, FiPlus, FiUserCheck } from "react-icons/fi";
import { obtenerInicialesEmpresa } from "../../../../utils/empresaAvatar";
import { esTextoPorConfirmar } from "../../../../utils/estadoLimiteSocio";
import styles from "./SeleccionarEmpresa.module.css";
import { FilaLista } from "../../../../components/ui/ListaFilas/ListaFilas";

const tonoDesde = (estado) => {
  const e = String(estado || "").toLowerCase();
  if (e.includes("aprob")) return { tono: "exito", Icono: FiCheckCircle };
  if (e.includes("rechaz")) return { tono: "error", Icono: FiXCircle };
  if (e.includes("cancel") || e.includes("venc")) return { tono: "neutro", Icono: FiSlash };
  if (esTextoPorConfirmar(e)) return { tono: "advertencia", Icono: FiUserCheck };
  return { tono: "advertencia", Icono: FiClock };
};

const sinPropagar = (accion) => (e) => {
  e.stopPropagation();
  accion();
};

// Solicitud de cualquiera de las empresas del vendor. Toda la fila entra a la
// empresa; "Ver detalle" y "Retirar" (solo mientras la empresa no la
// confirmó: una vez en proceso, la cancela la empresa) no lo disparan.
export function FilaSolicitudVendor({ solicitud, onEntrar, onVerDetalle, onCancelar }) {
  const { tono, Icono } = tonoDesde(solicitud.estado);

  return (
    <FilaLista
      tono={tono}
      onClick={() => onEntrar(solicitud)}
      etiqueta={`Entrar a ${solicitud.empresaNombre}`}
      chevron={false}
      columnas="2.25rem minmax(0, 1fr) 10.5rem 14rem"
      accionesDebajo
      inicio={
        <span className={styles.avatar} aria-hidden="true">
          {obtenerInicialesEmpresa(solicitud.empresaNombre || "?")}
        </span>
      }
      titulo={solicitud.empresaNombre}
      etiquetas={
        <span className={`${styles.pill} ${styles.pillEscritorio}`}>
          <Icono aria-hidden="true" />
          {solicitud.estado}
        </span>
      }
      meta={
        <>
          {solicitud.tipo || "Operación"} · N° {solicitud.id}
          <span className={styles.metaFecha}> · {solicitud.fecha || "-"}</span>
        </>
      }
      lado={
        <>
          <span className={styles.monto}>
            <span className={styles.moneda}>{solicitud.moneda}</span> {solicitud.monto}
          </span>
          <span className={`${styles.pill} ${styles.pillMovil}`}>
            <Icono aria-hidden="true" />
            {solicitud.estado}
          </span>
        </>
      }
      acciones={
        <>
          {onCancelar && (
            <button type="button" className={styles.btnCancelar} onClick={sinPropagar(() => onCancelar(solicitud))}>
              Retirar
            </button>
          )}
          <button
            type="button"
            className={styles.btnDetalle}
            onClick={sinPropagar(() => onVerDetalle(solicitud))}
            aria-label={`Ver detalle de la solicitud N° ${solicitud.id}`}
          >
            Ver detalle <FiChevronRight aria-hidden="true" />
          </button>
        </>
      }
    />
  );
}

// Empresa vinculada. Toda la fila entra a la empresa; "Iniciar operación"
// la elige y abre directamente el alta de una operación.
export function FilaEmpresaVendor({ empresa, cantidadEnCurso, cantidadTotal, onAbrir, onVerSolicitud, onIniciarOperacion }) {
  const enCurso = cantidadEnCurso > 0;
  const nueva = cantidadTotal === 0;
  // Tres estados que se distinguen a simple vista: con solicitud en curso
  // (franja, avatar y etiqueta ámbar; la acción es verla), sin ninguna
  // solicitud todavía (etiqueta neutra) y con solicitudes ya cerradas.
  // La etiqueta ya dice el estado: abajo solo lo que agrega información.
  const detalle = enCurso
    ? cantidadEnCurso > 1
      ? `${cantidadEnCurso} en curso`
      : ""
    : nueva
      ? ""
      : `${cantidadTotal} ${cantidadTotal === 1 ? "solicitud cerrada" : "solicitudes cerradas"}`;

  return (
    <FilaLista
      className={enCurso ? styles.empresaEnCurso : ""}
      tono={enCurso ? "advertencia" : undefined}
      onClick={() => onAbrir(empresa)}
      etiqueta={`Entrar a ${empresa.nombre}`}
      chevron="escritorio"
      inicio={
        <span className={styles.avatar} aria-hidden="true">
          {obtenerInicialesEmpresa(empresa.nombre || "?")}
        </span>
      }
      titulo={empresa.nombre || "Cargando…"}
      etiquetas={
        enCurso ? (
          <span className={styles.pill}>
            <FiClock aria-hidden="true" />
            Solicitud en curso
          </span>
        ) : nueva ? (
          <span className={`${styles.pill} ${styles.pillNueva}`}>Sin solicitudes</span>
        ) : null
      }
      meta={[empresa.cuit && `CUIT ${empresa.cuit}`, detalle].filter(Boolean).join(" · ")}
      acciones={
        enCurso ? (
          <button type="button" className={styles.btnVer} onClick={sinPropagar(() => onVerSolicitud(empresa))}>
            <span className={styles.btnIniciarLargo}>Ver solicitud</span>
            <span className={styles.btnIniciarCorto}>Ver</span>
          </button>
        ) : (
          <button
            type="button"
            className={styles.btnIniciar}
            onClick={sinPropagar(() => onIniciarOperacion(empresa))}
          >
            <FiPlus aria-hidden="true" />
            <span className={styles.btnIniciarLargo}>Iniciar operación</span>
            <span className={styles.btnIniciarCorto}>Iniciar</span>
          </button>
        )
      }
    />
  );
}

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { FiUser, FiPlus } from "react-icons/fi";
import styles from "../../DocumentosLegajo.module.css";
import s from "../TerceroCard/TerceroCard.module.css";
import { TerceroCard, TerceroEmpty, TerceroSkeleton } from "../TerceroCard/TerceroCard";
import { useDocumentacionTerceros } from "../DocumentacionTercero/documentacionTercerosContext";
import { ordenarPendientesPrimero, sugerenciasPara, faltantesDeDatos } from "../TerceroCard/terceroCardUtils";
import { RepresentanteModal } from "../../../RepresentanteModal/RepresentanteModal";
import { TerceroDetalle } from "../TerceroDetalle/TerceroDetalle";
import { useEstadoCdaTerceros } from "../../../../../../hooks/useTerceros";
import { usePortalTarget } from "../../../../../../hooks/usePortalTarget";
import { AvisoRevisionTercero } from "../EstadoRevisionChip/EstadoRevisionChip";
import { useLegajoAdmin } from "../../../../../../context/legajoAdminContext";
import { ConPermisoTercero } from "../ConPermisoTercero/ConPermisoTercero";

// Versión genérica de RepresentantesSection/ApoderadosSection: misma lógica
// de carga (contacto + domicilio, sin DNI ni campos propios de accionista o
// agente de bolsa - ver RepresentanteModal), pero parametrizada por
// `tipoRelacionSocioId` + `titulo` en vez de tener el rol fijo en el código.
// La usa SociosLegajo.jsx para cualquier relación que el admin haya
// activado en /admin/relaciones-documentos más allá de las 4 con sección
// propia de siempre.
export function TerceroRelacionSection({
  loadingSocios,
  items,
  titulo,
  tipoRelacionSocioId,
  handleEliminarRelacion,
  cargarSocios,
  socioIdActivo,
  evitarCoincidenciaCon,
  cadenaValorId,
  personasLegajo = [],
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [expandedItem, setExpandedItem] = useState(null);
  const portalTarget = usePortalTarget("socios-header-action-portal");
  const isAdmin = useLegajoAdmin();

  const { data: estadoCdaMap } = useEstadoCdaTerceros(items.map((r) => r.id), cadenaValorId);

  const documentacion = useDocumentacionTerceros(tipoRelacionSocioId);
  const entradas = ordenarPendientesPrimero(
    items.map((item) => {
      const docs = documentacion.resumenDe(item);
      return {
      item,
      docs,
      faltantes: [...faltantesDeDatos(item), ...(docs?.faltantes || [])],
      cdaRechazado: estadoCdaMap?.get(Number(item.id)) === "rechazado",
      cdaPendiente: estadoCdaMap?.get(Number(item.id)) === "pendiente",
      };
    }),
  );

  // "Editar" abre la pestaña Datos; el botón "Documentación" de la tarjeta,
  // la pestaña Documentación (ver TerceroCard).
  const [pestanaInicial, setPestanaInicial] = useState("datos");
  const abrirModal = (item = null, pestana = "datos") => {
    setEditItem(item);
    setPestanaInicial(pestana);
    setModalOpen(true);
  };
  const cerrarModal = () => {
    setModalOpen(false);
    setEditItem(null);
  };

  return (
    <div className={styles.sociosContainer}>
      {loadingSocios ? (
        <TerceroSkeleton />
      ) : (
        <div className={styles.sectionBlock}>
          {portalTarget && createPortal(
            <ConPermisoTercero control="btnAgregar">
              <button
                type="button"
                className={styles.addButton}
                onClick={() => abrirModal()}
                title={`Agregar ${titulo}`}
              >
                <FiPlus size={14} />
                <span className={styles.addButtonLabel}>Agregar {titulo}</span>
              </button>
            </ConPermisoTercero>,
            portalTarget
          )}

          {items.length === 0 ? (
            <TerceroEmpty
              icon={<FiUser size={20} />}
              titulo={`Todavía no cargaste a nadie como ${titulo}`}
              hint={`Usá «Agregar ${titulo}» para dar de alta el primero.`}
            />
          ) : (
            <div className={s.lista}>
              {entradas.map(({ item, docs, faltantes, cdaRechazado, cdaPendiente }) => (
                <TerceroCard
                  key={item.id}
                  nombre={item.nombre}
                  detalle={`CUIT ${item.cuit}`}
                  faltantes={faltantes}
                  cdaRechazado={cdaRechazado}
                  cdaPendiente={cdaPendiente}
                  isAdmin={isAdmin}
                  expanded={expandedItem === item.id}
                  onToggle={() =>
                    setExpandedItem(expandedItem === item.id ? null : item.id)
                  }
                  onEdit={() => abrirModal(item)}
                  onDelete={() => handleEliminarRelacion(item)}
                  documentacion={docs}
                  onDocumentacion={() => abrirModal(item, "documentacion")}
                  editTitle={`Editar ${titulo}`}
                  deleteTitle={`Eliminar ${titulo}`}
                >
                  {cdaRechazado && !isAdmin && <AvisoRevisionTercero />}
                  <TerceroDetalle
                    persona={item}
                    rol={titulo}
                    documentacion={docs}
                    mostrarCda={isAdmin}
                    socioIdActivo={socioIdActivo}
                  />
                </TerceroCard>
              ))}
            </div>
          )}
        </div>
      )}

      <RepresentanteModal
        pestanaInicial={pestanaInicial}
        sugerencias={sugerenciasPara(personasLegajo, items, (evitarCoincidenciaCon || []).map((c) => c?.cuit))}
        isOpen={modalOpen}
        onClose={cerrarModal}
        onSuccess={() => cargarSocios()}
        representante={editItem}
        socioIdActivo={socioIdActivo}
        tipoRelacionSocioId={tipoRelacionSocioId}
        etiquetaRol={titulo}
        evitarCoincidenciaCon={evitarCoincidenciaCon}
        itemsExistentes={items}
      />
    </div>
  );
}

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { FiBriefcase, FiPlus } from "react-icons/fi";
import styles from "../../DocumentosLegajo.module.css";
import s from "../TerceroCard/TerceroCard.module.css";
import { TerceroCard, TerceroEmpty, TerceroSkeleton } from "../TerceroCard/TerceroCard";
import { BolsaModal } from "../BolsaModal/BolsaModal";
import { usePortalTarget } from "../../../../../../hooks/usePortalTarget";
import { useDocumentacionTerceros } from "../DocumentacionTercero/documentacionTercerosContext";
import { RELACION_AGENTE_BOLSA_ID } from "../../../../../../constants/tiposRelacionSocio";
import { useLegajoAdmin } from "../../../../../../context/legajoAdminContext";
import { ConPermisoTercero } from "../ConPermisoTercero/ConPermisoTercero";

export function AgentesBolsaSection({
  loadingSocios,
  agentesBolsa,
  handleEliminarRelacion,
  cargarSocios,
  socioIdActivo,
}) {
  const [modalBolsaOpen, setModalBolsaOpen] = useState(false);
  const [editBolsa, setEditBolsa] = useState(null);
  const [pestanaInicial, setPestanaInicial] = useState("datos");
  const portalTarget = usePortalTarget("socios-header-action-portal");
  const isAdmin = useLegajoAdmin();
  const documentacion = useDocumentacionTerceros(RELACION_AGENTE_BOLSA_ID);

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
                onClick={() => {
                  setEditBolsa(null);
                  setModalBolsaOpen(true);
                }}
              >
                <FiPlus size={14} /> Vincular Agente de Bolsa
              </button>
            </ConPermisoTercero>,
            portalTarget
          )}

          {agentesBolsa.length === 0 ? (
            <TerceroEmpty
              icon={<FiBriefcase size={20} />}
              titulo="Todavía no vinculaste agentes de bolsa"
              hint="Usá «Vincular Agente de Bolsa» para asociar tu cuenta comitente."
            />
          ) : (
            <div className={s.lista}>
              {/* Sin validación de datos propia: tarjeta neutra, sin chip de
                  estado ni detalle desplegable (como antes). Si la cadena le
                  pide documentación, el chip pasa a reflejar solo eso (se carga desde
                  "Editar"). */}
              {agentesBolsa.map((bolsa) => {
                const docs = documentacion.resumenDe(bolsa);
                return (
                <TerceroCard
                  key={bolsa.id}
                  nombre={bolsa.nombre}
                  detalle={
                    <>
                      Comitente:{" "}
                      <strong style={{ color: "var(--white)" }}>
                        {bolsa.nrosubcuentacaja || "—"}
                      </strong>
                    </>
                  }
                  validado={!!docs}
                  faltantes={docs?.faltantes}
                  isAdmin={isAdmin}
                  onEdit={() => {
                    setEditBolsa(bolsa);
                    setPestanaInicial("datos");
                    setModalBolsaOpen(true);
                  }}
                  documentacion={docs}
                  onDocumentacion={() => {
                    setEditBolsa(bolsa);
                    setPestanaInicial("documentacion");
                    setModalBolsaOpen(true);
                  }}
                  onDelete={() => handleEliminarRelacion(bolsa)}
                  editTitle="Editar Cuenta Comitente"
                  deleteTitle="Desvincular Agente"
                />
                );
              })}
            </div>
          )}
        </div>
      )}

      <BolsaModal
        pestanaInicial={pestanaInicial}
        isOpen={modalBolsaOpen}
        onClose={() => {
          setModalBolsaOpen(false);
          setEditBolsa(null);
        }}
        onSuccess={() => cargarSocios()}
        agenteBolsa={editBolsa}
        socioIdActivo={socioIdActivo}
      />
    </div>
  );
}

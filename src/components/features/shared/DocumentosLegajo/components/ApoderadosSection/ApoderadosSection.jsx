import React, { useState } from "react";
import { createPortal } from "react-dom";
import { FiUser, FiPlus, FiMail, FiPhone, FiMapPin } from "react-icons/fi";
import styles from "../../DocumentosLegajo.module.css";
import s from "../TerceroCard/TerceroCard.module.css";
import { TerceroCard, TerceroEmpty, TerceroSkeleton } from "../TerceroCard/TerceroCard";
import { useDocumentacionTerceros } from "../DocumentacionTercero/documentacionTercerosContext";
import { RELACION_APODERADO_ID } from "../../../../../../constants/tiposRelacionSocio";
import { ordenarPendientesPrimero, sugerenciasPara } from "../TerceroCard/terceroCardUtils";
import { ApoderadoModal } from "../../../ApoderadoModal/ApoderadoModal";
import { TerceroCdaEstado } from "../TerceroCdaEstado/TerceroCdaEstado";
import { useEstadoCdaTerceros } from "../../../../../../hooks/useTerceros";
import { usePortalTarget } from "../../../../../../hooks/usePortalTarget";
import { AvisoRevisionTercero } from "../EstadoRevisionChip/EstadoRevisionChip";
import { useLegajoAdmin } from "../../../../../../context/legajoAdminContext";
import { ConPermisoTercero } from "../ConPermisoTercero/ConPermisoTercero";

// Contacto + domicilio + CUIT (sin DNI: ver el comentario de la sección).
const calcularFaltantes = (t) => {
  const faltantes = [];
  const sEmail = t.email || t.mail || t.Mail || "";
  const sCel = t.celular || t.telefono || t.Telefono || "";
  const sDir = t.direccion || t.calle || "";
  const sProv = t.provincia || t.provinciaid || "";

  if (!sEmail) faltantes.push("Email");
  if (!sCel) faltantes.push("Teléfono");
  if (!sDir || !sProv) faltantes.push("Domicilio completo");

  const cuitLimpio = String(t.cuit || "").replace(/\D/g, "");
  if (!cuitLimpio) faltantes.push("CUIT válido");
  return faltantes;
};

// Solo Apoderado (TipoRelacionSocioID 210) - aplica tanto a persona física
// como jurídica. Representante Legal tiene su propia pestaña/sección (ver
// RepresentantesSection). Su documentación (si la cadena le pide alguna) se
// carga desde el botón "Documentación" de la tarjeta.
export function ApoderadosSection({
  loadingSocios,
  apoderados,
  handleEliminarRelacion,
  cargarSocios,
  socioIdActivo,
  cadenaValorId,
  personasLegajo = [],
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editApoderado, setEditApoderado] = useState(null);
  const [expandedRep, setExpandedRep] = useState(null);
  const portalTarget = usePortalTarget("socios-header-action-portal");
  const isAdmin = useLegajoAdmin();

  const { data: estadoCdaMap } = useEstadoCdaTerceros(apoderados.map((r) => r.id), cadenaValorId);

  const documentacion = useDocumentacionTerceros(RELACION_APODERADO_ID);
  const entradas = ordenarPendientesPrimero(
    apoderados.map((rep) => {
      const docs = documentacion.resumenDe(rep);
      return {
      rep,
      docs,
      faltantes: [...calcularFaltantes(rep), ...(docs?.faltantes || [])],
      cdaRechazado: estadoCdaMap?.get(Number(rep.id)) === "rechazado",
      cdaPendiente: estadoCdaMap?.get(Number(rep.id)) === "pendiente",
      };
    }),
  );

  // "Editar" abre la pestaña Datos; el botón "Documentación" de la tarjeta,
  // la pestaña Documentación (ver TerceroCard).
  const [pestanaInicial, setPestanaInicial] = useState("datos");
  const abrirModal = (rep = null, pestana = "datos") => {
    setEditApoderado(rep);
    setPestanaInicial(pestana);
    setModalOpen(true);
  };
  const cerrarModal = () => {
    setModalOpen(false);
    setEditApoderado(null);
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
              >
                <FiPlus size={14} /> Agregar Apoderado
              </button>
            </ConPermisoTercero>,
            portalTarget
          )}

          {apoderados.length === 0 ? (
            <TerceroEmpty
              icon={<FiUser size={20} />}
              titulo="Todavía no cargaste apoderados"
              hint="Sumá a las personas con poder para actuar en nombre de tu empresa."
            />
          ) : (
            <div className={s.lista}>
              {entradas.map(({ rep, docs, faltantes, cdaRechazado, cdaPendiente }) => (
                <TerceroCard
                  key={rep.id}
                  nombre={rep.nombre}
                  detalle={`CUIT ${rep.cuit}`}
                  faltantes={faltantes}
                  cdaRechazado={cdaRechazado}
                  cdaPendiente={cdaPendiente}
                  isAdmin={isAdmin}
                  expanded={expandedRep === rep.id}
                  onToggle={() =>
                    setExpandedRep(expandedRep === rep.id ? null : rep.id)
                  }
                  onEdit={() => abrirModal(rep)}
                  onDelete={() => handleEliminarRelacion(rep)}
                  documentacion={docs}
                  onDocumentacion={() => abrirModal(rep, "documentacion")}
                  editTitle="Editar Apoderado"
                  deleteTitle="Eliminar Apoderado"
                >
                  {cdaRechazado && !isAdmin && <AvisoRevisionTercero />}
                  <div className={styles.socioDetailGrid}>
                    {rep.email && (
                      <div className={styles.socioDetail}>
                        <FiMail className={styles.socioDetailIcon} />
                        <div>
                          <span className={styles.socioDetailLabel}>
                            Email
                          </span>
                          <span className={styles.socioDetailVal}>
                            {rep.email}
                          </span>
                        </div>
                      </div>
                    )}
                    {rep.telefono && (
                      <div className={styles.socioDetail}>
                        <FiPhone className={styles.socioDetailIcon} />
                        <div>
                          <span className={styles.socioDetailLabel}>
                            Celular / Teléfono
                          </span>
                          <span className={styles.socioDetailVal}>
                            {rep.telefono}
                          </span>
                        </div>
                      </div>
                    )}
                    {rep.direccion && (
                      <div className={styles.socioDetail}>
                        <FiMapPin className={styles.socioDetailIcon} />
                        <div>
                          <span className={styles.socioDetailLabel}>
                            Dirección
                          </span>
                          <span className={styles.socioDetailVal}>
                            {rep.direccion}
                            {rep.codpos ? ` (${rep.codpos})` : ""}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  {isAdmin && (
                    <TerceroCdaEstado terceroId={rep.id} socioIdActivo={socioIdActivo} />
                  )}
                </TerceroCard>
              ))}
            </div>
          )}
        </div>
      )}

      <ApoderadoModal
        pestanaInicial={pestanaInicial}
        sugerencias={sugerenciasPara(personasLegajo, apoderados)}
        isOpen={modalOpen}
        onClose={cerrarModal}
        onSuccess={() => cargarSocios()}
        representante={editApoderado}
        socioIdActivo={socioIdActivo}
      />
    </div>
  );
}

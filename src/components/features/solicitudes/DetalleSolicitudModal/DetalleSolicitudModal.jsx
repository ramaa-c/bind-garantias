import React, { useRef, useState } from "react";
import { Modal } from "../../../ui/Modal/Modal";
import { Button } from "../../../ui/Button/Button";
import { Skeleton } from "../../../ui/Skeleton/Skeleton";
import styles from "./DetalleSolicitudModal.module.css";
import { useQuery } from "@tanstack/react-query";
import { sociosService } from "../../../../services/sociosService";
import { tercerosService } from "../../../../services/tercerosService";
import { RELACION_ACCIONISTA_ID, RELACION_FIADOR_ID } from "../../../../constants/tiposRelacionSocio";
import {
  FiFileText,
  FiDollarSign,
  FiCalendar,
  FiUsers,
  FiAlertCircle,
  FiActivity,
  FiUserCheck,
  FiChevronDown,
} from "react-icons/fi";
import { EstadoSolicitudPasos } from "../EstadoSolicitudPasos/EstadoSolicitudPasos";
import { ESTADO_TEXTO_POR_CONFIRMAR, esTextoPorConfirmar } from "../../../../utils/estadoLimiteSocio";

const estadoConfig = {
  Cancelada: { color: styles.badgeGrey, label: "Cancelada" },
  Cancelado: { color: styles.badgeGrey, label: "Cancelado" },
  Vencida: { color: styles.badgeGrey, label: "Vencida" },
  Aprobada: { color: styles.badgeGreen, label: "Aprobada" },
  Aprobado: { color: styles.badgeGreen, label: "Aprobado" },
  Pendiente: { color: styles.badgeYellow, label: "Pendiente" },
  [ESTADO_TEXTO_POR_CONFIRMAR]: { color: styles.badgeBlue, label: ESTADO_TEXTO_POR_CONFIRMAR },
  Rechazada: { color: styles.badgeRed, label: "Rechazada" },
  Rechazado: { color: styles.badgeRed, label: "Rechazado" },
};

export const DetalleSolicitudModal = ({
  isOpen,
  onClose,
  solicitud,
  nombreEmpresa,
  revision = null,
}) => {
  const cuit = solicitud?.cuit || "";
  const estadoValue = solicitud?.estado || "";
  const tipoValue = solicitud?.tipo || "";

  const estado = estadoConfig[estadoValue] || {
    color: styles.badgeYellow,
    label: estadoValue,
  };
  // El motivo solo tiene sentido para un rechazo (decisión del admin) - una
  // solicitud Cancelada la cancela el propio socio, no hay "motivo" que
  // mostrarle a él mismo.
  const esRechazada = estadoValue === "Rechazada" || estadoValue === "Rechazado";
  const porConfirmar = esTextoPorConfirmar(estadoValue);

  const [accionistasAbiertos, setAccionistasAbiertos] = useState(false);
  const aperturaActual = isOpen ? solicitud?.id ?? "" : null;
  const [aperturaAnterior, setAperturaAnterior] = useState(aperturaActual);
  if (aperturaActual !== aperturaAnterior) {
    setAperturaAnterior(aperturaActual);
    setAccionistasAbiertos(false);
  }

  const tipoLabel =
    tipoValue === "Cheque"
      ? "Cheque Propio"
      : tipoValue || "Operación";

  const { data: socioResp, isLoading: cargandoSocio } = useQuery({
    queryKey: ["socio", "cuit", cuit],
    queryFn: () => sociosService.obtenerSocios({ Cuit: cuit }),
    enabled: !!cuit && isOpen && !nombreEmpresa,
    staleTime: 1000 * 60 * 5,
  });

  const socio = Array.isArray(socioResp)
    ? socioResp[0]
    : socioResp?.items?.[0] || socioResp?.data?.[0];
  const nombreFinal = nombreEmpresa || socio?.denominacion || "Empresa sin nombre";

  const socioIdTarget = solicitud?.socioid || socio?.socioid;

  const cacheRef = useRef({});

  const { data: accionistas = [], isLoading: cargandoAccionistas } = useQuery({
    queryKey: ["accionistas", socioIdTarget],
    queryFn: async () => {
      let relacionesSGR = [];
      let relacionesLocal = [];
      try {
        relacionesSGR =
          await tercerosService.obtenerRelacionesDeSocioSGRPlus(socioIdTarget) || [];
      } catch (e) {
        console.warn("No se pudo obtener relaciones de SGRPlus", e);
      }
      try {
        relacionesLocal =
          await tercerosService.obtenerRelacionesDeSocio(socioIdTarget) || [];
      } catch (e) {
        console.warn("No se pudo obtener relaciones locales", e);
      }

      const arrSgr = (Array.isArray(relacionesSGR) ? relacionesSGR : []).map((r) => ({
        ...r,
        __origenSgrPlus: true,
      }));
      const arrLocal = Array.isArray(relacionesLocal) ? relacionesLocal : [];

      const mapaRel = new Map();
      [...arrSgr, ...arrLocal].forEach((r) => {
        const tid =
          r.terceroid || r.tercerorelacionadoid || r.TerceroRelacionadoID || r.TerceroId;
        const rid =
          r.tiporelacionsocioid ||
          r.TipoRelacionSocioID ||
          r.tiporelacionsocioId;
        if (tid && rid) {
          mapaRel.set(`${tid}-${rid}`, r);
        }
      });

      const relaciones = Array.from(mapaRel.values());

      if (!relaciones || relaciones.length === 0) return [];

      const now = new Date();
      const relacionesFiltradas = relaciones.filter((rel) => {
        // 1. Validar tipo de relación (25 es Accionista/Socio Accionista)
        const tiporel =
          rel.tiporelacionsocioid ||
          rel.TipoRelacionSocioID ||
          rel.tiporelacionsocioId;
        const tiporelNum = Number(tiporel);
        // Accionistas y fiadores: el bloque se llama "Accionistas / Fiadores" pero solo contaba a los primeros
        if (tiporel && tiporelNum !== RELACION_ACCIONISTA_ID && tiporelNum !== RELACION_FIADOR_ID) return false;

        // 2. Validar expiración de fecha (fechahasta)
        const fd = rel.fechadesde || rel.FechaDesde;
        const fh = rel.fechahasta || rel.FechaHasta;
        if (fh && fh !== "") {
          const expirationDate = new Date(fh);
          const startDate = fd ? new Date(fd) : null;

          // Si fechahasta coincide con fechadesde (por tiempo o día calendario), no está expirado
          const isSameAsStart =
            startDate &&
            (expirationDate.getTime() === startDate.getTime() ||
              expirationDate.toISOString().split("T")[0] ===
                startDate.toISOString().split("T")[0]);

          if (!isSameAsStart && expirationDate < now) {
            return false; // Expirada, omitir
          }
        }
        return true;
      });

      const uniqueIds = new Set();
      const relacionesUnicas = relacionesFiltradas.filter((rel) => {
        const rawId =
          rel.terceroid ||
          rel.tercerorelacionadoid ||
          rel.TerceroRelacionadoID ||
          rel.TerceroId;
        if (!rawId) return false;
        const idStr = String(rawId);
        if (uniqueIds.has(idStr)) return false;
        uniqueIds.add(idStr);
        return true;
      });

      const res = [];
      for (const rel of relacionesUnicas) {
        const terceroId =
          rel.terceroid ||
          rel.tercerorelacionadoid ||
          rel.TerceroRelacionadoID ||
          rel.TerceroId;
        if (!terceroId) continue;

        let tercero = cacheRef.current[terceroId];
        if (!tercero) {
          try {
            tercero = rel.__origenSgrPlus ? null : await tercerosService.obtenerTerceroPorId(terceroId);
            if (!tercero || !tercero.denominacion || !tercero.cuit) {
              const terceroSGR = await tercerosService.obtenerTerceroPorIdSGRPlus(terceroId);
              if (terceroSGR && (terceroSGR.denominacion || terceroSGR.cuit)) {
                tercero = terceroSGR;
              }
            }
            if (tercero) {
              cacheRef.current[terceroId] = tercero;
            }
          } catch (err) {
            console.warn(`Error al obtener tercero ${terceroId}:`, err);
            continue;
          }
        }

        if (tercero) {
          res.push({
            ...tercero,
            esFiador:
              Number(rel.tiporelacionsocioid || rel.TipoRelacionSocioID || rel.tiporelacionsocioId) === RELACION_FIADOR_ID,
            participacion:
              rel.porcacciones ||
              rel.participacion ||
              rel.Participacion ||
              rel.porcentajeparticipacion ||
              0,
          });
        }
      }

      const validRes = res.filter(Boolean);

      const mapaCuit = new Map();
      validRes.forEach(t => {
        const cuitVal = t.cuit || t.Cuit || t.nrodocumento || t.numerodocumento || t.documento || "";
        const cuitLimpio = String(cuitVal).replace(/\D/g, "");
        if (cuitLimpio) {
          if (mapaCuit.has(cuitLimpio)) {
            const existente = mapaCuit.get(cuitLimpio);
            const extDenom = existente.denominacion || existente.Denominacion || "";
            const newDenom = t.denominacion || t.Denominacion || "";
            if (!extDenom && newDenom) {
              mapaCuit.set(cuitLimpio, t);
            }
          } else {
            mapaCuit.set(cuitLimpio, t);
          }
        } else {
          mapaCuit.set(`no-cuit-${t.tercerorelacionadoid || Math.random()}`, t);
        }
      });

      return Array.from(mapaCuit.values());
    },
    enabled: !!socioIdTarget && isOpen,
    staleTime: 1000 * 60 * 5,
  });

  if (!solicitud) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title=""
      maxWidth="600px"
      footer={
        <div className={styles.footer}>
          <span className={styles.footerHint}>
            {solicitud.fecha ? `Operación del ${solicitud.fecha}` : ""}
          </span>
          {revision ? (
            <div className={styles.footerAcciones}>
              <Button variant="peligro" onClick={revision.onRechazar} disabled={revision.decidiendo}>
                Rechazar
              </Button>
              <Button variant="primario" onClick={revision.onConfirmar} disabled={revision.decidiendo}>
                Confirmar solicitud
              </Button>
            </div>
          ) : (
            <Button variant="primario" className={styles.btnClose} onClick={onClose}>
              Cerrar
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.container}>
        {/* ── HERO ─────────────────────────────────────────────────────── */}
        <div className={`${styles.hero} ${esRechazada ? styles.heroRechazada : ""}`}>
          <div className={styles.heroTop}>
            <div className={styles.metaRow}>
              <span className={styles.tagSolicitud}>Solicitud</span>
              <span className={styles.tagId}>
                {solicitud.id ? `N° ${solicitud.id}` : "N/A"}
              </span>
            </div>
            <span className={`${styles.estadoBadge} ${estado.color}`}>
              {estado.label}
            </span>
          </div>

          <h2 className={styles.empresaNombre}>
            {cargandoSocio ? <Skeleton width="14rem" height="1.35rem" /> : nombreFinal}
          </h2>
          <p className={styles.empresaCuit}>
            CUIT {solicitud.cuit || "No disponible"}
          </p>

          <div className={styles.metrics}>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>
                <FiFileText size={12} />
                Producto
              </div>
              <div className={styles.metricValue}>{tipoLabel}</div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>
                <FiDollarSign size={12} />
                Monto
              </div>
              <div
                className={`${styles.metricValue} ${styles.metricHighlight}`}
              >
                {solicitud.moneda || "$"} {solicitud.monto || "0"}
              </div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>
                <FiCalendar size={12} />
                Fecha
              </div>
              <div className={styles.metricValue}>{solicitud.fecha || "-"}</div>
            </div>
          </div>

          {/* Alerta de rechazo: solo aplica a un rechazo real del admin (no
              a una cancelación del propio socio), y solo muestra un motivo
              si efectivamente se registró uno (TipoLimiteSocio.Observaciones)
              - nunca un texto inventado. */}
          {esRechazada && (
            <div className={styles.alertBox}>
              <span className={styles.alertTitle}>
                <FiAlertCircle size={12} />
                Motivo del rechazo
              </span>
              <ul className={styles.alertList}>
                {solicitud.raw?.observaciones ? (
                  <li>{solicitud.raw.observaciones}</li>
                ) : (
                  <li className={styles.emptyText}>
                    No se registró un motivo específico.
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>
              <FiActivity size={12} />
              Estado de tu solicitud
            </span>
          </div>
          <div className={styles.estadoBloque}>
            <EstadoSolicitudPasos estado={estadoValue} fecha={solicitud.fecha} orientacion="vertical" />
            {porConfirmar && (
              <div className={styles.revision}>
                <span className={styles.revisionIcono} aria-hidden="true">
                  <FiUserCheck size={14} />
                </span>
                <div>
                  <p className={styles.estadoSgrTitulo}>
                    {revision ? "Necesita tu confirmación" : ESTADO_TEXTO_POR_CONFIRMAR}
                  </p>
                  <p className={styles.estadoSgrTexto}>
                    {revision
                      ? "La cargó tu asesor por la empresa. Revisá la línea y el monto: si la confirmás, pasa a evaluación de BIND Garantías; si la rechazás, se cancela."
                      : "La cargó el asesor. Pasa a evaluación de BIND Garantías cuando un usuario de la empresa la confirme."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── ACCIONISTAS / FIADORES ────────────────────────────────────── */}
        <div className={styles.section}>
          <button
            type="button"
            className={`${styles.sectionHeader} ${styles.sectionToggle}`}
            onClick={() => setAccionistasAbiertos((abierto) => !abierto)}
            aria-expanded={accionistasAbiertos}
            aria-controls="detalle-solicitud-accionistas"
          >
            <span className={styles.sectionTitle}>
              <FiUsers size={12} />
              Accionistas / Fiadores
            </span>
            <span className={styles.countPill}>
              {cargandoAccionistas ? (
                <Skeleton width="4.5rem" height="0.7rem" />
              ) : (
                `${accionistas.length} persona${accionistas.length !== 1 ? "s" : ""}`
              )}
              <FiChevronDown
                size={14}
                className={`${styles.toggleIcono} ${accionistasAbiertos ? styles.toggleIconoAbierto : ""}`}
                aria-hidden="true"
              />
            </span>
          </button>

          {accionistasAbiertos && (
            <div id="detalle-solicitud-accionistas" className={styles.fiadoresGrid}>
              {cargandoAccionistas ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className={styles.fiadorCard} aria-busy="true">
                    <Skeleton width="2rem" height="2rem" radius="0.5625rem" />
                    <div className={styles.fiadorInfo}>
                      <Skeleton width="70%" height="0.85rem" />
                      <Skeleton width="50%" height="0.5rem" radius="pill" style={{ marginTop: "0.45rem" }} />
                    </div>
                  </div>
                ))
              ) : accionistas.length > 0 ? (
                accionistas.map((accionista, i) => {
                  const nombre =
                    accionista.razonsocial ||
                    accionista.denominacion ||
                    accionista.nombre ||
                    accionista.RazonSocial ||
                    accionista.Denominacion ||
                    accionista.Nombre ||
                    "Sin nombre";

                  const iniciales = nombre
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0].toUpperCase())
                    .join("");

                  const participacion = Number(accionista.participacion) || 0;
                  const esFiador = !!accionista.esFiador;

                  return (
                    <div key={accionista.cuit || accionista.nombre || "accionista-" + i} className={styles.fiadorCard}>
                      <div className={styles.fiadorAvatar}>{iniciales}</div>
                      <div className={styles.fiadorInfo}>
                        <p className={styles.fiadorName}>{nombre}</p>
                        {esFiador ? (
                          <div className={styles.fiadorPart}>
                            <span>Fiador</span>
                          </div>
                        ) : (
                          <div className={styles.fiadorPart}>
                            <div className={styles.partBar}>
                              <div
                                className={styles.partFill}
                                style={{
                                  width: `${Math.min(participacion, 100)}%`,
                                }}
                              />
                            </div>
                            <span>{participacion}%</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className={styles.emptyText}>
                  No se encontraron accionistas ni fiadores vinculados a esta empresa.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

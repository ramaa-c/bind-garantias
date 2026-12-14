import React from "react";
import { FiTag } from "react-icons/fi";
import styles from "./CadenaHeaderCard.module.css";
import { Tarjeta } from "../../../ui/Tarjeta/Tarjeta";
import { colorCategoria } from "../../../../utils/empresaAvatar";

export const CadenaHeaderCard = ({
  denominacion,
  logo,
  referencia,
  cadenavalorid,
  cuittercero,
  avatarColor,
  compacta = false,
  extra,
}) => {
  const getLogoSrc = (logoData) => {
    if (!logoData) return "";
    if (logoData.startsWith("data:") || logoData.startsWith("http"))
      return logoData;
    return `data:image/png;base64,${logoData}`;
  };

  const logoSrc = getLogoSrc(logo);

  const getInitials = (name) => {
    if (!name) return "CV";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  };

  const getAvatarColor = (name) => (name ? colorCategoria(name) : "var(--color-acento)");

  if (compacta) {
    return (
      <div className={styles.ficha}>
        <span className={styles.fichaAvatar} aria-hidden="true">
          {logoSrc ? <img src={logoSrc} alt="" className={styles.fichaLogo} /> : getInitials(denominacion)}
        </span>
        <span className={styles.fichaTextos}>
          <strong className={styles.fichaNombre} title={denominacion}>{denominacion || "Cadena de Valor"}</strong>
          <span className={styles.fichaDetalle}>
            {[cadenavalorid && `ID ${cadenavalorid}`, referencia && `Ref. ${referencia}`, cuittercero && `CUIT ${cuittercero}`]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        {extra}
      </div>
    );
  }

  return (
    <Tarjeta padding="md" className={styles.headerCard}>
      <div className={styles.logoContainer}>
        {logoSrc ? (
          <img
            src={logoSrc}
            alt={`${denominacion} Logo`}
            className={styles.logoImage}
          />
        ) : (
          <div
            className={styles.avatarPlaceholder}
            style={{
              backgroundColor: avatarColor || getAvatarColor(denominacion),
            }}
          >
            {getInitials(denominacion)}
          </div>
        )}
      </div>
      <div className={styles.infoContainer}>
        <div className={styles.metaRow}>
          <span className={styles.idBadge}>ID: #{cadenavalorid}</span>
          {referencia && (
            <span className={styles.refBadge}>
              <FiTag className={styles.badgeIcon} /> {referencia}
            </span>
          )}
        </div>
        <h3 className={styles.title}>{denominacion || "Cadena de Valor"}</h3>
        {cuittercero && <p className={styles.cuitText}>CUIT: {cuittercero}</p>}
      </div>
    </Tarjeta>
  );
};

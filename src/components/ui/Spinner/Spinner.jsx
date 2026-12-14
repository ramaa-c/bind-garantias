import React from "react";
import styles from "./Spinner.module.css";

const PETALOS = [
  "24.188 28.618 18.833 19.216 24.188 9.814 29.54 19.216 24.188 28.618",
  "29.569 33.999 38.97 28.644 48.373 33.999 38.97 39.352 29.569 33.999",
  "27.992 37.803 38.424 40.666 41.286 51.101 30.853 48.239 27.992 37.803",
  "24.188 39.382 29.54 48.784 24.188 58.186 18.833 48.784 24.188 39.382",
  "20.381 37.803 17.521 48.239 7.083 51.101 9.945 40.666 20.381 37.803",
  "18.805 33.999 9.401 39.352 0 33.999 9.401 28.644 18.805 33.999",
  "20.381 30.193 9.945 27.331 7.083 16.899 17.521 19.76 20.381 30.193",
  "27.992 30.193 30.853 19.76 41.286 16.899 38.424 27.331 27.992 30.193"
];

export function Spinner({
  tamano = 48,
  center = false,
  color,
  className = "",
  style
}) {
  if (typeof tamano === "string") {
    return (
      <span
        className={[styles.aro, styles[`aro_${tamano}`], className].filter(Boolean).join(" ")}
        style={{ color: color || "var(--color-acento-texto)", ...style }}
        aria-hidden="true"
      />
    );
  }

  const clases = [center ? styles.centro : "", className].filter(Boolean).join(" ");

  return (
    <div className={clases || undefined} style={style}>
      <svg
        viewBox="0 0 48 68"
        className={styles.svg}
        style={{ width: tamano, height: tamano, color: color || "var(--color-acento)" }}
        aria-hidden="true"
      >
        {PETALOS.map((puntos) => (
          <g key={puntos} className={styles.petalo}>
            <polygon points={puntos} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export default Spinner;

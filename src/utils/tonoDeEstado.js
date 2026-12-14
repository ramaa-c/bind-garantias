import {
  ESTADO_INICIAL,
  ESTADO_PENDIENTE,
  ESTADO_APROBADA,
  ESTADO_CANCELADA,
  ESTADO_VENCIDA,
  ESTADO_RECHAZADA,
} from "./estadoLimiteSocio";

export const TONOS = ["neutro", "acento", "exito", "advertencia", "error", "info"];

export const ESTADO_CDA_SUPERADO = 3;
export const ESTADO_CDA_NO_SUPERADO = 2;

const TONO_POR_ID = {
  solicitud: {
    [ESTADO_INICIAL]: "info",
    [ESTADO_PENDIENTE]: "advertencia",
    [ESTADO_APROBADA]: "exito",
    [ESTADO_CANCELADA]: "neutro",
    [ESTADO_VENCIDA]: "neutro",
    [ESTADO_RECHAZADA]: "error",
  },
  cda: {
    [ESTADO_CDA_SUPERADO]: "exito",
    [ESTADO_CDA_NO_SUPERADO]: "error",
  },
};

const TONO_POR_TEXTO = [
  ["no super", "error"],
  ["aprob", "exito"],
  ["superado", "exito"],
  ["rechaz", "error"],
  ["bloque", "error"],
  ["cancel", "neutro"],
  ["venc", "neutro"],
  ["confirmaci", "info"],
  ["pend", "advertencia"],
  ["revisi", "advertencia"],
];

export const tonoDeEstado = (dominio, id, texto) => {
  const porId = TONO_POR_ID[dominio]?.[Number(id)];
  if (porId) return porId;
  const t = String(texto || "").toLowerCase();
  const coincidencia = TONO_POR_TEXTO.find(([clave]) => t.includes(clave));
  return coincidencia ? coincidencia[1] : "neutro";
};

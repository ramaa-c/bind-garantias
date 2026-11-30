import { RELACIONES_TERCEROS_BASE } from "../../../../constants/tiposRelacionSocio";
import { IDS_DOCUMENTO_SIEMPRE_ACTIVOS } from "../../../../constants/tiposDocumentoArchivo";
import { TABS_TIPO_PERSONA } from "../../../../utils/relacionesTercerosUtils";

export const NO_SE_PIDE = 0;
export const OBLIGATORIO = 1;
export const OPCIONAL = 2;

export const OPCIONES_REQUISITO = [
  { valor: NO_SE_PIDE, texto: "No mostrar", corto: "No", clase: "valorNo" },
  { valor: OPCIONAL, texto: "Opcional", corto: "Opc.", clase: "valorOpcional" },
  { valor: OBLIGATORIO, texto: "Obligatorio", corto: "Oblig.", clase: "valorObligatorio" },
];

export const textoDeValor = (valor) =>
  OPCIONES_REQUISITO.find((o) => o.valor === valor)?.texto ?? "No mostrar";

// Un clic en la celda avanza: no se pide → opcional → obligatorio → no se pide.
export const siguienteValor = (valor) =>
  valor === NO_SE_PIDE ? OPCIONAL : valor === OPCIONAL ? OBLIGATORIO : NO_SE_PIDE;

export const etiquetaTipo = (tipo) => TABS_TIPO_PERSONA.find((t) => t.id === tipo)?.label || tipo;

const ID_POR_CLAVE_RELACION = Object.fromEntries(
  RELACIONES_TERCEROS_BASE.map((r) => [r.clave, r.tipoRelacionSocioId]),
);

// Las relaciones base tienen clave propia; las agregadas usan su ID como
// clave. "usuarios" no es una relación del catálogo: no tiene ID.
export const idDeRelacion = (clave) => ID_POR_CLAVE_RELACION[clave] ?? (Number(clave) || null);

export const ordenDocumentoPersona = (a, b) => {
  const pa = IDS_DOCUMENTO_SIEMPRE_ACTIVOS.indexOf(a.id);
  const pb = IDS_DOCUMENTO_SIEMPRE_ACTIVOS.indexOf(b.id);
  return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb) || a.id - b.id;
};

export const normalizarDocumentosActivos = (data) =>
  (Array.isArray(data) ? data : data?.list || data?.items || data?.data || [])
    .map((item) => ({
      id: Number(item?.tipodocumentoarchivoid ?? item?.TipoDocumentoArchivoID),
      descripcion: String(item?.descripcion ?? item?.Descripcion ?? "").trim(),
    }))
    .filter((item) => item.id > 0);

const GRUPOS = ["documentos", "relaciones"];

/** Cambios de la parametrización de la cadena: [{ tipo, grupo, clave }]. */
export const cambiosDeCadena = (local, guardado) => {
  if (!local || !guardado) return [];
  return TABS_TIPO_PERSONA.flatMap(({ id: tipo }) =>
    GRUPOS.flatMap((grupo) => {
      const a = local[tipo]?.[grupo] || {};
      const g = guardado[tipo]?.[grupo] || {};
      return Object.keys({ ...a, ...g })
        .filter((clave) => (a[clave] ?? 0) !== (g[clave] ?? 0))
        .map((clave) => ({ tipo, grupo, clave }));
    }),
  );
};

/** Cambios de los documentos de terceros: [{ relacionId, documentoId }]. */
export const cambiosDeTerceros = (local, guardado) => {
  if (!local || !guardado) return [];
  return Object.keys({ ...local, ...guardado }).flatMap((relacionId) => {
    const a = local[relacionId] || {};
    const g = guardado[relacionId] || {};
    return Object.keys({ ...a, ...g })
      .filter((documentoId) => (a[documentoId] ?? 0) !== (g[documentoId] ?? 0))
      .map((documentoId) => ({ relacionId: Number(relacionId), documentoId: Number(documentoId) }));
  });
};

export const resumenPedidos = (valores) => {
  const lista = Object.values(valores || {});
  const obligatorios = lista.filter((v) => v === OBLIGATORIO).length;
  const opcionales = lista.filter((v) => v === OPCIONAL).length;
  const partes = [];
  if (obligatorios) partes.push(`${obligatorios} obligatorio${obligatorios === 1 ? "" : "s"}`);
  if (opcionales) partes.push(`${opcionales} opcional${opcionales === 1 ? "" : "es"}`);
  return partes.join(" · ") || "Ninguno";
};

/** "2 en S.A. · 1 en Física" */
export const detallePorTipo = (cambios) => {
  const porTipo = cambios.reduce((acc, c) => ({ ...acc, [c.tipo]: (acc[c.tipo] || 0) + 1 }), {});
  return TABS_TIPO_PERSONA.filter((t) => porTipo[t.id])
    .map((t) => `${porTipo[t.id]} en ${t.label}`)
    .join(" · ");
};

export const copiar = (obj) => JSON.parse(JSON.stringify(obj ?? {}));

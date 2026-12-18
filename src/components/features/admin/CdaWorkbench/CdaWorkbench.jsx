import React, { useState, useRef, useMemo, useEffect, useId } from "react";
import { toast } from "sonner";
import { useCrearCda, useActualizarCda, useProbarCda } from "../../../../hooks/useCda";
import { useUsuarioWebIdActual } from "../../../../hooks/useUsuario";
import { INTEGRACIONES_MOCKS, SGRPLUS_FUNCIONES } from "../../../../utils/integracionesMocks";
import { Button } from "../../../ui/Button/Button";
import { Skeleton } from "../../../ui/Skeleton/Skeleton";
import { InputSimple } from "../../../ui/InputSimple/InputSimple";
import { SelectSimple } from "../../../ui/SelectSimple/SelectSimple";
import { ReglaAsistente } from "../ReglaAsistente/ReglaAsistente";
import { OPERADORES_POR_TIPO, tieneValoresSugeridos } from "../../../../utils/reglaAsistente";
import { ConfirmacionModal } from "../../../ui/ConfirmacionModal/ConfirmacionModal";
import { FiAlertCircle, FiCheck, FiChevronDown, FiChevronUp, FiArrowLeft, FiDatabase, FiLink, FiPlayCircle, FiTrash2, FiX } from "react-icons/fi";
import styles from "./CdaWorkbench.module.css";
import { Badge } from "../../../ui/Badge/Badge";
import { PuntoEstado } from "../../../ui/PuntoEstado/PuntoEstado";
import { CampoBusqueda } from "../../../ui/CampoBusqueda/CampoBusqueda";
import { BotonCerrar } from "../../../ui/BotonIcono/BotonIcono";
import { Switch } from "../../../ui/Switch/Switch";
import { InfoTooltip } from "../../../ui/InfoTooltip/InfoTooltip";
import { BloqueSoloLectura } from "../../../ui/BloqueSoloLectura/BloqueSoloLectura";
import { ConPermiso } from "../../../guards/ConPermiso/ConPermiso";
import { TAREAS, HABILITADO } from "../../../../seguridad/permisos";
import { usePermisos } from "../../../../hooks/useSeguridad";

// Prefijos para cada integración según el formato esperado por el backend
const INTEGRACION_PREFIXES = {
  ARCA: "afip.",
  CASFOG: "casfog.",
  LUFE: "lufe.",
  NOSIS: "nosis.",
  SGRPLUS: "sgrplus."
};

// Estrategias de casing (mayúsculas/minúsculas) requeridas por cada integración
const INTEGRACION_CASING_STRATEGY = {
  ARCA: "UPPERCASE",   // ARCA (AFIP) requiere mayúsculas
  LUFE: "PRESERVE",    // LUFE requiere conservar el formato exacto del JSON
  NOSIS: "PRESERVE",   // NOSIS requiere conservar el formato exacto del JSON
  CASFOG: "PRESERVE",
  SGRPLUS: "PRESERVE"
};

// El motor de CDAs espera valores numéricos y fechas (YYYY-MM-DD) sin
// comillas; el texto va entre comillas simples. Ojo: esto se decide por el
// TIPO REAL del campo elegido, no por si el valor tipeado "parece" un
// número — un campo de texto (ej. CodPostal) puede tener contenido
// numérico ("5710") y el motor lo rompe igual si se lo manda sin comillas
// (confirmado en vivo). Ver esCampoNumericoActual/valorDebeIrSinComillas
// dentro del componente, que sí conocen el tipo real del campo.
const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const INTEGRACIONES = [
  { valor: "ARCA", etiqueta: "ARCA" },
  { valor: "NOSIS", etiqueta: "Nosis" },
  { valor: "LUFE", etiqueta: "LUFE" },
  { valor: "CASFOG", etiqueta: "CASFOG" },
  { valor: "SGRPLUS", etiqueta: "SGR+" },
];

const OPERADOR_EN_TEXTO = {
  "=": "es igual a",
  ">": "es mayor a",
  "<": "es menor a",
  ">=": "es mayor o igual a",
  "<=": "es menor o igual a",
  "<>": "es distinto de",
};

// Interpreta el status HTTP de `cda/execute:test` (ver docs del motor de CDAs)
// para diferenciar con claridad "la expresión está mal escrita" (400/500) de
// "la expresión es válida pero da falso" (406), y no perder esa distinción
// bajo un genérico "ERROR".
const getResultadoPrueba = (status) => {
  switch (status) {
    case 202:
      return {
        tono: "exito",
        label: "202 · VERDADERO",
        descripcion: "El criterio es válido y la condición se cumple para el CUIT ingresado.",
      };
    case 406:
      return {
        tono: "advertencia",
        label: "406 · FALSO",
        descripcion: "El criterio es válido, pero la condición no se cumple (da falso) para el CUIT ingresado.",
      };
    case 400:
      return {
        tono: "error",
        label: "400 · CDA INEXISTENTE",
        descripcion: "El backend no encuentra este criterio. Puede que la expresión no se haya guardado o esté mal referenciada.",
      };
    case 409:
      return {
        tono: "error",
        label: "409 · DATO FALTANTE",
        descripcion: "Falta un dato necesario para evaluar la expresión (revisá que el campo exista para este CUIT).",
      };
    case 500:
      return {
        tono: "error",
        label: "500 · EXPRESIÓN INVÁLIDA",
        descripcion: "La expresión tiene un error de sintaxis o formato. Esto no significa que dé falso: hay que corregir cómo está escrita.",
      };
    case "network":
      return {
        tono: "error",
        label: "SIN CONEXIÓN",
        descripcion: "No se pudo contactar al servidor para ejecutar la prueba.",
      };
    default:
      return {
        tono: "error",
        label: `${status} · ERROR`,
        descripcion: "Ocurrió un error inesperado al ejecutar la prueba.",
      };
  }
};

const applyCasingStrategy = (val, integrationName) => {
  if (!val) return val;
  const strategy = INTEGRACION_CASING_STRATEGY[integrationName] || "PRESERVE";
  if (strategy === "UPPERCASE") {
    return val.toUpperCase();
  }
  if (strategy === "LOWERCASE") {
    return val.toLowerCase();
  }
  return val;
};

const buscarClavesEnJson = (data, termino) => {
  const term = termino.trim().toLowerCase();
  if (!term || data === null || typeof data !== "object") return [];
  const encontradas = [];
  const recorrer = (nodo, parentKey) => {
    if (nodo === null || typeof nodo !== "object") return;
    const esArray = Array.isArray(nodo);
    Object.keys(nodo).forEach((key) => {
      const path = parentKey ? (esArray ? `${parentKey}[${key}]` : `${parentKey}.${key}`) : key;
      if (!esArray && key.toLowerCase().includes(term)) encontradas.push(path);
      recorrer(nodo[key], path);
    });
  };
  recorrer(data, "");
  return encontradas;
};

// Componente recursivo para renderizar el JSON de forma interactiva
const JsonViewer = ({ data, parentKey = "", onSelectField, coincidencias, pathActivo }) => {
  if (data === null) {
    return <span className={styles.jsonValueNull}>null</span>;
  }

  if (typeof data !== "object") {
    const isNumber = typeof data === "number";
    const isString = typeof data === "string";
    const valueClass = isNumber
      ? styles.jsonValueNumber
      : typeof data === "boolean"
        ? styles.jsonValueBoolean
        : styles.jsonValueString;

    // En vez del valor de ejemplo del mock (que confunde: "string" o "0" no
    // dicen nada del campo real), mostramos el TIPO — es lo único que importa
    // para armar bien la expresión (con o sin comillas, ver
    // esCampoNumericoActual/valorDebeIrSinComillas).
    const displayText = isNumber ? "NUMÉRICO" : isString ? "CADENA" : String(data);

    return (
      <span
        className={`${valueClass} ${styles.jsonFieldHover}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelectField(parentKey);
        }}
        title={`Seleccionar campo: ${parentKey}`}
      >
        {displayText}
      </span>
    );
  }

  const isArray = Array.isArray(data);
  const keys = Object.keys(data);

  return (
    <span>
      {isArray ? "[" : "{"}
      <div className={styles.jsonNode}>
        {keys.map((key, index) => {
          const currentPath = parentKey ? (isArray ? `${parentKey}[${key}]` : `${parentKey}.${key}`) : key;
          const isLast = index === keys.length - 1;
          const isValArray = Array.isArray(data[key]);
          const esCoincidencia = !isArray && coincidencias?.has(currentPath);
          const esActivo = esCoincidencia && currentPath === pathActivo;

          return (
            <div key={key}>
              {!isArray && (
                <>
                  <span
                    className={`${styles.jsonKey} ${styles.jsonFieldHover} ${esCoincidencia ? styles.jsonMatch : ""} ${esActivo ? styles.jsonMatchActive : ""}`}
                    data-json-activo={esActivo ? "true" : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      // Si el valor es un array, sugerimos la propiedad .Count
                      const path = isValArray ? `${currentPath}.Count` : currentPath;
                      onSelectField(path);
                    }}
                    title={`Seleccionar campo: ${isValArray ? `${currentPath}.Count` : currentPath}`}
                  >
                    "{key}"
                  </span>
                  <span>: </span>
                </>
              )}
              <JsonViewer
                data={data[key]}
                parentKey={currentPath}
                onSelectField={onSelectField}
                coincidencias={coincidencias}
                pathActivo={pathActivo}
              />
              {!isLast && ","}
            </div>
          );
        })}
      </div>
      {isArray ? "]" : "}"}
    </span>
  );
};

// Selector de variables de NOSIS: en vez de navegar el JSON crudo, se arma la
// expresión (nosis.<Nombre>) a partir del mismo listado de variables que devuelve
// la integración, para que siempre coincida con el nombre que espera el backend.
const NosisVariablePicker = ({ variables, searchTerm, onSearchChange, selectedExpresion, onSelect }) => {
  const term = searchTerm.trim().toLowerCase();
  const filtradas = term
    ? variables.filter(
      (v) =>
        String(v.Nombre || "").toLowerCase().includes(term) ||
        String(v.Descripcion || "").toLowerCase().includes(term)
    )
    : variables;

  return (
    <div className={styles.nosisPickerContainer}>
      <input
        type="text"
        placeholder="Buscar variable por nombre o descripción..."
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        className={styles.nosisSearchInput}
      />
      <div className={styles.nosisVarListScroll}>
        {filtradas.length === 0 ? (
          <div className={styles.nosisVarEmpty}>No se encontraron variables.</div>
        ) : (
          filtradas.map((v) => {
            const activa = selectedExpresion.trim() === `nosis.${v.Nombre}`;
            return (
              <div
                key={v.Nombre}
                className={`${styles.nosisVarRow} ${activa ? styles.nosisVarRowActive : ""}`}
                onClick={() => onSelect(v.Nombre)}
                title={`Usar nosis.${v.Nombre} en la expresión`}
              >
                <div className={styles.nosisVarHead}>
                  <span className={styles.nosisVarName}>nosis.{v.Nombre}</span>
                  {v.Tipo && <span className={styles.nosisVarType}>{v.Tipo}</span>}
                </div>
                {v.Descripcion && <span className={styles.nosisVarDesc}>{v.Descripcion}</span>}
                {v.Valor !== undefined && v.Valor !== null && (
                  <span className={styles.nosisVarExample}>Ejemplo: {String(v.Valor)}</span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const expresionSgrPlus = (f) => `sgrplus.${f.nombre}(${f.origen.toLowerCase()})`;

const SgrPlusFuncionPicker = ({ selectedExpresion, onSelect }) => (
  <div className={styles.nosisPickerContainer}>
    <div className={styles.nosisVarListScroll}>
      {SGRPLUS_FUNCIONES.map((f) => {
        const activa = selectedExpresion.trim() === expresionSgrPlus(f);
        return (
          <div
            key={f.nombre}
            className={`${styles.nosisVarRow} ${activa ? styles.nosisVarRowActive : ""}`}
            onClick={() => onSelect(expresionSgrPlus(f))}
            title={`Usar ${expresionSgrPlus(f)} en la expresión`}
          >
            <div className={styles.nosisVarHead}>
              <span className={styles.nosisVarName}>{expresionSgrPlus(f)}</span>
              <span className={styles.nosisVarType}>{f.origen}</span>
            </div>
            <span className={styles.nosisVarDesc}>{f.descripcion}</span>
          </div>
        );
      })}
    </div>
  </div>
);

export const ToggleOptionRow = ({ label, description, checked, onToggle, disabled }) => {
  const id = useId();

  return (
    <div className={styles.toggleOptionRow}>
      <Switch id={id} checked={checked} onChange={onToggle} disabled={disabled} tamano="sm" />
      <label htmlFor={id} className={styles.toggleOptionLabel} title={label}>{label}</label>
      <InfoTooltip texto={description} label={`Más información: ${label}`} placement="top" />
    </div>
  );
};

const getCdaProp = (c, propName) => {
  if (!c) return "";
  const pascal = propName.charAt(0).toUpperCase() + propName.slice(1);
  const val = c[propName] !== undefined ? c[propName] : c[pascal];
  return val !== undefined && val !== null ? val : "";
};

const getCdaId = (c) => {
  if (!c) return undefined;
  return c.cdaid !== undefined ? c.cdaid : (c.CdaId !== undefined ? c.CdaId : c.CdaID);
};

const detectarIntegracion = (expr) => {
  const e = (expr || "").toLowerCase();
  const found = Object.entries(INTEGRACION_PREFIXES).find(([, prefix]) => e.startsWith(prefix.toLowerCase()));
  return found ? found[0] : "";
};

// Workbench de alta/edición de un Criterio de Aceptación (CDA): 3 columnas
// (fuente de datos → definir regla → probar y publicar). Usado por
// CdaFormPage.jsx (único lugar donde se crean/editan CDAs - LineasCda.jsx y
// CadenasCda.jsx solo vinculan CDAs ya existentes a una cadena) para poder
// aislar los bugs de motor de CDAs ya resueltos acá (casing por integración,
// comillas según tipo de campo, NOSIS numérico) en un solo componente.
//
// El guardado real (POST/PUT del CDA + cualquier vinculación posterior) NO
// vive acá: `onGuardar(payloadCda, { esEdicion })` lo hace el caller
// (CdaFormPage.jsx vincula a cadenas existentes / propaga valores, por
// pantalla elegida). Debe devolver true si guardó con éxito (y mostrar sus
// propios toasts/errores); el workbench solo orquesta la prueba previa, el
// modal de confirmación y el estado de carga.
const COLUMNAS_CARGANDO = [
  { clase: "colFuente", titulo: "Fuente de Datos", subtitulo: "Elegí la integración y el campo a evaluar", bloques: ["3.1rem", "16rem"] },
  { clase: "colRegla", titulo: "Definí la Regla", subtitulo: "Condición, mensaje y datos del criterio", bloques: ["3.1rem", "3rem", "3rem", "3.25rem", "3.1rem"] },
  { clase: "colAcciones", titulo: "Probá y Vinculá", subtitulo: "Prueba en vivo y pantallas donde se aplica", bloques: ["9rem", "14rem"] },
];

export function CdaWorkbench({
  cdaEditando = null,
  onCancel,
  onGuardar,
  onEliminar,
  isEliminando = false,
  titulo,
  subtitulo,
  submitLabel,
  extraToggleOptions,
  cargando = false,
}) {
  const { permiso, pantalla } = usePermisos();
  const { soloLectura } = pantalla(TAREAS.CdaForm);
  const puedeGuardar = permiso(TAREAS.CdaForm, "btnGuardar") === HABILITADO;
  const { mutateAsync: crearCdaBase } = useCrearCda();
  const { mutateAsync: actualizarCdaBase } = useActualizarCda();
  const { mutateAsync: probarCda, isPending: isTesting } = useProbarCda();
  const usuarioWebId = useUsuarioWebIdActual();

  const esEdicion = !!cdaEditando;

  const [integracion, setIntegracion] = useState(() => detectarIntegracion(getCdaProp(cdaEditando, "expresion")));
  const [nosisSearchTerm, setNosisSearchTerm] = useState("");
  const [busquedaJson, setBusquedaJson] = useState("");
  const [indiceCoincidencia, setIndiceCoincidencia] = useState(0);
  const jsonContainerRef = useRef(null);

  const [descripcion, setDescripcion] = useState(() => getCdaProp(cdaEditando, "descripcion") || "");
  const [expresion, setExpresion] = useState(() => getCdaProp(cdaEditando, "expresion") || "");
  const [simbolocomparacion, setSimbolocomparacion] = useState(() => getCdaProp(cdaEditando, "simbolocomparacion") || ">");
  const [valorcomparacion, setValorcomparacion] = useState(() => String(getCdaProp(cdaEditando, "valorcomparacion") ?? ""));
  // Ojo: getCdaProp(null, ...) devuelve "" (ver su implementación), así que
  // sin el guard de cdaEditando esto quedaba en true también al CREAR (nada
  // tipeado todavía "parece" vacío) y el checkbox arrancaba tildado por
  // error. Solo tiene sentido inferirlo de lo guardado cuando SÍ hay un CDA
  // real que editar.
  const [comparaPorVacio, setComparaPorVacio] = useState(
    () => !!cdaEditando && String(getCdaProp(cdaEditando, "valorcomparacion") ?? "").trim() === ""
  );
  const [mensajerechazo, setMensajerechazo] = useState(() => getCdaProp(cdaEditando, "mensajerechazo") || "");
  const [vinculadefaultcv, setVinculadefaultcv] = useState(() => {
    const defaultCv = String(getCdaProp(cdaEditando, "vinculadefaultcv"));
    return defaultCv === "" ? true : (defaultCv === "1" || defaultCv.toUpperCase() === "S");
  });
  const [validationError, setValidationError] = useState("");
  const [intentoEnviar, setIntentoEnviar] = useState(false);
  const [expresionLog, setExpresionLog] = useState(() => {
    const exprLog = getCdaProp(cdaEditando, "expresionlog") || "";
    const expr = getCdaProp(cdaEditando, "expresion") || "";
    return exprLog || expr;
  });
  const [userEditedExpresionLog, setUserEditedExpresionLog] = useState(() => {
    const exprLog = getCdaProp(cdaEditando, "expresionlog") || "";
    const expr = getCdaProp(cdaEditando, "expresion") || "";
    return !!exprLog && exprLog !== expr;
  });
  const [mostrarExpresionLog, setMostrarExpresionLog] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isGuardando, setIsGuardando] = useState(false);

  const [testCuit, setTestCuit] = useState("");
  const [testResultRaw, setTestResultRaw] = useState(null);

  const valoresFormulario = JSON.stringify([
    descripcion,
    expresion,
    simbolocomparacion,
    valorcomparacion,
    comparaPorVacio,
    mensajerechazo,
    vinculadefaultcv,
    expresionLog,
  ]);
  const [valoresIniciales] = useState(valoresFormulario);
  const hayCambios = valoresFormulario !== valoresIniciales;

  const esSgrPlus = integracion === "SGRPLUS";
  const currentJsonData = integracion ? INTEGRACIONES_MOCKS[integracion] : null;
  const rutasCoincidentes = useMemo(
    () => buscarClavesEnJson(currentJsonData, busquedaJson),
    [currentJsonData, busquedaJson]
  );
  const setCoincidencias = useMemo(() => new Set(rutasCoincidentes), [rutasCoincidentes]);
  const indiceValido = rutasCoincidentes.length ? Math.min(indiceCoincidencia, rutasCoincidentes.length - 1) : 0;
  const pathActivo = rutasCoincidentes[indiceValido];

  useEffect(() => {
    if (!pathActivo) return;
    const contenedor = jsonContainerRef.current;
    const activo = contenedor?.querySelector('[data-json-activo="true"]');
    if (!contenedor || !activo) return;
    const cajaContenedor = contenedor.getBoundingClientRect();
    const cajaActivo = activo.getBoundingClientRect();
    const destino =
      contenedor.scrollTop +
      (cajaActivo.top - cajaContenedor.top) -
      (contenedor.clientHeight - cajaActivo.height) / 2;
    contenedor.scrollTo({ top: Math.max(0, destino), behavior: "smooth" });
  }, [pathActivo, indiceValido]);

  const irACoincidencia = (delta) => {
    if (!rutasCoincidentes.length) return;
    setIndiceCoincidencia((indiceValido + delta + rutasCoincidentes.length) % rutasCoincidentes.length);
  };

  const nosisVariables = INTEGRACIONES_MOCKS?.NOSIS?.Contenido?.Datos?.Variables || [];

  // El motor de CDAs no maneja bien comparar un campo numérico contra el
  // literal vacío (''): si el campo es un número real explota (500), y si
  // es un texto que numéricamente "parece" un número (ej. NOSIS manda DNI/
  // CUIT como string aunque el contenido sea todo dígitos) da un resultado
  // incorrecto en silencio. Comparar contra 0 en vez de '' funciona igual en
  // ambos casos (confirmado en vivo) — así que si detectamos que el campo
  // elegido es numérico, "Comparar contra vacío" manda "0" en vez de "".
  //
  // Para NOSIS el "Tipo" declarado no alcanza (VI_DNI dice "TEXTO" pero su
  // contenido real es solo dígitos, y ahí rompe igual): si ya se corrió el
  // Laboratorio de Pruebas para este mismo campo, se usa el valor real que
  // devolvió esa prueba en vez de confiar en el ejemplo estático del mock.
  const TIPOS_NOSIS_NUMERICOS = ["ENTERO", "NUMERO", "DECIMAL", "IMPORTE", "MONTO", "DOCUMENTO"];
  const esCampoNumericoActual = () => {
    const path = expresion.trim();
    if (!path) return false;
    if (integracion === "NOSIS") {
      const testeoCoincide = testResultRaw && (expresionLog.trim() || path) === path;
      if (testeoCoincide && testResultRaw.log !== undefined && testResultRaw.log !== "") {
        return !isNaN(testResultRaw.log);
      }
      const nombre = path.replace(/^nosis\./i, "");
      const variable = nosisVariables.find((v) => v.Nombre === nombre);
      if (variable?.Tipo && TIPOS_NOSIS_NUMERICOS.includes(variable.Tipo.toUpperCase())) return true;
      const val = variable?.Valor;
      return val !== undefined && val !== null && val !== "" && !isNaN(val);
    }
    if (/\.count$/i.test(path)) return true;
    return typeof resolverNodoMock(path) === "number";
  };

  const resolverNodoMock = (path, integracionObjetivo = integracion) => {
    const prefix = INTEGRACION_PREFIXES[integracionObjetivo];
    if (!prefix || !INTEGRACIONES_MOCKS[integracionObjetivo]) return undefined;
    const sinPrefijo = path.toLowerCase().startsWith(prefix) ? path.slice(prefix.length) : path;
    const segments = sinPrefijo.replace(/\[\d+\]/g, ".0").split(".").filter(Boolean);
    let node = INTEGRACIONES_MOCKS[integracionObjetivo];
    for (const key of segments) {
      if (node === null || typeof node !== "object") return undefined;
      node = Array.isArray(node) ? node[0] : node[integracionObjetivo === "ARCA" ? key.toLowerCase() : key];
    }
    return node;
  };

  const integracionGuia = integracion || detectarIntegracion(expresion);
  const variableNosisGuia =
    integracionGuia === "NOSIS"
      ? nosisVariables.find((v) => v.Nombre === expresion.trim().replace(/^nosis\./i, ""))
      : undefined;
  const funcionSgrPlusGuia = SGRPLUS_FUNCIONES.find((f) => expresionSgrPlus(f) === expresion.trim());

  const obtenerTipoCampoGuia = () => {
    const path = expresion.trim();
    if (!path) return null;
    if (integracionGuia === "SGRPLUS") return "funcion";
    if (/\.count$/i.test(path)) return "cantidad";
    if (integracionGuia === "NOSIS") {
      if (!variableNosisGuia) return null;
      const tipoNosis = String(variableNosisGuia.Tipo || "").toUpperCase();
      if (tipoNosis === "BOOLEANO") return "booleano";
      if (tipoNosis === "FECHA") return "fecha";
      if (TIPOS_NOSIS_NUMERICOS.includes(tipoNosis) || esCampoNumericoActual()) return "numero";
      return "texto";
    }
    const nodo = resolverNodoMock(path, integracionGuia);
    if (typeof nodo === "number") return "numero";
    if (typeof nodo === "boolean") return "booleano";
    if (typeof nodo === "string") {
      const ultimo = path.split(".").pop() || "";
      return /(^|_)(fecha|desde|hasta|vencimiento)|^ff/i.test(ultimo) ? "fecha" : "texto";
    }
    return null;
  };

  const tipoCampoGuia = obtenerTipoCampoGuia();
  const operadoresPermitidosGuia = tipoCampoGuia ? OPERADORES_POR_TIPO[tipoCampoGuia] : null;
  const mostrarCompararVacio =
    !["booleano", "cantidad", "fecha", "funcion"].includes(tipoCampoGuia) && !tieneValoresSugeridos(expresion);

  useEffect(() => {
    if (operadoresPermitidosGuia && !operadoresPermitidosGuia.includes(simbolocomparacion)) {
      setSimbolocomparacion(operadoresPermitidosGuia[0]);
    }
  }, [operadoresPermitidosGuia, simbolocomparacion]);

  const aplicarSugerenciaRegla = ({ simbolo, valor }) => {
    setSimbolocomparacion(simbolo);
    if (valor !== undefined) {
      setValorcomparacion(valor);
      setComparaPorVacio(false);
    }
  };

  const esCampoBooleanoActual = () => typeof resolverNodoMock(expresion.trim()) === "boolean";

  // Reemplaza al viejo "debeIrSinComillas": las fechas van sin comillas por
  // el formato del valor tipeado (eso no depende del campo), pero para todo
  // lo demás lo que importa es si el CAMPO elegido es numérico de verdad, no
  // si el valor que escribió el admin "parece" un número.
  const valorDebeIrSinComillas = (val) =>
    FECHA_REGEX.test(val) || esCampoNumericoActual() || (esCampoBooleanoActual() && /^(true|false)$/i.test(val));

  // Determina si el valor es numérico o no, para agregarle comillas simples si no las tiene
  const formatValorParaLog = (val) => {
    const trimmed = val.trim();
    if (trimmed === "") return "''";

    let cleanVal = trimmed;
    if (
      (cleanVal.startsWith('"') && cleanVal.endsWith('"')) ||
      (cleanVal.startsWith("'") && cleanVal.endsWith("'"))
    ) {
      cleanVal = cleanVal.slice(1, -1);
    }

    if (cleanVal === "") return "''";

    if (valorDebeIrSinComillas(cleanVal)) {
      return cleanVal;
    }

    const casedCleanVal = applyCasingStrategy(cleanVal, integracion);
    return `'${casedCleanVal}'`;
  };

  const armarExpresionCompleta = (valor) =>
    esSgrPlus
      ? expresion.trim()
      : `${expresion.trim()} ${simbolocomparacion} ${formatValorParaLog(valor)}`;

  const reglaActual = expresion.trim() ? armarExpresionCompleta(valorcomparacion) : "";

  const prefijoIntegracion = INTEGRACION_PREFIXES[integracionGuia] || "";
  const prefijoRegla =
    prefijoIntegracion && reglaActual.toLowerCase().startsWith(prefijoIntegracion)
      ? reglaActual.slice(0, prefijoIntegracion.length)
      : "";
  const campoLegible = variableNosisGuia?.Descripcion || expresion.trim();
  const valorLegible = comparaPorVacio ? "vacío" : valorcomparacion.trim() || "…";
  const fraseRegla = !reglaActual
    ? ""
    : esSgrPlus
      ? funcionSgrPlusGuia?.descripcion || "Aprueba si la función de SGR+ devuelve verdadero."
      : `Aprueba si ${campoLegible} ${OPERADOR_EN_TEXTO[simbolocomparacion] || simbolocomparacion} ${valorLegible}.`;

  const claveTestActual = `${reglaActual}|${expresionLog.trim()}|${testCuit.trim()}|${comparaPorVacio}`;
  const testResult = testResultRaw && testResultRaw.clave === claveTestActual ? testResultRaw : null;
  const setTestResult = (resultado) => setTestResultRaw(resultado && { ...resultado, clave: claveTestActual });

  useEffect(() => {
    setTestResultRaw((previo) => (previo && previo.clave !== claveTestActual ? null : previo));
  }, [claveTestActual]);

  const handleIntegracionChange = (val) => {
    setIntegracion(val);
    setExpresion(""); // reset expression when changing integration
    setExpresionLog("");
    setUserEditedExpresionLog(false);
    setNosisSearchTerm("");
    setBusquedaJson("");
    setIndiceCoincidencia(0);
  };

  const handleSelectField = (fieldPath) => {
    const prefix = INTEGRACION_PREFIXES[integracion] || "";
    const fullPath = `${prefix}${fieldPath}`;
    setExpresion(fullPath);
    if (!userEditedExpresionLog) {
      setExpresionLog(fullPath);
    }
  };

  const handleSelectSgrPlusFuncion = (expresionCompleta) => {
    setExpresion(expresionCompleta);
    if (!userEditedExpresionLog) {
      setExpresionLog(expresionCompleta);
    }
  };

  const handleSelectNosisVariable = (nombre) => {
    const fullPath = `nosis.${nombre}`;
    setExpresion(fullPath);
    if (!userEditedExpresionLog) {
      setExpresionLog(fullPath);
    }
  };

  const sanearValor = (val, integracionActual) => {
    let valorSaneado = comparaPorVacio
      ? (esCampoNumericoActual() ? "0" : "")
      : val.trim();
    if (
      valorSaneado === '""' ||
      valorSaneado === "''" ||
      (valorSaneado.startsWith('"') && valorSaneado.endsWith('"')) ||
      (valorSaneado.startsWith("'") && valorSaneado.endsWith("'"))
    ) {
      if (valorSaneado === '""' || valorSaneado === "''") {
        valorSaneado = "";
      } else {
        valorSaneado = valorSaneado.slice(1, -1);
      }
    }
    if (!valorDebeIrSinComillas(valorSaneado) && valorSaneado !== "") {
      valorSaneado = applyCasingStrategy(valorSaneado, integracionActual);
    }
    return valorSaneado;
  };

  const handleTestExpression = async (e) => {
    e.preventDefault();
    if (!testCuit.trim()) {
      toast.error("Por favor ingresá un CUIT para la prueba.");
      return;
    }
    if (!expresion.trim()) {
      toast.error("La expresión a evaluar está vacía.");
      return;
    }

    setTestResult(null);
    const valorSaneado = sanearValor(valorcomparacion, integracion);
    const fullExpression = armarExpresionCompleta(valorSaneado);

    try {
      const res = await probarCda({
        cuit: testCuit.trim(),
        expresion: fullExpression,
        expresionLog: expresionLog.trim()
      });

      const data = res.data;
      setTestResult({
        status: res.status,
        message: typeof data === "string" ? data : (data?.mensaje || data?.Mensaje || ""),
        log: data?.valor ?? data?.Valor ?? ""
      });
    } catch (err) {
      console.error(err);
      setTestResult({
        status: "network",
        message: "Error de red o servidor al ejecutar la prueba. Verificá tu conexión (VPN)."
      });
    }
  };

  const errorDescripcion = intentoEnviar && !descripcion.trim();
  const errorExpresion = intentoEnviar && !expresion.trim();
  const errorValor = intentoEnviar && !esSgrPlus && !comparaPorVacio && !valorcomparacion.trim();
  const errorMensaje = intentoEnviar && !mensajerechazo.trim();

  const handleSave = (e) => {
    e.preventDefault();
    if (!puedeGuardar) return;

    const faltaAlgunCampo =
      !descripcion.trim() ||
      !expresion.trim() ||
      (!esSgrPlus && !comparaPorVacio && !valorcomparacion.trim()) ||
      !mensajerechazo.trim();

    if (faltaAlgunCampo) {
      setIntentoEnviar(true);
      return;
    }

    setIntentoEnviar(false);
    setValidationError("");
    setConfirmOpen(true);
  };

  const confirmarGuardado = async () => {
    if (!usuarioWebId) {
      toast.error("No se pudo identificar al usuario logueado; recargá la página e intentá de nuevo.");
      setConfirmOpen(false);
      return;
    }
    setIsGuardando(true);

    const valorSaneado = sanearValor(valorcomparacion, integracion);
    const valorParaLog = esSgrPlus ? "" : formatValorParaLog(valorSaneado);
    const fullExpression = armarExpresionCompleta(valorSaneado);

    try {
      const resValida = await probarCda({
        cuit: testCuit.trim() || "30714430048",
        expresion: fullExpression,
        expresionLog: expresionLog.trim()
      });

      if (resValida.status === 500) {
        setValidationError(`Formato de expresión inválido: ${resValida.message || resValida.data?.message || resValida.data || "Error de sintaxis"}`);
        setIsGuardando(false);
        setConfirmOpen(false);
        return;
      }
    } catch (valErr) {
      console.warn("Fallo la verificación previa de sintaxis, pero se continuará guardando:", valErr);
    }

    const payloadCda = {
      cdaID: esEdicion ? (getCdaId(cdaEditando) ?? 0) : 0,
      descripcion: descripcion.trim(),
      expresion: expresion.trim(),
      simboloComparacion: esSgrPlus ? "" : simbolocomparacion,
      // El motor de CDAs espera los valores de texto entre comillas simples
      // (ej. 'REINA') y los numéricos/fechas sin comillas: mismo criterio
      // que ya usa el Laboratorio de Pruebas (formatValorParaLog).
      valorComparacion: valorParaLog,
      vinculaDefaultCV: vinculadefaultcv ? "1" : "0",
      expresionLog: expresionLog.trim(),
      mensajeRechazo: mensajerechazo.trim(),
      activo: "1",
      usuariowebid: usuarioWebId
    };

    let response;
    try {
      const guardarBase = esEdicion ? actualizarCdaBase : crearCdaBase;
      response = await guardarBase(payloadCda);
    } catch (err) {
      console.error(err);
      const backendMessage = err.response?.data?.message || err.response?.data?.Message || (typeof err.response?.data === "string" ? err.response.data : null);
      toast.error(backendMessage || (esEdicion ? "Ocurrió un error al actualizar el CDA." : "Ocurrió un error al guardar el CDA."));
      setIsGuardando(false);
      setConfirmOpen(false);
      return;
    }

    // El CDA en sí ya se guardó acá arriba - lo que haga onGuardar (vincular
    // a una cadena, propagar un valor, etc.) es un paso posterior. Si falla,
    // no corresponde mostrar "error al guardar el CDA" (sería engañoso, el
    // CDA sí se guardó): cada caller es responsable de mostrar su propio
    // toast si ese paso extra no sale bien.
    try {
      const ok = await onGuardar(payloadCda, {
        esEdicion,
        cdaId: esEdicion ? getCdaId(cdaEditando) : (response?.CdaID || response?.cdaID || response?.cdaid || response?.id),
        response,
        valorParaLog,
      });
      if (ok !== false && onCancel) {
        onCancel();
      }
    } catch (err) {
      console.error("[CdaWorkbench] onGuardar falló después de guardar el CDA base:", err);
    } finally {
      setIsGuardando(false);
      setConfirmOpen(false);
    }
  };

  if (cargando) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.titleBox}>
            {onCancel && (
              <button type="button" className={styles.backButton} onClick={onCancel}>
                <FiArrowLeft /> Volver
              </button>
            )}
            <h1>{titulo || "Editar Criterio de Aceptación"}</h1>
            <p>{subtitulo || "Modificá los datos del criterio seleccionado."}</p>
          </div>
        </div>
        <div className={styles.workbench} aria-busy="true">
          {COLUMNAS_CARGANDO.map(({ clase, titulo: tituloColumna, subtitulo: subtituloColumna, bloques }, n) => (
            <div key={clase} className={`${styles.col} ${styles[clase]}`}>
              <div className={styles.colHeader}>
                <span className={styles.colStepBadge}>{n + 1}</span>
                <div>
                  <h2 className={styles.colTitle}>{tituloColumna}</h2>
                  <p className={styles.colSubtitle}>{subtituloColumna}</p>
                </div>
              </div>
              {bloques.map((alto, i) => (
                <Skeleton key={i} width="100%" height={alto} radius="0.75rem" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleBox}>
          {onCancel && (
            <button type="button" className={styles.backButton} onClick={onCancel}>
              <FiArrowLeft /> Volver
            </button>
          )}
          <h1>{titulo || (esEdicion ? "Editar Criterio de Aceptación" : "Criterios de Aceptación Globales")}</h1>
          <p>{subtitulo || (esEdicion ? "Modificá los datos del criterio seleccionado." : "Definí las reglas base (CDA) seleccionando campos directamente desde las integraciones disponibles.")}</p>
        </div>
      </div>

      <form onSubmit={handleSave} className={styles.formulario}>
      <div className={styles.workbench}>
        {/* COLUMNA 1: Fuente de Datos */}
        <div className={`${styles.col} ${styles.colFuente}`}>
          <div className={styles.colHeader}>
            <span className={styles.colStepBadge}>1</span>
            <div>
              <h2 className={styles.colTitle}>Fuente de Datos</h2>
              <p className={styles.colSubtitle}>Elegí la integración y el campo a evaluar</p>
            </div>
          </div>

          <div className={styles.integraciones} role="radiogroup" aria-label="Integración">
            {INTEGRACIONES.map(({ valor, etiqueta }) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={integracion === valor}
                className={`${styles.integracionChip} ${styles[`integracion${valor}`]}`}
                onClick={() => integracion !== valor && handleIntegracionChange(valor)}
                disabled={isGuardando}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          {esSgrPlus ? (
            <SgrPlusFuncionPicker
              selectedExpresion={expresion}
              onSelect={handleSelectSgrPlusFuncion}
            />
          ) : integracion === "NOSIS" ? (
            <NosisVariablePicker
              variables={nosisVariables}
              searchTerm={nosisSearchTerm}
              onSearchChange={setNosisSearchTerm}
              selectedExpresion={expresion}
              onSelect={handleSelectNosisVariable}
            />
          ) : (
            <div className={styles.jsonBuscadorWrap}>
              {currentJsonData && (
                <CampoBusqueda
                  className={styles.jsonSearchRow}
                  placeholder="Buscar campo..."
                  value={busquedaJson}
                  onChange={(e) => {
                    setBusquedaJson(e.target.value);
                    setIndiceCoincidencia(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      irACoincidencia(e.shiftKey ? -1 : 1);
                    } else if (e.key === "Escape") {
                      setBusquedaJson("");
                      setIndiceCoincidencia(0);
                    }
                  }}
                >
                  {busquedaJson.trim() && (
                    <>
                      <span className={styles.jsonSearchCount}>
                        {rutasCoincidentes.length ? `${indiceValido + 1} / ${rutasCoincidentes.length}` : "0"}
                      </span>
                      <button type="button" className={styles.jsonSearchBtn} onClick={() => irACoincidencia(-1)} disabled={!rutasCoincidentes.length} aria-label="Coincidencia anterior">
                        <FiChevronUp size={14} />
                      </button>
                      <button type="button" className={styles.jsonSearchBtn} onClick={() => irACoincidencia(1)} disabled={!rutasCoincidentes.length} aria-label="Coincidencia siguiente">
                        <FiChevronDown size={14} />
                      </button>
                    </>
                  )}
                </CampoBusqueda>
              )}
              <div className={styles.jsonViewerContainer} ref={jsonContainerRef}>
              {currentJsonData ? (
                <JsonViewer
                  data={currentJsonData}
                  onSelectField={handleSelectField}
                  coincidencias={setCoincidencias}
                  pathActivo={pathActivo}
                />
              ) : (
                <div className={styles.jsonViewerMessage}>
                  <FiDatabase className={styles.jsonViewerMessageIcono} aria-hidden="true" />
                  <strong>Elegí una integración</strong>
                  <span>Vas a ver sus datos de ejemplo: tocá cualquier valor para usar ese campo en la regla.</span>
                </div>
              )}
              </div>
            </div>
          )}
        </div>

        {/* COLUMNA 2: Definir la Regla */}
        <div className={`${styles.col} ${styles.colRegla}`}>
          <BloqueSoloLectura activo={soloLectura}>
            <div className={styles.colHeader}>
              <span className={styles.colStepBadge}>2</span>
              <div>
                <h2 className={styles.colTitle}>Definí la Regla</h2>
                <p className={styles.colSubtitle}>Condición, mensaje y datos del criterio</p>
              </div>
            </div>

            <div className={`${styles.colScroll} ${styles.colScrollTight}`}>
              {validationError && (
                <div className={styles.validationError}>
                  {validationError}
                </div>
              )}

              <div className={styles.sectionGroup}>
                <h3 className={styles.sectionLabel}>Descripción</h3>
                <InputSimple
                  label="Descripción del CDA"
                  value={descripcion}
                  onChange={setDescripcion}
                  disabled={isGuardando}
                  error={errorDescripcion ? "Campo obligatorio" : undefined}
                />
              </div>

              <div className={styles.sectionGroup}>
                <h3 className={styles.sectionLabel}>Armá tu Regla</h3>

                <div className={`${styles.campoSeleccionado} ${errorExpresion ? styles.campoSeleccionadoError : ""}`}>
                  <div className={styles.campoSeleccionadoTexto}>
                    <span className={styles.campoSeleccionadoEtiqueta}>Campo a evaluar</span>
                    {expresion.trim() ? (
                      <code className={styles.campoSeleccionadoValor} title={expresion.trim()}>{expresion.trim()}</code>
                    ) : (
                      <span className={styles.campoSeleccionadoVacio}>
                        {errorExpresion ? "Campo obligatorio: elegilo en el paso 1" : "Elegilo en el paso 1 (Fuente de Datos)"}
                      </span>
                    )}
                  </div>
                  {expresion.trim() && (
                    <button
                      type="button"
                      className={styles.campoSeleccionadoQuitar}
                      onClick={() => {
                        setExpresion("");
                        if (!userEditedExpresionLog) setExpresionLog("");
                      }}
                      disabled={isGuardando}
                      aria-label="Quitar campo seleccionado"
                      title="Quitar campo seleccionado"
                    >
                      <FiX size={14} />
                    </button>
                  )}
                </div>

                <ReglaAsistente
                  integracion={integracionGuia}
                  expresion={expresion}
                  tipo={tipoCampoGuia}
                  simbolo={simbolocomparacion}
                  valor={valorcomparacion}
                  comparaPorVacio={comparaPorVacio}
                  ejemplo={variableNosisGuia?.Valor}
                  descripcion={funcionSgrPlusGuia?.descripcion || variableNosisGuia?.Descripcion}
                  funcionSgrPlus={funcionSgrPlusGuia}
                  onAplicar={aplicarSugerenciaRegla}
                  disabled={isGuardando}
                />

                {!esSgrPlus && (
                  <div className={styles.fieldRow}>
                    <div className={styles.fieldOperador}>
                      <SelectSimple
                        label="Operador"
                        value={simbolocomparacion}
                        onChange={setSimbolocomparacion}
                        options={(operadoresPermitidosGuia || ["=", ">", "<", ">=", "<=", "<>"]).map((op) => ({ value: op, label: op }))}
                        disabled={isGuardando}
                        hideErrorSpace={true}
                      />
                    </div>

                    <div className={styles.fieldValorComparacion}>
                      <InputSimple
                        label="Valor de Comparación"
                        value={valorcomparacion}
                        onChange={setValorcomparacion}
                        disabled={isGuardando || comparaPorVacio}
                        hideErrorSpace={true}
                        error={errorValor ? true : undefined}
                      />
                      {errorValor && (
                        <div className={styles.valorBelowRow}>
                          <span className={styles.valorErrorText}>
                            <FiAlertCircle size={12} /> Campo obligatorio
                          </span>
                        </div>
                      )}
                    </div>
                    {(comparaPorVacio || mostrarCompararVacio) && (
                      <div className={styles.vacioCheckWrap}>
                        <div
                          className={styles.vacioCheckRow}
                          onClick={() => {
                            if (isGuardando) return;
                            const next = !comparaPorVacio;
                            setComparaPorVacio(next);
                            if (next) setValorcomparacion(esCampoNumericoActual() ? "0" : "");
                          }}
                          title={
                            comparaPorVacio && esCampoNumericoActual()
                              ? "Este campo es numérico: el motor de CDAs no puede comparar un número contra vacío ('') sin fallar, así que se compara contra 0 en su lugar."
                              : "Marcá esto si el criterio compara contra un texto vacío."
                          }
                        >
                          <div className={`${styles.customCheckbox} ${comparaPorVacio ? styles.checkboxChecked : ""}`}>
                            {comparaPorVacio && <FiCheck size={11} className={styles.checkmarkIcon} />}
                          </div>
                          <span className={styles.vacioCheckLabel}>
                            {comparaPorVacio && esCampoNumericoActual() ? "Comparar contra vacío (campo numérico → se usa 0)" : "Comparar contra vacío"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {reglaActual && (
                  <div className={styles.reglaVista} aria-live="polite">
                    <span className={styles.reglaVistaEtiqueta}>Regla completa</span>
                    <code className={styles.reglaVistaCodigo}>
                      {prefijoRegla && (
                        <span className={`${styles.reglaVistaPrefijo} ${styles[`integracion${integracionGuia}`]}`}>
                          {prefijoRegla}
                        </span>
                      )}
                      {reglaActual.slice(prefijoRegla.length)}
                    </code>
                    <p className={styles.reglaVistaFrase}>{fraseRegla}</p>
                  </div>
                )}

                <button
                  type="button"
                  className={styles.advancedToggle}
                  onClick={() => setMostrarExpresionLog((prev) => !prev)}
                  aria-expanded={mostrarExpresionLog}
                >
                  <FiChevronDown className={`${styles.advancedToggleIcon} ${mostrarExpresionLog ? styles.advancedToggleIconOpen : ""}`} />
                  Personalizar expresión de log
                  <span className={styles.advancedToggleHint}>(opcional)</span>
                </button>

                {mostrarExpresionLog && (
                  <div className={styles.compactField}>
                    <InputSimple
                      label="Expresión de Retorno para Logs (Opcional)"
                      type="textarea"
                      value={expresionLog}
                      onChange={(val) => {
                        setExpresionLog(val);
                        setUserEditedExpresionLog(true);
                      }}
                      disabled={isGuardando}
                      hideErrorSpace={true}
                    />
                    <p className={styles.helperText}>
                      Podés agregar más de una expresión, separándolas con coma, o dejarlo vacío si no lo necesitás.
                    </p>
                  </div>
                )}
              </div>

              <div className={styles.sectionGroup}>
                <h3 className={styles.sectionLabel}>Mensaje</h3>
                <InputSimple
                  label="Mensaje de Rechazo Global"
                  value={mensajerechazo}
                  onChange={setMensajerechazo}
                  disabled={isGuardando}
                  error={errorMensaje ? "Campo obligatorio" : undefined}
                />
              </div>
            </div>
          </BloqueSoloLectura>
        </div>

        {/* COLUMNA 3: Probar y Publicar */}
        <div className={`${styles.col} ${styles.colAcciones}`}>
          <div className={styles.colHeader}>
            <span className={styles.colStepBadge}>3</span>
            <div>
              <h2 className={styles.colTitle}>Probá y Vinculá</h2>
              <p className={styles.colSubtitle}>Prueba en vivo y pantallas donde se aplica</p>
            </div>
          </div>

          {/* .colAccionesBody agrupa el laboratorio de pruebas y todo lo demás
              (vinculación + botones) en dos piezas hermanas: en Rango 1/2
              normal es una columna vertical más (igual que antes de este
              wrapper), pero en Rango responsive pasa a fila - zona de
              pruebas a la izquierda, vinculación y botones a la derecha,
              en vez de apilar las 3 columnas completas una debajo de la
              otra (ver CdaWorkbench.module.css). */}
          <div className={styles.colAccionesBody}>
            {/* Laboratorio de Pruebas: zona fija arriba. El resultado se
                superpone a este mismo contenedor (overlay), así que nunca
                crece ni empuja a la vinculación de al lado/abajo. */}
            <div className={styles.sandboxContainer}>
              <h3 className={styles.sandboxTitle}>
                <FiPlayCircle aria-hidden="true" /> Probar la regla
              </h3>

              <div className={styles.sandboxBody}>
                <p className={styles.sandboxRulePreview}>
                  {reglaActual
                    ? "Ejecutá la regla completa contra un CUIT real, sin guardarla."
                    : "Definí una regla en el paso 2 para poder probarla acá."}
                </p>

                <div className={styles.sandboxTestRow}>
                  <div className={styles.sandboxTestInput}>
                    <InputSimple
                      label="CUIT para la prueba"
                      value={testCuit}
                      onChange={setTestCuit}
                      disabled={isTesting || isGuardando}
                      hideErrorSpace={true}
                    />
                  </div>
                  <div>
                    <ConPermiso tarea={TAREAS.CdaForm} control="btnProbar">
                      <Button
                        type="button"
                        variant="secundario"
                        tamano="md"
                        onClick={handleTestExpression}
                        isLoading={isTesting}
                        disabled={isGuardando || !reglaActual || !testCuit.trim()}
                      >
                        {testResult ? "Reejecutar" : "Probar"}
                      </Button>
                    </ConPermiso>
                  </div>
                </div>
              </div>

              {testResult && (() => {
                const resultado = getResultadoPrueba(testResult.status);
                return (
                  <div className={styles.testResultBox}>
                    <div className={styles.testResultHeader}>
                      <span>Resultado:</span>
                      <div className={styles.testResultHeaderRight}>
                        <Badge tono={resultado.tono}>{resultado.label}</Badge>
                        <BotonCerrar variant="fantasma" tamano="sm" onClick={() => setTestResult(null)} etiqueta="Cerrar resultado" />
                      </div>
                    </div>
                    <div className={styles.testResultMessage}>{resultado.descripcion}</div>
                    {testResult.message && (
                      <div className={styles.testResultLog}>
                        <span className={styles.testResultLogLabel}>Mensaje devuelto por el backend</span>
                        <code className={styles.testResultLogValue}>{testResult.message}</code>
                      </div>
                    )}
                    {testResult.log && (
                      <div className={styles.testResultLog}>
                        <span className={styles.testResultLogLabel}>Valor resuelto</span>
                        <code className={styles.testResultLogValue}>{testResult.log}</code>
                      </div>
                    )}
                    {testResult.status === 406 && !testResult.log && !esSgrPlus && expresionLog.trim() && (
                      <div className={styles.testResultLog}>
                        <span className={styles.testResultLogLabel}>Sin valor resuelto</span>
                        <span className={styles.testResultMessage}>
                          El motor no devolvió el dato del campo: puede que la integración no tenga datos para este CUIT o que haya fallado en ese momento. Reejecutá para confirmar antes de darlo por falso.
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Vinculación + botones: alto natural. Si no entra, scrollea
                este bloque (.colAccionesSecondary), no la columna/fila
                entera - así los switches nunca quedan comprimidos a un
                tamaño inusable. */}
            <div className={styles.colAccionesSecondary}>
              <h3 className={styles.sandboxTitle}>
                <FiLink aria-hidden="true" /> Vinculación
              </h3>
              <p className={styles.sandboxRulePreview}>Dónde se aplica este criterio al guardarlo.</p>
              <div className={styles.toggleOptionsPanel}>
                <ConPermiso tarea={TAREAS.CdaForm} control="chkCdaPorDefecto">
                  <ToggleOptionRow
                    label="CDA por Defecto"
                    description="Se vincula automáticamente a las cadenas de valor que se creen de ahora en adelante. No afecta a las cadenas ya existentes."
                    checked={vinculadefaultcv}
                    onToggle={() => setVinculadefaultcv(!vinculadefaultcv)}
                    disabled={isGuardando}
                  />
                </ConPermiso>
                {extraToggleOptions}
              </div>
            </div>
          </div>
        </div>
      </div>

        <div className={styles.barraAcciones}>
          <span className={styles.barraEstado}>
            {hayCambios ? (
              <>
                <PuntoEstado tono="advertencia" /> Cambios sin guardar
              </>
            ) : esEdicion ? (
              "Sin cambios"
            ) : null}
          </span>
          {onEliminar && (
            <ConPermiso tarea={TAREAS.CdaForm} control="btnEliminar">
              <Button
                type="button"
                variant="peligro"
                icono={<FiTrash2 />}
                onClick={onEliminar}
                disabled={isGuardando || isEliminando}
              >
                Eliminar
              </Button>
            </ConPermiso>
          )}
          {onCancel && (
            <Button type="button" variant="secundario" onClick={onCancel} disabled={isGuardando}>
              Cancelar
            </Button>
          )}
          <ConPermiso tarea={TAREAS.CdaForm} control="btnGuardar">
            <Button type="submit" variant="primario" isLoading={isGuardando} disabled={isEliminando}>
              {submitLabel || (esEdicion ? "Guardar Cambios" : "Crear Criterio")}
            </Button>
          </ConPermiso>
        </div>
      </form>

      <ConfirmacionModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmarGuardado}
        titulo={esEdicion ? "Confirmar actualización del criterio" : "Confirmar criterio de aceptación"}
        mensaje={
          <>
            {esEdicion
              ? "¿Confirmás guardar los cambios de este criterio de aceptación?"
              : "¿Confirmás la creación de este criterio de aceptación?"}
            {reglaActual && (
              <>
                <br /><br />
                <strong>Regla:</strong>
                <br />
                <code className={styles.confirmModalCode}>{reglaActual}</code>
              </>
            )}
          </>
        }
        confirmText={esEdicion ? "GUARDAR CAMBIOS" : "CREAR CRITERIO"}
        cancelText="Cancelar"
        isLoading={isGuardando}
      />
    </div>
  );
}

export default CdaWorkbench;

import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FiRotateCcw, FiSave, FiAlertTriangle, FiSearch, FiAlertCircle, FiX, FiEdit2, FiCheck, FiDelete } from "react-icons/fi";
import { toast } from "sonner";
import { useObtenerGrupoCdaConCdas, useVincularCdasAGrupo, useActualizarVinculacionCda, useObtenerCdaIdsPorPantalla } from "../../../../hooks/useCadenaValor";
import { useObtenerTodosCdas, useActualizarGrupoCda } from "../../../../hooks/useCda";
import { useUsuarioWebIdActual } from "../../../../hooks/useUsuario";
import { esCdaActivo, esCdaActivoEstricto } from "../../../../utils/cdaUtils";
import { resolverGrupoCda } from "../../../../utils/grupoCdaUtils";
import { Button } from "../../../ui/Button/Button";
import { BotonCerrar } from "../../../ui/BotonIcono/BotonIcono";
import { Skeleton } from "../../../ui/Skeleton/Skeleton";
import { ConfirmacionModal } from "../../../ui/ConfirmacionModal/ConfirmacionModal";
import { Badge } from "../../../ui/Badge/Badge";
import { CampoBusqueda } from "../../../ui/CampoBusqueda/CampoBusqueda";
import { Aviso } from "../../../ui/Aviso/Aviso";
import { Pestanas } from "../../../ui/Pestanas/Pestanas";
import { Switch } from "../../../ui/Switch/Switch";
import { InputSimple } from "../../../ui/InputSimple/InputSimple";
import { Tabla, FilaTabla } from "../../../ui/Tabla/Tabla";
import { EstadoVacio } from "../../../ui/EstadoVacio/EstadoVacio";
import { PuntoEstado } from "../../../ui/PuntoEstado/PuntoEstado";
import { InfoTooltip } from "../../../ui/InfoTooltip/InfoTooltip";
import { ConPermiso } from "../../../guards/ConPermiso/ConPermiso";
import { TAREAS } from "../../../../seguridad/permisos";
import { mensajeNegocio } from "../../../../utils/mensajesError";
import {
  validarExpresionAgrupacion,
  normalizarExpresionAgrupacion,
  cdaIdsEnExpresion,
  rangoTokenAnterior,
} from "../../../../utils/expresionAgrupacion";
import styles from "./CdaPanel.module.css";

const SIN_SINCRONIZAR = Symbol("sinSincronizar");

const SIN_VALIDACION = { errores: [], advertencias: [] };

const INTEGRACIONES = [
  ["afip.", "ARCA"],
  ["nosis.", "Nosis"],
  ["lufe.", "LUFE"],
  ["casfog.", "CASFOG"],
  ["sgrplus.", "SGR+"],
];

const integracionDe = (expresion) => {
  const texto = String(expresion || "").trim().toLowerCase();
  return INTEGRACIONES.find(([prefijo]) => texto.startsWith(prefijo))?.[1];
};

const COLUMNAS = [
  {
    titulo: (
      <span className={styles.columnaValida}>
        Valida
        <InfoTooltip
          tamano="sm"
          label="Qué hace el switch de cada fila"
          texto="El switch de cada fila activa el criterio en esta cadena. El valor de comparación se puede cambiar solo para ella."
        />
      </span>
    ),
    ancho: "6rem",
  },
  { titulo: "Criterio" },
  { titulo: "Regla global", ancho: "32%" },
  { titulo: "Valor en esta cadena", ancho: "14rem" },
];

const COLUMNAS_LECTURA = COLUMNAS.slice(1);

const FilaCargando = ({ conSwitch }) => (
  <tr>
    {conSwitch && (
      <td>
        <Skeleton width="2.5rem" height="1.375rem" radius="pill" />
      </td>
    )}
    <td>
      <Skeleton width="55%" height="0.875rem" />
      <Skeleton width="40%" height="0.75rem" style={{ marginTop: "var(--esp-1-5)" }} />
    </td>
    <td>
      <div className={styles.regla}>
        <Skeleton width="2.75rem" height="1.125rem" radius="pill" />
        <Skeleton width="45%" height="0.75rem" />
        <Skeleton width="1.75rem" height="1.5rem" radius="var(--radio-sm)" />
      </div>
    </td>
    <td>
      <Skeleton width="100%" height="2.35rem" radius="var(--radio-md)" />
    </td>
  </tr>
);

const AYUDA_REGLA = (
  <>
    <span className={styles.ayudaLinea}>
      <strong>Todos</strong>: la empresa pasa si cumple cada criterio activo.
    </span>
    <span className={styles.ayudaLinea}>
      <strong>Al menos uno</strong>: alcanza con que cumpla uno.
    </span>
    <span className={styles.ayudaLinea}>
      <strong>Expresión propia</strong>: los combinás a mano con and y or.
    </span>
  </>
);

const AYUDA_EXPRESION = (
  <>
    <span className={styles.ayudaLinea}>
      Usá el código de cada criterio activo (tocá una ficha para insertarlo) y unilos con and y or.
    </span>
    <span className={styles.ayudaLinea}>
      and se resuelve antes que or: <code>cda8 and cda12 or cda15</code> pasa con los dos primeros o con el último.
    </span>
    <span className={styles.ayudaLinea}>
      Evitá los paréntesis si un código empieza igual que otro, como cda1 y cda1050: hoy el motor no los resuelve.
    </span>
  </>
);

const AYUDA_CATALOGO =
  "Por defecto se listan solo los criterios pensados para esta pantalla. Activalo para ver el catálogo completo, por ejemplo para aplicar acá un criterio que ya se usa en otra pantalla.";

const TablaCargando = ({ isReadOnly, barra }) => (
  <Tabla
    barra={barra}
    columnas={isReadOnly ? COLUMNAS_LECTURA : COLUMNAS}
    etiqueta="Criterios de aceptación de la pantalla"
    className={styles.tabla}
    cargando
    filasCargando={5}
    renderCargando={(i) => <FilaCargando key={i} conSwitch={!isReadOnly} />}
  />
);

export const CdaPanelCargando = ({ isReadOnly = false }) => (
  <div className={styles.panel} aria-busy="true">
    <TablaCargando
      isReadOnly={isReadOnly}
      barra={
        <div className={styles.barra}>
          <div className={styles.grupo}>
            <span className={styles.grupoEtiqueta}>Regla de aprobación</span>
            <Skeleton width="24.5rem" height="2.625rem" radius="var(--radio-lg)" />
          </div>
          <p className={styles.evalua}>
            <Skeleton width="10rem" height="0.75rem" />
          </p>
          <div className={styles.herramientas}>
            <div className={`${styles.grupo} ${styles.grupoCriterios}`}>
              <span className={styles.grupoEtiqueta}>Criterios</span>
              <Skeleton className={styles.buscador} height="2.5rem" radius="var(--radio-lg)" />
            </div>
            {!isReadOnly && (
              <span className={styles.catalogo}>
                <Skeleton width="12rem" height="1.375rem" radius="pill" />
              </span>
            )}
          </div>
        </div>
      }
    />
  </div>
);

// Edita los CDAs (checklist + valor por cadena) y la expresión de agrupación
// lógica (AND/OR/personalizada) de UN GrupoCda puntual, identificado por la
// combinación (pantalla, cadena). El padre (CadenasCda.jsx) decide qué
// pantalla mostrar; acá solo se edita una a la vez.
export const CdaPanel = ({ activeItem, pantalla, isReadOnly = false, contenedorPie }) => {
  const queryClient = useQueryClient();
  const cadenaId = activeItem?.cadenavalorid;

  // 1. Obtener TODOS los CDAs en el sistema
  const { data: todosCdas, isLoading: isLoadingTodos, isError: isErrorTodos, refetch: refetchTodos } = useObtenerTodosCdas();

  // 2. Resolver el GrupoCda de (pantalla, cadena) y los CDAs vinculados a él.
  // Lectura pasiva: si el grupo todavía no existe no lo crea (eso pasa recién
  // al guardar, vía resolverGrupoCda).
  const { data: grupoData, isLoading: isLoadingGrupo, isError: isErrorGrupo, refetch: refetchGrupo } = useObtenerGrupoCdaConCdas(cadenaId, pantalla);

  // IDs de los CDAs ya vinculados a ESTA pantalla en cualquier cadena (no
  // solo la actual): sirve para acotar el checklist por default a "los CDAs
  // pensados para esta pantalla" en vez de listar el catálogo global entero
  // (~61 CDAs, la mayoría de otra pantalla). El toggle "Ver todos los CDA
  // globales" lo desactiva a pedido, para el caso de un CDA recién creado en
  // Criterios de Aceptación Globales que todavía no se vinculó a ninguna
  // pantalla (si no, nunca aparecería acá para poder vincularlo).
  const { data: cdaIdsDePantalla, isLoading: isLoadingCdaIdsPantalla } = useObtenerCdaIdsPorPantalla(pantalla);
  const [mostrarTodosLosCdas, setMostrarTodosLosCdas] = useState(false);

  const { mutateAsync: vincularCda, isPending: isVinculandoCda } = useVincularCdasAGrupo();
  const { mutateAsync: actualizarVinculacionCda, isPending: isActualizandoVinculacion } = useActualizarVinculacionCda();
  const { mutateAsync: actualizarGrupoCda, isPending: isActualizandoGrupo } = useActualizarGrupoCda();
  const usuarioWebId = useUsuarioWebIdActual();
  // allCdasListSinAcotar (catálogo global completo) es la fuente de verdad
  // para cdaConfigs/guardado/reset - así un CDA marcado vía "Ver todos" no
  // pierde su estado si el admin vuelve a tildar el filtro por pantalla
  // antes de guardar. cdasEnPantalla es solo un recorte para MOSTRAR (qué
  // tarjetas se listan), nunca para decidir qué se guarda.
  const linkedCdasList = Array.isArray(grupoData?.cdas) ? grupoData.cdas : grupoData?.cdas?.items || grupoData?.cdas?.data || [];
  const idsVinculadosActivos = new Set(
    linkedCdasList
      .filter(esCdaActivo)
      .map((c) => Number(c.cdaid ?? c.CdaId ?? c.CdaID))
      .filter((id) => !Number.isNaN(id)),
  );
  const allCdasListSinAcotar = (Array.isArray(todosCdas) ? todosCdas : todosCdas?.items || todosCdas?.data || []).filter(
    (c) => esCdaActivoEstricto(c) || idsVinculadosActivos.has(Number(c.cdaid ?? c.CdaId ?? c.CdaID)),
  );
  // El recorte por cdaIdsDePantalla es un filtro cruzado entre cadenas
  // (agrega qué CDAs se vincularon a esta pantalla en CUALQUIER cadena),
  // pensado solo para acotar el checklist de "qué puedo agregar" en modo
  // edición. En modo solo-lectura no hace falta ese cruce - lo que hay que
  // mostrar es exactamente lo vinculado a ESTA cadena (linkedCdasList, vía
  // grupoData), y aplicar ese filtro igual podía terminar OCULTANDO un CDA
  // realmente activo para esta cadena si por algún motivo no aparecía en el
  // agregado cruzado (ver hideUnchecked más abajo, que ya se encarga de
  // dejar solo los activos).
  const cdasEnPantalla = mostrarTodosLosCdas || isReadOnly
    ? allCdasListSinAcotar
    : allCdasListSinAcotar.filter((c) => {
        const id = Number(c.cdaid !== undefined ? c.cdaid : (c.CdaId !== undefined ? c.CdaId : c.CdaID));
        return (cdaIdsDePantalla || []).includes(id) || idsVinculadosActivos.has(id);
      });

  const getCdaId = (c) => {
    if (!c) return undefined;
    return c.cdaid !== undefined ? c.cdaid : (c.CdaId !== undefined ? c.CdaId : c.CdaID);
  };

  // ID de la fila de vinculación (join CDA<->Grupo), necesario para el PUT
  // que modifica una vinculación existente.
  const getCdaCadenaValorId = (c) => {
    if (!c) return undefined;
    return c.cdacadenavalorid ?? c.CdaCadenaValorId ?? c.CdaCadenaValorID ?? undefined;
  };

  const getCdaProperty = (c, propName) => {
    if (!c) return "";
    if (propName === "vinculadefaultcv") {
      return c.vinculadefaultcv !== undefined ? c.vinculadefaultcv : (c.VinculaDefaultCV !== undefined ? c.VinculaDefaultCV : "");
    }
    const pascalPropName = propName.charAt(0).toUpperCase() + propName.slice(1);
    return c[propName] !== undefined ? c[propName] : (c[pascalPropName] !== undefined ? c[pascalPropName] : "");
  };

  // cdaid -> { checked, valorcomparacion, simbolocomparacion, expresion, mensajerechazo, cdacadenavalorid }
  const [cdaConfigs, setCdaConfigs] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Expresión de agrupación lógica del GrupoCda (AND / OR / personalizada)
  const [agrupacionType, setAgrupacionType] = useState("and"); // "and" | "or" | "custom"
  const [expresionAgrupacion, setExpresionAgrupacion] = useState("");
  const [borrador, setBorrador] = useState(null);
  const [borradorInicial, setBorradorInicial] = useState("");
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  const campoExpresionRef = useRef(null);

  const buildCdaConfigs = (allList, linkedList) => {
    const configs = {};
    allList.forEach(c => {
      const id = getCdaId(c);
      if (id === undefined) return;
      configs[id] = {
        checked: false,
        valorcomparacion: getCdaProperty(c, "valorcomparacion") || "",
        simbolocomparacion: getCdaProperty(c, "simbolocomparacion") || "=",
        expresion: getCdaProperty(c, "expresion") || "",
        mensajerechazo: getCdaProperty(c, "mensajerechazo") || "",
        cdacadenavalorid: undefined,
        initiallyChecked: false
      };
    });
    linkedList.forEach(c => {
      const id = getCdaId(c);
      if (id === undefined || !configs[id]) return;
      // El backend no impide que un mismo CDA termine con más de una fila de
      // vinculación en el mismo grupo (ej. si se lo agrega dos veces por
      // POST). Si eso pasa, priorizamos la fila activa en vez de quedarnos
      // con la que aparezca última en la respuesta.
      if (configs[id].checked && !esCdaActivo(c)) return;
      configs[id] = {
        ...configs[id],
        checked: esCdaActivo(c),
        valorcomparacion: getCdaProperty(c, "valorcomparacion") || "",
        cdacadenavalorid: getCdaCadenaValorId(c),
        initiallyChecked: esCdaActivo(c)
      };
    });
    return configs;
  };

  // Inicializar estado local a partir de los datos cargados. Se seedea con
  // el catálogo COMPLETO (allCdasListSinAcotar), no con el recorte visible
  // por el filtro de pantalla - ver comentario en su declaración más arriba.
  // Sincronizado durante el render (en vez de en un efecto) comparando
  // contra la última referencia de todosCdas/grupoData ya procesada.
  const [todosCdasSincronizados, setTodosCdasSincronizados] = useState(SIN_SINCRONIZAR);
  const [grupoDataSincronizadoConfigs, setGrupoDataSincronizadoConfigs] = useState(SIN_SINCRONIZAR);

  if (todosCdas !== todosCdasSincronizados || grupoData !== grupoDataSincronizadoConfigs) {
    setTodosCdasSincronizados(todosCdas);
    setGrupoDataSincronizadoConfigs(grupoData);
    setCdaConfigs(buildCdaConfigs(allCdasListSinAcotar, linkedCdasList));
  }

  // Detectar el tipo de agrupación a partir de la expresión guardada
  const [grupoDataSincronizadoExpr, setGrupoDataSincronizadoExpr] = useState(SIN_SINCRONIZAR);

  if (grupoData !== grupoDataSincronizadoExpr) {
    setGrupoDataSincronizadoExpr(grupoData);
    setBorrador(null);

    const grupo = grupoData?.grupo;
    const expr = grupo?.expresionagrupacion || "";
    setExpresionAgrupacion(expr);

    if (!expr.trim()) {
      setAgrupacionType("and");
    } else {
      const linkedActiveIds = linkedCdasList.filter(esCdaActivo).map(getCdaId).filter((id) => id !== undefined);
      const expectedOrExpr = linkedActiveIds.map(id => `cda${id}`).join(" or");
      const expectedOrExprUpper = linkedActiveIds.map(id => `cda${id}`).join(" OR ");
      const normalizedExpr = expr.trim().replace(/\s+/g, " ");

      if (normalizedExpr === expectedOrExpr || normalizedExpr === expectedOrExprUpper) {
        setAgrupacionType("or");
      } else {
        setAgrupacionType("custom");
      }
    }
  }

  // El toggle "Ver todos los CDA globales" puede revelar CDAs que el efecto
  // de arriba nunca sembró en cdaConfigs (solo corre cuando cambian
  // todosCdas/grupoData, no cuando cambia el filtro de pantalla - a
  // propósito, para no perder ediciones sin guardar si el admin prende y
  // apaga el toggle a mitad de una edición). Sin este fallback, tildar un
  // CDA recién revelado perdía su valorcomparacion/expresion/etc. al armar
  // el objeto desde un `prev[cdaId]` inexistente.
  const getDefaultConfigFor = (cdaId) => {
    const cda = allCdasListSinAcotar.find((c) => getCdaId(c) === cdaId);
    return {
      checked: false,
      valorcomparacion: getCdaProperty(cda, "valorcomparacion") || "",
      simbolocomparacion: getCdaProperty(cda, "simbolocomparacion") || "=",
      expresion: getCdaProperty(cda, "expresion") || "",
      mensajerechazo: getCdaProperty(cda, "mensajerechazo") || "",
      cdacadenavalorid: undefined,
      initiallyChecked: false
    };
  };

  const handleToggleCda = (cdaId) => {
    setCdaConfigs(prev => {
      const base = prev[cdaId] || getDefaultConfigFor(cdaId);
      return { ...prev, [cdaId]: { ...base, checked: !base.checked } };
    });
  };

  const handleValueChange = (cdaId, val) => {
    setCdaConfigs(prev => {
      const base = prev[cdaId] || getDefaultConfigFor(cdaId);
      return { ...prev, [cdaId]: { ...base, valorcomparacion: val } };
    });
  };

  const checkedIds = Object.entries(cdaConfigs)
    .filter(([, config]) => config.checked)
    .map(([idStr]) => Number(idStr));

  const ubicarCursor = (posicion) => {
    setTimeout(() => {
      const campo = campoExpresionRef.current;
      if (!campo) return;
      campo.focus();
      const destino = posicion ?? campo.value.length;
      campo.setSelectionRange(destino, destino);
    }, 0);
  };

  const insertTextAtCursor = (textToInsert) => {
    const campo = campoExpresionRef.current;
    if (!campo || borrador === null) return;

    const start = campo.selectionStart;
    const end = campo.selectionEnd;
    const textBefore = borrador.substring(0, start);
    const textAfter = borrador.substring(end);

    let cleanText = textToInsert;
    if (start > 0 && textBefore[start - 1] !== " " && !cleanText.startsWith(" ")) {
      cleanText = " " + cleanText;
    }
    if (textAfter.length > 0 && textAfter[0] !== " " && !cleanText.endsWith(" ")) {
      cleanText = cleanText + " ";
    }

    setBorrador(textBefore + cleanText + textAfter);
    ubicarCursor(start + cleanText.length);
  };

  const borrarTokenAnterior = () => {
    const campo = campoExpresionRef.current;
    if (!campo || borrador === null) return;
    const { selectionStart, selectionEnd } = campo;
    const rango = selectionStart !== selectionEnd ? { inicio: selectionStart, fin: selectionEnd } : rangoTokenAnterior(borrador, selectionStart);
    if (!rango) {
      ubicarCursor(selectionStart);
      return;
    }
    setBorrador(borrador.slice(0, rango.inicio) + borrador.slice(rango.fin));
    ubicarCursor(rango.inicio);
  };

  const calcularExpresionFinal = () => {
    if (agrupacionType === "or") {
      return checkedIds.map((id) => `cda${id}`).join(" or ");
    }
    if (agrupacionType === "custom") {
      return normalizarExpresionAgrupacion(expresionAgrupacion);
    }
    return "";
  };

  const editorAbierto = borrador !== null;
  const validacionBorrador = editorAbierto ? validarExpresionAgrupacion(borrador, checkedIds) : SIN_VALIDACION;
  const validacionAplicada =
    agrupacionType === "custom" && !isReadOnly ? validarExpresionAgrupacion(expresionAgrupacion, checkedIds) : SIN_VALIDACION;
  const expresionInvalida = validacionAplicada.errores.length > 0;
  const borradorNormalizado = editorAbierto ? normalizarExpresionAgrupacion(borrador) : "";
  const borradorCambiado = editorAbierto && borradorNormalizado !== normalizarExpresionAgrupacion(borradorInicial);
  const borradorAplicable =
    editorAbierto &&
    validacionBorrador.errores.length === 0 &&
    (agrupacionType !== "custom" || borradorNormalizado !== normalizarExpresionAgrupacion(expresionAgrupacion));
  const mostrarErroresBorrador = validacionBorrador.errores.length > 0 && borrador.trim() !== "";
  const idsEnBorrador = new Set(editorAbierto ? cdaIdsEnExpresion(borrador) : []);
  const motivoBloqueo = editorAbierto
    ? "Aplicá o cerrá la expresión propia antes de guardar."
    : expresionInvalida
      ? validacionAplicada.errores[0]
      : null;

  const abrirEditor = () => {
    const inicial =
      agrupacionType === "custom" ? expresionAgrupacion : checkedIds.map((id) => `cda${id}`).join(` ${agrupacionType} `);
    setBorrador(inicial);
    setBorradorInicial(inicial);
    ubicarCursor();
  };

  const cerrarEditor = () => {
    setBorrador(null);
    setBorradorInicial("");
    setConfirmarCierre(false);
  };

  const pedirCierre = () => {
    if (borradorCambiado && borrador.trim()) {
      setConfirmarCierre(true);
      return;
    }
    cerrarEditor();
  };

  const aplicarBorrador = () => {
    if (!borradorAplicable) return;
    setExpresionAgrupacion(borradorNormalizado);
    setAgrupacionType("custom");
    cerrarEditor();
  };

  const alTeclearEnExpresion = (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      aplicarBorrador();
    } else if (e.key === "Escape") {
      e.preventDefault();
      pedirCierre();
    }
  };

  const cambiarRegla = (valor) => {
    if (valor === "custom") {
      abrirEditor();
      return;
    }
    setAgrupacionType(valor);
  };

  const quitarExpresion = () => {
    const anterior = expresionAgrupacion;
    setAgrupacionType("and");
    setExpresionAgrupacion("");
    toast.info("Se quitó la expresión propia y la regla volvió a Todos.", {
      action: {
        label: "Deshacer",
        onClick: () => {
          setExpresionAgrupacion(anterior);
          setAgrupacionType("custom");
        },
      },
    });
  };

  const handleSaveVinculacion = () => {
    if (motivoBloqueo) {
      toast.error("Todavía no se puede guardar", { description: motivoBloqueo });
      return;
    }
    setConfirmOpen(true);
  };

  const handleReset = () => {
    setCdaConfigs(buildCdaConfigs(allCdasListSinAcotar, linkedCdasList));
    setGrupoDataSincronizadoExpr(SIN_SINCRONIZAR);
    cerrarEditor();
    toast.success("Cambios descartados");
  };

  // Solo recorta espacios: el valor ya viene con el formato definitivo
  // desde el CDA global (p. ej. "''" para "comparar contra vacío", o
  // "'REINA'" para un string) — ver formatValorParaLog en CdasGlobales.jsx.
  // Antes esto además pisaba "''"/'""' a string vacío, perdiendo la
  // semántica de "comparar contra vacío" al vincular el CDA a una cadena
  // (quedaba guardado literalmente vacío en vez de "''"). Bug reportado por
  // BIND el 2026-08-14.
  const sanearValor = (val) => String(val || "").trim();

  const confirmSaveVinculacion = async () => {
    if (!usuarioWebId) {
      toast.error("No se pudo identificar al usuario logueado; recargá la página e intentá de nuevo.");
      setConfirmOpen(false);
      return;
    }
    try {
      // El grupo puede no existir todavía (cadena activada antes de este
      // cambio de modelo): se crea recién acá, al guardar de verdad.
      const grupoActual = grupoData?.grupo || (await resolverGrupoCda(pantalla, cadenaId));
      const grupoCdaId = grupoActual.grupocdaid;

      const baseConfigs = buildCdaConfigs(allCdasListSinAcotar, linkedCdasList);

      const nuevos = [];
      const modificados = [];

      Object.entries(cdaConfigs).forEach(([idStr, config]) => {
        const id = Number(idStr);
        const base = baseConfigs[id];
        if (!base) return;
        const valorSaneado = sanearValor(config.valorcomparacion);
        const valorBase = sanearValor(base.valorcomparacion);

        if (config.checked && !base.checked) {
          if (base.cdacadenavalorid !== undefined) {
            modificados.push({ cdacadenavalorid: base.cdacadenavalorid, cdaid: id, valorcomparacion: valorSaneado, activo: "1" });
          } else {
            nuevos.push({ cdaid: id, valorcomparacion: valorSaneado });
          }
        } else if (!config.checked && base.checked) {
          modificados.push({ cdacadenavalorid: base.cdacadenavalorid, cdaid: id, valorcomparacion: valorSaneado, activo: "0" });
        } else if (config.checked && base.checked && valorSaneado !== valorBase) {
          modificados.push({ cdacadenavalorid: base.cdacadenavalorid, cdaid: id, valorcomparacion: valorSaneado, activo: "1" });
        }
      });

      if (nuevos.length > 0) {
        await vincularCda({
          grupocdaid: grupoCdaId,
          listacda: nuevos.map((n) => ({ ...n, usuariowebid: usuarioWebId }))
        });
      }

      // Secuencial: cada PUT toca una sola vinculación y el backend usa un
      // pool de conexiones limitado (FireDAC).
      for (const mod of modificados) {
        if (mod.cdacadenavalorid === undefined) {
          console.warn(`No se encontró CdaCadenaValorID para el CDA ${mod.cdaid}; no se pudo actualizar.`);
          toast.error(`No se pudo actualizar el criterio ${mod.cdaid} (falta el ID de vinculación).`);
          continue;
        }
        await actualizarVinculacionCda({
          cdacadenavalorid: mod.cdacadenavalorid,
          grupocdaid: grupoCdaId,
          cdaid: mod.cdaid,
          valorcomparacion: mod.valorcomparacion,
          activo: mod.activo,
          usuariowebid: usuarioWebId
        });
      }

      const finalExpresion = calcularExpresionFinal();
      if (finalExpresion !== (grupoActual.expresionagrupacion || "")) {
        await actualizarGrupoCda({
          grupocdaid: grupoCdaId,
          pantallagrupocdaid: grupoActual.pantallagrupocdaid,
          cadenavalorid: cadenaId,
          expresionagrupacion: finalExpresion
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['cda', 'todos_list'] });
      await queryClient.invalidateQueries({ queryKey: ['cadenaValor', 'grupoCdaConCdas', pantalla, cadenaId] });
      toast.success("Criterios de aceptación y vinculación actualizados correctamente");
      setConfirmOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Ocurrió un error al guardar los cambios", { description: mensajeNegocio(err, "") });
      setConfirmOpen(false);
    }
  };

  const isLoading = isLoadingTodos || isLoadingGrupo || isLoadingCdaIdsPantalla;
  const isSaving = isVinculandoCda || isActualizandoVinculacion || isActualizandoGrupo;

  const baseConfigs = buildCdaConfigs(allCdasListSinAcotar, linkedCdasList);
  const baseExpresion = grupoData?.grupo?.expresionagrupacion || "";

  const cantidadCambios =
    Object.entries(cdaConfigs).filter(([idStr, config]) => {
      const base = baseConfigs[Number(idStr)];
      if (!base) return false;
      if (config.checked !== base.checked) return true;
      return config.checked && String(config.valorcomparacion || "") !== String(base.valorcomparacion || "");
    }).length + (calcularExpresionFinal() !== normalizarExpresionAgrupacion(baseExpresion) ? 1 : 0);

  const termino = searchTerm.trim().toLowerCase();
  const cdasVisibles = cdasEnPantalla
    .filter((cda) => !isReadOnly || cdaConfigs[getCdaId(cda)]?.checked)
    .filter(
      (cda) =>
        !termino ||
        String(getCdaProperty(cda, "descripcion")).toLowerCase().includes(termino) ||
        String(getCdaProperty(cda, "expresion")).toLowerCase().includes(termino),
    )
    .sort((a, b) => {
      const aInicial = cdaConfigs[getCdaId(a)]?.initiallyChecked ? 1 : 0;
      const bInicial = cdaConfigs[getCdaId(b)]?.initiallyChecked ? 1 : 0;
      return bInicial - aInicial;
    });

  const cantidadActivos = cdasEnPantalla.filter((cda) => cdaConfigs[getCdaId(cda)]?.checked).length;
  const expresionVista =
    agrupacionType === "custom" ? expresionAgrupacion.trim() : checkedIds.map((id) => `cda${id}`).join(` ${agrupacionType} `);

  const opcionesAgrupacion = [
    { valor: "and", etiqueta: "Todos", contador: "AND" },
    { valor: "or", etiqueta: "Al menos uno", contador: "OR" },
    {
      valor: "custom",
      etiqueta: "Expresión propia",
      accion:
        agrupacionType === "custom" && !isReadOnly
          ? { icono: <FiX />, etiqueta: "Quitar la expresión propia", onClick: quitarExpresion, deshabilitada: isSaving }
          : undefined,
    },
  ].map((o) => ({ ...o, deshabilitada: (isReadOnly || isSaving) && o.valor !== agrupacionType }));

  if (isErrorTodos || isErrorGrupo) {
    return (
      <EstadoVacio
        icon={FiAlertCircle}
        tono="error"
        title="No se pudieron traer los CDAs"
        message="No se muestra el listado para evitar vincular algo que ya podría estar vinculado."
        actionLabel="Reintentar"
        onAction={() => {
          if (isErrorTodos) refetchTodos();
          if (isErrorGrupo) refetchGrupo();
        }}
      />
    );
  }

  const vacio =
    allCdasListSinAcotar.length === 0 ? (
      <EstadoVacio tamano="sm" borde={false} message="No hay CDAs creados en el sistema." />
    ) : termino ? (
      <EstadoVacio tamano="sm" borde={false} icon={FiSearch} message="Ningún criterio coincide con la búsqueda." />
    ) : isReadOnly ? (
      <EstadoVacio tamano="sm" borde={false} message="Esta cadena no valida ningún criterio en esta pantalla." />
    ) : (
      <EstadoVacio
        tamano="sm"
        borde={false}
        message="Ningún CDA está vinculado a esta pantalla. Activá «Todo el catálogo» o creá uno en CDAs globales."
      />
    );

  const pie = (cantidadCambios > 0 || editorAbierto) && (
    <>
      <span className={styles.estadoPie}>
        {cantidadCambios > 0 && (
          <span className={styles.pendientes}>
            <PuntoEstado tono="acento" />
            {cantidadCambios} cambio{cantidadCambios !== 1 ? "s" : ""} sin guardar
          </span>
        )}
        {motivoBloqueo && <span className={styles.bloqueo}>{motivoBloqueo}</span>}
      </span>
      <Button type="button" variant="neutro" tamano="sm" icono={<FiRotateCcw />} onClick={handleReset} disabled={isSaving}>
        Descartar
      </Button>
      <ConPermiso tarea={TAREAS.CdasPorCadena} control="btnGuardarVinculacion">
        <Button type="button" variant="primario" tamano="sm" icono={<FiSave />} onClick={handleSaveVinculacion} isLoading={isSaving} disabled={Boolean(motivoBloqueo)} title={motivoBloqueo || undefined}>
          Guardar cambios
        </Button>
      </ConPermiso>
    </>
  );

  const evalua = (() => {
    if (agrupacionType === "custom") {
      return (
        <>
          {expresionInvalida ? (
            <span className={styles.evaluaError} title={validacionAplicada.errores.join(" ")}>
              <FiAlertCircle aria-hidden="true" />
              La expresión tiene errores
            </span>
          ) : (
            <>
              <span className={styles.evaluaTexto}>Se evalúa</span>
              <code title={expresionAgrupacion}>{expresionAgrupacion}</code>
              {validacionAplicada.advertencias.length > 0 && (
                <span className={styles.evaluaAviso} title={validacionAplicada.advertencias[0]} aria-label={validacionAplicada.advertencias[0]}>
                  <FiAlertTriangle aria-hidden="true" />
                </span>
              )}
            </>
          )}
          {!isReadOnly && (
            <Button type="button" variant="suave" tamano="sm" icono={<FiEdit2 />} onClick={abrirEditor} disabled={isSaving}>
              Editar
            </Button>
          )}
        </>
      );
    }
    if (!expresionVista) return <span className={styles.evaluaTexto}>Activá al menos un criterio para armar la regla.</span>;
    return (
      <>
        <span className={styles.evaluaTexto}>Se evalúa</span>
        <code title={expresionVista}>{expresionVista}</code>
      </>
    );
  })();

  const editorExpresion = (
    <div className={styles.editor} role="group" aria-labelledby="expresion-agrupacion-titulo">
      <div className={styles.editorEncabezado}>
        <span className={styles.editorTitulo}>
          <label id="expresion-agrupacion-titulo" htmlFor="expresion-agrupacion-textarea">
            Expresión propia
          </label>
          <InfoTooltip tamano="sm" label="Cómo escribir la expresión" texto={AYUDA_EXPRESION} />
          {borradorCambiado && (
            <Badge tono="acento" tamano="sm">
              Sin aplicar
            </Badge>
          )}
        </span>
        <span className={styles.editorAcciones}>
          <span className={styles.editorAtajos}>
            <kbd>Ctrl</kbd> + <kbd>Enter</kbd> aplica · <kbd>Esc</kbd> cierra
          </span>
          <BotonCerrar tamano="sm" variant="fantasma" etiqueta="Cerrar el editor de expresión" onClick={pedirCierre} />
        </span>
      </div>
      <textarea
        id="expresion-agrupacion-textarea"
        ref={campoExpresionRef}
        className={`${styles.expresionCampo} ${mostrarErroresBorrador ? styles.expresionCampoError : ""}`}
        aria-invalid={mostrarErroresBorrador}
        aria-describedby={mostrarErroresBorrador || validacionBorrador.advertencias.length > 0 ? "expresion-agrupacion-validacion" : undefined}
        spellCheck={false}
        value={borrador ?? ""}
        onChange={(e) => setBorrador(e.target.value)}
        onKeyDown={alTeclearEnExpresion}
        placeholder="Ej: cda1042 and cda1043 or cda1044"
        disabled={isSaving}
      />
      {mostrarErroresBorrador ? (
        <Aviso tono="error" id="expresion-agrupacion-validacion">
          {validacionBorrador.errores.map((error) => (
            <span key={error} className={styles.validacionLinea}>
              {error}
            </span>
          ))}
        </Aviso>
      ) : (
        validacionBorrador.advertencias.length > 0 && (
          <Aviso tono="advertencia" id="expresion-agrupacion-validacion">
            {validacionBorrador.advertencias.map((aviso) => (
              <span key={aviso} className={styles.validacionLinea}>
                {aviso}
              </span>
            ))}
          </Aviso>
        )
      )}
      <div className={styles.editorBase}>
        <div className={styles.insertar}>
          <span className={styles.insertarTitulo}>Insertar</span>
          {checkedIds.length === 0 && <span className={styles.insertarVacio}>Activá criterios en la tabla para usarlos acá.</span>}
          {checkedIds.map((id) => {
            const encontrado = allCdasListSinAcotar.find((c) => getCdaId(c) === id);
            const usado = idsEnBorrador.has(id);
            const descripcion = encontrado ? getCdaProperty(encontrado, "descripcion") : `Criterio ${id}`;
            return (
              <button
                type="button"
                key={id}
                className={`${styles.ficha} ${usado ? styles.fichaUsada : ""}`}
                title={usado ? `${descripcion} (ya está en la expresión)` : descripcion}
                aria-label={`Insertar cda${id}: ${descripcion}`}
                onClick={() => insertTextAtCursor(`cda${id}`)}
                disabled={isSaving}
              >
                {usado && <FiCheck aria-hidden="true" />}
                cda{id}
              </button>
            );
          })}
          <span className={styles.insertarSeparador} aria-hidden="true" />
          {["and", "or", "(", ")"].map((op) => (
            <button
              type="button"
              key={op}
              className={`${styles.ficha} ${styles.fichaOperador}`}
              onClick={() => insertTextAtCursor(op)}
              disabled={isSaving}
            >
              {op}
            </button>
          ))}
          <button
            type="button"
            className={`${styles.ficha} ${styles.fichaOperador}`}
            onClick={borrarTokenAnterior}
            disabled={isSaving || !borrador}
            aria-label="Borrar lo anterior al cursor"
            title="Borra la selección o lo que está justo antes del cursor"
          >
            <FiDelete aria-hidden="true" />
          </button>
        </div>
        <div className={styles.editorPie}>
          <Button type="button" variant="neutro" tamano="sm" onClick={pedirCierre} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="button" variant="primario" tamano="sm" icono={<FiCheck />} onClick={aplicarBorrador} disabled={!borradorAplicable || isSaving}>
            Aplicar expresión
          </Button>
        </div>
      </div>
    </div>
  );

  const barra = editorAbierto ? (
    editorExpresion
  ) : (
    <div className={styles.barra}>
      <div className={styles.grupo}>
        <span className={styles.grupoEtiqueta}>
          Regla de aprobación
          <InfoTooltip tamano="sm" label="Cómo funciona la regla de aprobación" texto={AYUDA_REGLA} />
        </span>
        <Pestanas
          modo="filtro"
          etiqueta="Regla de aprobación"
          valor={agrupacionType}
          onChange={cambiarRegla}
          opciones={opcionesAgrupacion}
        />
      </div>
      <div className={styles.evalua}>{evalua}</div>
        <div className={styles.herramientas}>
        <div className={`${styles.grupo} ${styles.grupoCriterios}`}>
          <span className={styles.grupoEtiqueta}>
            Criterios
            {isLoading ? (
              <Skeleton className={styles.conteo} width="5rem" height="0.75rem" />
            ) : (
              <span className={styles.conteo}>
                <strong>{cantidadActivos}</strong> de {cdasEnPantalla.length} activos
              </span>
            )}
          </span>
          <CampoBusqueda
            className={styles.buscador}
            placeholder="Buscar por nombre o expresión"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onLimpiar={() => setSearchTerm("")}
            aria-label="Buscar criterio por nombre o expresión"
          />
        </div>
        {!isReadOnly && (
          <span className={styles.catalogo}>
            <Switch
              tamano="sm"
              label="Mostrar todo el catálogo"
              checked={mostrarTodosLosCdas}
              onChange={setMostrarTodosLosCdas}
            />
            <InfoTooltip tamano="sm" label="Qué muestra todo el catálogo" texto={AYUDA_CATALOGO} />
          </span>
        )}
        </div>
    </div>
  );

  return (
    <div className={styles.panel}>
      {isLoading ? (
        <TablaCargando isReadOnly={isReadOnly} barra={barra} />
      ) : (
      <Tabla
        columnas={isReadOnly ? COLUMNAS_LECTURA : COLUMNAS}
        etiqueta="Criterios de aceptación de la pantalla"
        className={styles.tabla}
        barra={barra}
        mostrarVacio={cdasVisibles.length === 0}
        vacio={vacio}
      >
        {cdasVisibles.map((cda) => {
          const id = getCdaId(cda);
          if (id === undefined) return null;
          const config = cdaConfigs[id] || getDefaultConfigFor(id);
          const descripcion = getCdaProperty(cda, "descripcion");
          const valorGlobal = String(getCdaProperty(cda, "valorcomparacion") || "");
          const valorGuardado = String(baseConfigs[id]?.valorcomparacion || "");
          const valor = String(config.valorcomparacion || "");
          const integracion = integracionDe(config.expresion);
          const apagadoGlobal = !esCdaActivoEstricto(cda);

          let indicador = null;
          if (config.checked && valor !== valorGuardado) {
            indicador = { tono: "acento", texto: `Cambiado, antes ${valorGuardado || "vacío"}` };
          } else if (valor !== valorGlobal) {
            indicador = { tono: "neutro", texto: `Propio de la cadena, el global es ${valorGlobal || "vacío"}` };
          }

          return (
            <FilaTabla key={id} className={config.checked ? "" : styles.filaApagada}>
              {!isReadOnly && (
                <td>
                  <Switch tamano="sm" checked={config.checked} onChange={() => handleToggleCda(id)} disabled={isSaving} etiqueta={`Validar: ${descripcion}`} />
                </td>
              )}
              <td>
                <div className={styles.criterio}>
                  <div className={styles.criterioTitulo}>
                    <strong>{descripcion}</strong>
                    {apagadoGlobal && (
                      <Badge
                        forma="tag"
                        tono="advertencia"
                        icono={<FiAlertTriangle />}
                        title="Está apagado en CDAs globales: aunque esté vinculado, no se evalúa hasta que se reactive."
                      >
                        Apagado global
                      </Badge>
                    )}
                  </div>
                  <span className={styles.rechazo} title={config.mensajerechazo || undefined}>
                    {config.mensajerechazo ? `Si no cumple: “${config.mensajerechazo}”` : "Sin mensaje de rechazo"}
                  </span>
                </div>
              </td>
              <td>
                <div className={styles.regla} title="Se define en CDAs globales">
                  {integracion && <Badge>{integracion}</Badge>}
                  <code className={styles.reglaExpresion} title={config.expresion}>
                    {config.expresion}
                  </code>
                  <span className={styles.operador}>{config.simbolocomparacion}</span>
                </div>
              </td>
              <td>
                <div className={styles.valor}>
                  {isReadOnly ? (
                    <span className={styles.valorLectura}>{valor || "—"}</span>
                  ) : (
                    <InputSimple
                      tamano="sm"
                      hideErrorSpace
                      sinIconos
                      value={valor}
                      onChange={(v) => handleValueChange(id, v)}
                      disabled={!config.checked || isSaving}
                      placeholder="Valor"
                      aria-label={`Valor en esta cadena: ${descripcion}`}
                    />
                  )}
                  <span
                    className={styles.indicador}
                    role={indicador ? "img" : undefined}
                    aria-label={indicador?.texto}
                    title={indicador?.texto}
                  >
                    {indicador && <PuntoEstado tono={indicador.tono} />}
                  </span>
                </div>
              </td>
            </FilaTabla>
          );
        })}
      </Tabla>
      )}

      {!isReadOnly && contenedorPie && createPortal(pie, contenedorPie)}

      <ConfirmacionModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmSaveVinculacion}
        titulo="Guardar los criterios de la cadena"
        mensaje={`Se guardan ${cantidadCambios} cambio${cantidadCambios !== 1 ? "s" : ""} en los criterios de ${activeItem?.denominacion || "la cadena"}.`}
        confirmText="Guardar"
        cancelText="Cancelar"
        isLoading={isSaving}
      />

      <ConfirmacionModal
        isOpen={confirmarCierre}
        onClose={() => setConfirmarCierre(false)}
        onConfirm={cerrarEditor}
        titulo="Descartar la expresión"
        mensaje="La expresión tiene cambios sin aplicar. Si cerrás el editor, se pierden."
        confirmText="Descartar"
        cancelText="Seguir editando"
        tono="advertencia"
      />
    </div>
  );
};

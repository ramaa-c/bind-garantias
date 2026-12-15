import { useQuery } from "@tanstack/react-query";

import { useEmpresaActiva } from "./useEmpresaActiva";
import { useRequisitos } from "./useRequisitos";
import { useObtenerDatosSocioLegajo, useEstadoCdaTerceros } from "./useTerceros";
import { useTiposRelacionSocioActivos } from "./useTipoRelacionSocio";
import { socioArchivoService } from "../services/socioArchivoService";
import { useCadenaActiva } from "./useCadenaActiva";
import { useTituloDocumento } from "./useTipoDocumentoArchivo";
import { useDocumentosPorRelacion } from "./useDocumentosPorRelacion";
import {
  RELACION_ACCIONISTA_ID,
  RELACION_AGENTE_BOLSA_ID,
  RELACION_APODERADO_ID,
  RELACION_REPRESENTANTE_LEGAL_ID,
  RELACION_FIADOR_ID,
  IDS_RELACIONES_TERCEROS_BASE,
} from "../constants/tiposRelacionSocio";
import {
  documentosRequeridosDeTercero,
  estadoDocumentacionTercero,
  mensajeFaltaDocumento,
  soloArchivosEmpresa,
} from "../utils/documentacionTerceros";
import {
  normalizarCatalogoActivo,
  resolverRelacionesBaseActivas,
} from "../utils/relacionesTercerosUtils";


const erroresDocumentacion = (persona, archivosBackend, { requeridos = [], tituloDe } = {}) => {
  if (requeridos.length === 0) return [];
  const { faltantes } = estadoDocumentacionTercero({ requeridos, archivos: archivosBackend, persona, tituloDe });
  return faltantes.map((documento) => `${mensajeFaltaDocumento(documento, persona.nombre)}.`);
};

const validarContactoDomicilioYDocumentacion = (persona, archivosBackend, etiqueta, documentacion) => {
  const errores = [];
  const sEmail = persona.email || persona.mail || persona.Mail || "";
  const sCel = persona.celular || persona.telefono || persona.Telefono || "";
  const sDir = persona.direccion || persona.calle || "";
  const sProv = persona.provincia || persona.provinciaid || "";

  if (!sEmail || !sCel || !sDir || !sProv) {
    errores.push(`El ${etiqueta} ${persona.nombre} tiene datos de contacto o domicilio incompletos.`);
  }

  const cuitLimpio = String(persona.cuit || "").replace(/\D/g, "");
  if (!cuitLimpio) {
    errores.push(`El ${etiqueta} ${persona.nombre} no posee CUIT válido.`);
  }
  errores.push(...erroresDocumentacion(persona, archivosBackend, documentacion));

  return errores;
};

// En modo admin (EmpresaDetalle.jsx) no hay ni usuario logueado como cliente
// ni :cadenaSlug en la ruta, así que socioIdActivo/tipoPersonaId/nombreEmpresa
// y la cadena de valor se reciben ya resueltos (la cadena se detecta del
// historial de CDAs del socio, ver detectarCadenaValorId en utils/executeCda.js)
// en vez de salir de useEmpresaActiva/useParams.
const ORDEN_SECCIONES = ["accionistas", "representanteLegal", "apoderados", "agentesBolsa"];

export const rutaLegajoDeSeccion = (seccion, terceros = []) => {
  if (!seccion) return "/legajo";
  const tercero = terceros.find((t) => t.seccion === seccion)?.id;
  return tercero ? `/legajo?seccion=${seccion}&tercero=${tercero}` : `/legajo?seccion=${seccion}`;
};

const rutaLegajoPendiente = (secciones, terceros) => rutaLegajoDeSeccion(secciones[0], terceros);

const ordenarSecciones = (claves) =>
  [...claves].sort((a, b) => {
    const ia = ORDEN_SECCIONES.indexOf(a);
    const ib = ORDEN_SECCIONES.indexOf(b);
    return (ia < 0 ? ORDEN_SECCIONES.length : ia) - (ib < 0 ? ORDEN_SECCIONES.length : ib);
  });

export const useValidacionLegajo = ({
  adminMode = false,
  socioIdActivo: socioIdOverride,
  tipoPersonaId: tipoPersonaIdOverride,
  nombreEmpresa: nombreEmpresaOverride,
  cadenaId: cadenaIdOverride,
} = {}) => {
  const empresaActiva = useEmpresaActiva(adminMode);
  const { cadenaId: cadenaActivaId } = useCadenaActiva();

  const socioIdActivo = adminMode ? socioIdOverride : empresaActiva.socioIdActivo;
  const tipoPersonaId = adminMode ? tipoPersonaIdOverride : empresaActiva.tipoPersonaId;
  const nombreEmpresa = adminMode ? nombreEmpresaOverride : empresaActiva.nombreEmpresa;
  const cadenaId = adminMode ? Number(cadenaIdOverride) || null : cadenaActivaId;

  const { requisitos, isLoading: loadingRequisitos } = useRequisitos(
    cadenaId,
    tipoPersonaId,
    nombreEmpresa
  );

  const { data: socioLegajoData, isLoading: loadingLegajo } =
    useObtenerDatosSocioLegajo(socioIdActivo);

  // Catálogo curado (api/TipoRelacionSocio): ninguna de las 4 relaciones
  // con sección propia de siempre se asume disponible - si el admin no la
  // activó para este ambiente, su bloque de validación de más abajo se
  // salta entero (no cuenta como requisito, aunque la parametrización de la
  // cadena diga "Obligatorio" con un dato viejo). Cualquier ID que no sea
  // uno de esos 4 se valida con la misma lógica en el loop genérico.
  const { data: catalogoActivosData, isLoading: loadingCatalogoActivo } =
    useTiposRelacionSocioActivos();
  const catalogoActivo = normalizarCatalogoActivo(catalogoActivosData);
  const relacionesBaseActivas = resolverRelacionesBaseActivas(catalogoActivo);
  const clavesBaseActivas = new Set(relacionesBaseActivas.map((r) => r.clave));
  const catalogoExtra = catalogoActivo.filter(
    (it) => !IDS_RELACIONES_TERCEROS_BASE.includes(it.id),
  );
  const porTipoRelacion = socioLegajoData?.porTipoRelacion || {};

  // Un accionista/representante/apoderado con el CDA rechazado no cuenta
  // como completo (ver más abajo) — el legajo queda inválido hasta que se
  // reejecute y pase, momento en el cual LegajoUniversalBar migra solo.
  const { data: estadoCdaMap, isLoading: loadingEstadoCda } = useEstadoCdaTerceros([
    ...(socioLegajoData?.accionistas || []).map((a) => a.id),
    ...(socioLegajoData?.representantes || []).map((r) => r.id),
    ...Object.values(porTipoRelacion).flat().map((r) => r.id),
  ], cadenaId);

  const tituloDe = useTituloDocumento();
  const { configuracion: configuracionDocumentos, isLoading: loadingDocumentosTerceros } = useDocumentosPorRelacion();

  const { data: archivosBackend = [], isLoading: loadingArchivos } = useQuery({
    queryKey: ["socioArchivos", socioIdActivo],
    queryFn: () => socioArchivoService.obtenerArchivos(socioIdActivo, true),
    enabled: !!socioIdActivo,
    staleTime: 1000 * 60 * 5,
  });

  // ⚠️ loadingEstadoCda tiene que estar acá: si no, cuando socioLegajoData
  // refresca (ej. se acaba de agregar un accionista) pero el estado CDA de
  // ese tercero todavía no llegó, isValid puede computar en `true` con un
  // mapa incompleto (el nuevo tercero no figura como "rechazado" porque
  // todavía no se sabe nada de él) — eso alcanzó a disparar la migración
  // automática de LegajoUniversalBar antes de que la card se pintara de
  // rojo. Confirmado en vivo (2026-08-07).
  const isLoading =
    loadingRequisitos ||
    loadingLegajo ||
    loadingArchivos ||
    loadingEstadoCda ||
    loadingCatalogoActivo ||
    loadingDocumentosTerceros;

  if (isLoading || !requisitos) {
    return {
      isValid: false,
      errores: [],
      totalRequisitos: 0,
      requisitosCompletados: 0,
      completitudPorRelacionExtra: {},
      documentosFaltantes: [],
      seccionesFaltantes: [],
      tercerosFaltantes: [],
      rutaLegajoPendiente: "/legajo",
      isLoading: true,
      cadenaId,
    };
  }

  const archivosEmpresa = soloArchivosEmpresa(archivosBackend);
  const requeridosDe = (persona, tipoRelacionSocioId) => ({
    requeridos: documentosRequeridosDeTercero(configuracionDocumentos, tipoRelacionSocioId),
    tituloDe,
  });

  const errores = [];
  const erroresDocumentos = [];
  const erroresLegajo = [];
  const documentosFaltantes = [];
  const seccionesFaltantes = [];
  const tercerosFaltantes = [];
  let totalRequisitos = 0;
  let totalDocumentosObligatorios = 0;
  let totalLegajoObligatorios = 0;
  let requisitosCompletados = 0;

  // 1. Validar documentos obligatorios (valor === 1)
  if (requisitos.documentos) {
    Object.entries(requisitos.documentos).forEach(([key, val]) => {
      if (val === 1) {
        totalRequisitos++;
        totalDocumentosObligatorios++;
        const tipoId = socioArchivoService.TIPO_DOCUMENTO_MAP[key];
        const tieneDoc = archivosEmpresa.some(
          (a) => a.tipodocumentoarchivoid === tipoId
        );

        if (tieneDoc) {
          requisitosCompletados++;
        } else {
          const docTitle = tituloDe(key) || key;
          const msg = `Falta subir el documento obligatorio: ${docTitle}.`;
          errores.push(msg);
          erroresDocumentos.push(msg);
          documentosFaltantes.push(key);
        }
      }
    });
  }

  // Completitud por sección de relaciones, expuesta para que el badge
  // "Obligatorio" de SociosLegajo pase a verde cuando ya no falta nada
  // (mismo criterio que el badge de documentos en DocumentosLegajo).
  let accionistasCompletos = false;
  let apoderadosCompletos = false;
  let representanteLegalCompletos = false;
  let agentesBolsaCompletos = false;
  const completitudPorRelacionExtra = {};

  // 2. Validar relaciones obligatorias (valor === 1)
  if (requisitos.relaciones) {
    const accionistas = socioLegajoData?.accionistas || [];
    const representantes = socioLegajoData?.representantes || [];
    const agentesBolsa = socioLegajoData?.agentesBolsa || [];

    // Accionistas: no aplica estructuralmente a Persona Física (una persona
    // no puede ser accionista de sí misma). Se ignora este requisito para
    // tipoPersonaId=1 sin importar lo que diga la configuración de la
    // cadena — evita que un dato mal guardado (Requerimiento=1 para
    // TipoPersonaID=1) deje a una persona física bloqueada pidiendo un dato
    // que ni siquiera tiene dónde completar (la pestaña de accionistas no
    // se muestra para física, ver tabsDisponibles en SociosLegajo).
    if (requisitos.relaciones.accionistas === 1 && Number(tipoPersonaId) !== 1 && clavesBaseActivas.has("accionistas")) {
      totalRequisitos++;
      totalLegajoObligatorios++;
      let accionistasValidos = true;
      const erroresAccionistas = [];

      if (accionistas.length === 0) {
        accionistasValidos = false;
        erroresAccionistas.push("Debe registrar la composición accionaria (Accionistas).");
      } else {
        // Un accionista con el CDA rechazado no cuenta para la sumatoria
        // (queda "afuera" hasta que se reejecute y pase) — ver
        // AccionistasSection, que lo muestra en rojo.
        const accionistasRechazados = accionistas.filter(
          (s) => estadoCdaMap?.get(Number(s.id)) === "rechazado"
        );

        // Validar participación = 100%
        const totalParticipacion = Number(
          accionistas
            .filter((s) => estadoCdaMap?.get(Number(s.id)) !== "rechazado")
            .reduce((acc, s) => acc + Number(s.participacion || 0), 0)
            .toFixed(2)
        );

        if (totalParticipacion !== 100) {
          accionistasValidos = false;
          erroresAccionistas.push(
            `La sumatoria de las participaciones de los accionistas debe ser exactamente 100% (actual: ${totalParticipacion}%).`
          );
        }

        if (accionistasRechazados.length > 0) {
          accionistasValidos = false;
          accionistasRechazados.forEach((s) => {
            tercerosFaltantes.push({ seccion: "accionistas", id: s.id });
            erroresAccionistas.push(
              `El accionista ${s.nombre} no pasó los Criterios de Aceptación — un administrador debe reintentarlo.`
            );
          });
        }

        // Validar datos de contacto, domicilio, CUIT y DNI para cada accionista
        accionistas.forEach((socio) => {
          const erroresSocio = validarContactoDomicilioYDocumentacion(
            socio,
            archivosBackend,
            "accionista",
            requeridosDe(socio, RELACION_ACCIONISTA_ID),
          );
          if (erroresSocio.length > 0) {
            accionistasValidos = false;
            tercerosFaltantes.push({ seccion: "accionistas", id: socio.id });
            erroresAccionistas.push(...erroresSocio);
          }
        });
      }

      accionistasCompletos = accionistasValidos;
      if (accionistasValidos) {
        requisitosCompletados++;
      } else {
        errores.push(...erroresAccionistas);
        erroresLegajo.push(...erroresAccionistas);
        seccionesFaltantes.push("accionistas");
      }
    }

    // Apoderado (TipoRelacionSocioID 210) - aplica tanto a Persona Física
    // como Jurídica. Antes se validaba junto con Representante Legal bajo
    // una sola clave "representantes"; ahora son requisitos independientes
    // (ver requisitosService.js).
    const esFisica = Number(tipoPersonaId) === 1;
    const apoderados = representantes.filter((r) => Number(r.rolId) === RELACION_APODERADO_ID);
    if (requisitos.relaciones.apoderados === 1 && clavesBaseActivas.has("apoderados")) {
      totalRequisitos++;
      totalLegajoObligatorios++;
      let apoderadosValidos = true;
      const erroresApoderados = [];

      if (apoderados.length === 0) {
        apoderadosValidos = false;
        erroresApoderados.push("Debe registrar al menos un Apoderado.");
      } else {
        apoderados.forEach((rep) => {
          const erroresRep = validarContactoDomicilioYDocumentacion(
            rep,
            archivosBackend,
            "apoderado",
            requeridosDe(rep, RELACION_APODERADO_ID),
          );
          if (erroresRep.length > 0) {
            apoderadosValidos = false;
            tercerosFaltantes.push({ seccion: "apoderados", id: rep.id });
            erroresApoderados.push(...erroresRep);
          }
          if (estadoCdaMap?.get(Number(rep.id)) === "rechazado") {
            apoderadosValidos = false;
            tercerosFaltantes.push({ seccion: "apoderados", id: rep.id });
            erroresApoderados.push(
              `El apoderado ${rep.nombre} no pasó los Criterios de Aceptación — un administrador debe reintentarlo.`
            );
          }
        });
      }

      apoderadosCompletos = apoderadosValidos;
      if (apoderadosValidos) {
        requisitosCompletados++;
      } else {
        errores.push(...erroresApoderados);
        erroresLegajo.push(...erroresApoderados);
        seccionesFaltantes.push("apoderados");
      }
    }

    // Representante Legal (TipoRelacionSocioID 230) - no aplica a Persona
    // Física (no tiene "representante legal", solo apoderado). Se ignora
    // este requisito para tipoPersonaId=1 sin importar lo que diga la
    // configuración, mismo criterio que ya se usa para Accionistas.
    const representantesLegales = representantes.filter((r) => Number(r.rolId) === RELACION_REPRESENTANTE_LEGAL_ID);
    if (requisitos.relaciones.representanteLegal === 1 && !esFisica && clavesBaseActivas.has("representanteLegal")) {
      totalRequisitos++;
      totalLegajoObligatorios++;
      let repLegalValidos = true;
      const erroresRepLegal = [];

      if (representantesLegales.length === 0) {
        repLegalValidos = false;
        erroresRepLegal.push("Debe registrar al menos un Representante Legal.");
      } else {
        representantesLegales.forEach((rep) => {
          const erroresRep = validarContactoDomicilioYDocumentacion(
            rep,
            archivosBackend,
            "representante legal",
            requeridosDe(rep, RELACION_REPRESENTANTE_LEGAL_ID),
          );
          if (erroresRep.length > 0) {
            repLegalValidos = false;
            tercerosFaltantes.push({ seccion: "representanteLegal", id: rep.id });
            erroresRepLegal.push(...erroresRep);
          }
          if (estadoCdaMap?.get(Number(rep.id)) === "rechazado") {
            repLegalValidos = false;
            tercerosFaltantes.push({ seccion: "representanteLegal", id: rep.id });
            erroresRepLegal.push(
              `El representante legal ${rep.nombre} no pasó los Criterios de Aceptación — un administrador debe reintentarlo.`
            );
          }
        });
      }

      representanteLegalCompletos = repLegalValidos;
      if (repLegalValidos) {
        requisitosCompletados++;
      } else {
        errores.push(...erroresRepLegal);
        erroresLegajo.push(...erroresRepLegal);
        seccionesFaltantes.push("representanteLegal");
      }
    }

    // Agentes de Bolsa
    if (requisitos.relaciones.agentesBolsa === 1 && clavesBaseActivas.has("agentesBolsa")) {
      totalRequisitos++;
      totalLegajoObligatorios++;
      let agentesBolsaValidos = true;
      const erroresAgentes = [];

      if (agentesBolsa.length === 0) {
        agentesBolsaValidos = false;
        erroresAgentes.push("Debe registrar al menos un Agente de Bolsa.");
      } else {
        agentesBolsa.forEach((agente) => {
          if (!agente.nrosubcuentacaja) {
            agentesBolsaValidos = false;
            tercerosFaltantes.push({ seccion: "agentesBolsa", id: agente.id });
            erroresAgentes.push(
              `El agente de bolsa ${agente.nombre} no tiene cargada la Cuenta Comitente (Nro Subcuenta Caja).`
            );
          }
          const docsFaltantes = erroresDocumentacion(
            agente,
            archivosBackend,
            requeridosDe(agente, RELACION_AGENTE_BOLSA_ID),
          );
          if (docsFaltantes.length > 0) {
            agentesBolsaValidos = false;
            tercerosFaltantes.push({ seccion: "agentesBolsa", id: agente.id });
            erroresAgentes.push(...docsFaltantes);
          }
        });
      }

      agentesBolsaCompletos = agentesBolsaValidos;
      if (agentesBolsaValidos) {
        requisitosCompletados++;
      } else {
        errores.push(...erroresAgentes);
        erroresLegajo.push(...erroresAgentes);
        seccionesFaltantes.push("agentesBolsa");
      }
    }

    // Fiador obligatorio forzado (SGRPLUSPLA-137): mismo criterio que
    // SociosLegajo.jsx - persona física siempre, o jurídica con un único
    // accionista (SAS/SAU/sociedad unipersonal). Con 2+ accionistas el
    // backend ya los da de alta como fiadores automáticamente, así que ahí
    // rige la parametrización normal de la cadena (ver más abajo).
    const fiadorForzado = esFisica || accionistas.length === 1;
    const accionistaUnico = !esFisica && accionistas.length === 1 ? accionistas[0] : null;

    // Relaciones activadas dinámicamente desde /admin/relaciones-documentos
    // (ver TerceroRelacionSection) - misma lógica de validación que
    // Apoderado/Representante Legal: contacto + domicilio + CUIT, documentación y
    // CDA no rechazado.
    catalogoExtra.forEach((item) => {
      const etiqueta = item.descripcion || `relación #${item.id}`;
      const idKey = String(item.id);
      const esFiador = item.id === RELACION_FIADOR_ID;
      // El backend todavía no distingue el caso de accionista único
      // (pendiente del lado del backend, SGRPLUSPLA-137): sigue auto-creando
      // la relación de Fiador apuntando al mismo tercero que el accionista.
      // Se descarta acá, igual que en SociosLegajo.jsx, para que no cuente
      // como si ya hubiera un fiador real cargado.
      const personas = (porTipoRelacion[idKey] || []).filter(
        (p) => !(esFiador && accionistaUnico && Number(p.id) === Number(accionistaUnico.id)),
      );

      if (requisitos.relaciones[idKey] !== 1 && !(esFiador && fiadorForzado)) return;

      totalRequisitos++;
      totalLegajoObligatorios++;
      let extraValidos = true;
      const erroresExtra = [];

      if (personas.length === 0) {
        extraValidos = false;
        erroresExtra.push(`Debe registrar al menos un/a ${etiqueta}.`);
      } else {
        personas.forEach((persona) => {
          const erroresPersona = validarContactoDomicilioYDocumentacion(
            persona,
            archivosBackend,
            etiqueta,
            requeridosDe(persona, item.id),
          );
          if (erroresPersona.length > 0) {
            extraValidos = false;
            tercerosFaltantes.push({ seccion: String(idKey), id: persona.id });
            erroresExtra.push(...erroresPersona);
          }
          if (estadoCdaMap?.get(Number(persona.id)) === "rechazado") {
            extraValidos = false;
            tercerosFaltantes.push({ seccion: String(idKey), id: persona.id });
            erroresExtra.push(
              `${etiqueta} ${persona.nombre} no pasó los Criterios de Aceptación — un administrador debe reintentarlo.`,
            );
          }
          // Defensa adicional (ver también RepresentanteModal, que ya
          // bloquea esto al guardar): el fiador no puede ser la misma
          // persona que el accionista único.
          if (esFiador && accionistaUnico) {
            const cuitPersona = String(persona.cuit || "").replace(/\D/g, "");
            const cuitAccionista = String(accionistaUnico.cuit || "").replace(/\D/g, "");
            const emailPersona = String(persona.email || "").trim().toLowerCase();
            const emailAccionista = String(accionistaUnico.email || "").trim().toLowerCase();
            if (
              (cuitAccionista && cuitPersona === cuitAccionista) ||
              (emailAccionista && emailPersona === emailAccionista)
            ) {
              extraValidos = false;
              tercerosFaltantes.push({ seccion: String(idKey), id: persona.id });
              erroresExtra.push(
                `El fiador ${persona.nombre} no puede ser la misma persona que el accionista único.`,
              );
            }
          }
        });
      }

      completitudPorRelacionExtra[idKey] = extraValidos;
      if (extraValidos) {
        requisitosCompletados++;
      } else {
        errores.push(...erroresExtra);
        erroresLegajo.push(...erroresExtra);
        seccionesFaltantes.push(String(idKey));
      }
    });
  }

  const erroresUnicos = [...new Set(errores)];
  const isValid = erroresUnicos.length === 0;

  return {
    isValid,
    errores: erroresUnicos,
    totalRequisitos,
    totalDocumentosObligatorios,
    totalLegajoObligatorios,
    requisitosCompletados,
    tipoPersonaId,
    accionistasCompletos,
    apoderadosCompletos,
    representanteLegalCompletos,
    agentesBolsaCompletos,
    completitudPorRelacionExtra,
    isLoading: false,
    faltanDocumentos: erroresDocumentos.length > 0,
    faltanLegajo: erroresLegajo.length > 0,
    documentosFaltantes,
    seccionesFaltantes: ordenarSecciones(seccionesFaltantes),
    tercerosFaltantes,
    rutaLegajoPendiente: rutaLegajoPendiente(ordenarSecciones(seccionesFaltantes), tercerosFaltantes),
    archivosBackend,
    socioLegajoData,
    requisitos,
    cadenaId,
  };
};

export default useValidacionLegajo;

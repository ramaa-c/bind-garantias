import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";

import { useQueryClient } from "@tanstack/react-query";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRequisitos } from "../../../../hooks/useRequisitos";
import { useObtenerDatosSocioLegajo } from "../../../../hooks/useTerceros";
import { useValidacionLegajo } from "../../../../hooks/useValidacionLegajo";
import { useSocioWebPorId, useActualizarSocio } from "../../../../hooks/useSocios";
import { AltaDatosEmpresaSchema } from "../../../../schemas/AltaDatosEmpresaSchema";
import {
  FiExternalLink,
  FiChevronDown,
  FiEdit2,
  FiMail,
  FiPhone,
  FiUserMinus,
  FiFileText,
  FiMapPin,
  FiBriefcase,
} from "react-icons/fi";
import { obtenerInicialesEmpresa } from "../../../../utils/empresaAvatar";
import { toast } from "sonner";
import { useEmpresaActiva } from "../../../../hooks/useEmpresaActiva";
import {
  useTamanioEmpresa,
  useSituacionBCRA,
  useTipoCanalComercializacion,
  useEstadoSocio,
} from "../../../../hooks/useCatalogos";
import { tercerosService } from "../../../../services/tercerosService";
import { socioArchivoService } from "../../../../services/socioArchivoService";
import styles from "./SociosLegajo.module.css";
import { TAREAS, OCULTO, HABILITADO, TEXTO_SIN_PERMISO } from "../../../../seguridad/permisos";
import { usePermisos } from "../../../../hooks/useSeguridad";

const CONTROL_TAB_TERCERO = {
  accionistas: "tabAccionistas",
  representanteLegal: "tabRepresentantes",
  apoderados: "tabApoderados",
  agentesBolsa: "tabAgentesBolsa",
  usuarios: "tabVincularUsuarios",
};
import { ConfirmacionModal } from "../../../ui/ConfirmacionModal/ConfirmacionModal";
import { PerfilModal } from "../PerfilModal/PerfilModal";
import FacturacionModal from "../FacturacionModal/FacturacionModal";
import { AccionistasSection } from "../DocumentosLegajo/components/AccionistasSection/AccionistasSection";
import { RepresentantesSection } from "../DocumentosLegajo/components/RepresentantesSection/RepresentantesSection";
import { ApoderadosSection } from "../DocumentosLegajo/components/ApoderadosSection/ApoderadosSection";
import { DocumentacionTercerosContext } from "../DocumentosLegajo/components/DocumentacionTercero/documentacionTercerosContext";
import { useTituloDocumento } from "../../../../hooks/useTipoDocumentoArchivo";
import { AgentesBolsaSection } from "../DocumentosLegajo/components/AgentesBolsaSection/AgentesBolsaSection";
import { VincularUsuarioSection } from "../DocumentosLegajo/components/VincularUsuarioSection/VincularUsuarioSection";
import { CadenaLegajoContext } from "../../../../context/cadenaLegajoContextObject";
import { LegajoAdminContext } from "../../../../context/legajoAdminContext";
import { TerceroRelacionSection } from "../DocumentosLegajo/components/TerceroRelacionSection/TerceroRelacionSection";
import { useCadenaActiva } from "../../../../hooks/useCadenaActiva";
import { useTiposRelacionSocioActivos } from "../../../../hooks/useTipoRelacionSocio";
import {
  RELACION_APODERADO_ID,
  RELACION_REPRESENTANTE_LEGAL_ID,
  RELACION_AGENTE_BOLSA_ID,
  RELACION_FIADOR_ID,
  IDS_RELACIONES_TERCEROS_BASE,
  RELACIONES_TERCEROS_BASE,
} from "../../../../constants/tiposRelacionSocio";
import {
  normalizarCatalogoActivo,
  resolverRelacionesBaseActivas,
} from "../../../../utils/relacionesTercerosUtils";
import { ESTRUCTURA_SOCIOS, ICONO_POR_SECCION, ICONO_SECCION_POR_DEFECTO } from "./SociosLegajo.constants";
import { EncabezadoLegajo } from "../EncabezadoLegajo/EncabezadoLegajo";
import { soloDigitos } from "../DocumentosLegajo/components/TerceroCard/terceroCardUtils";
import { Badge } from "../../../ui/Badge/Badge";
import { PuntoEstado } from "../../../ui/PuntoEstado/PuntoEstado";

const ID_POR_CLAVE_BASE = Object.fromEntries(
  RELACIONES_TERCEROS_BASE.map((r) => [r.clave, r.tipoRelacionSocioId]),
);


export function SociosLegajo({
  socioIdOverride,
  tipoPersonaIdOverride,
  nombreEmpresaOverride,
  adminMode = false,
  cadenaIdOverride,
  cuitOverride,
} = {}) {
  const empresaActiva = useEmpresaActiva(adminMode);

  const { socioIdActivo, tipoPersonaId, nombreEmpresa } = adminMode
    ? {
        socioIdActivo: socioIdOverride,
        tipoPersonaId: tipoPersonaIdOverride,
        nombreEmpresa: nombreEmpresaOverride,
      }
    : empresaActiva;

  // Datos de la pestaña "Perfil corporativo" (ver más abajo): siempre en
  // false/null en adminMode porque esa pestaña no se muestra ahí (ver
  // exclusión en tabsDisponibles) - useEmpresaActiva(true) ya devuelve estos
  // campos vacíos de por sí, así que no hace falta un ternario como el de
  // arriba.
  const {
    cuitActivo,
    direccion,
    numero,
    piso,
    departamento,
    partido,
    codigoPostal,
    email,
    emailFacturacion,
    telefono,
    telefono2,
    fechaCierreEjercicio,
    fechaInicioActividades,
    tamanioEmpresaId,
    situacionBcraId,
    tipoCanalComercializacionId,
    socioEstadoId,
  } = empresaActiva;

  // No hay un campo CadenaValorID en Socio: en modo admin la cadena llega ya
  // detectada desde afuera (EmpresaDetalle.jsx la infiere del historial de
  // CDAs del socio, ver detectarCadenaValorId). Sin detección, useRequisitos
  // cae solo al fallback por tipo de persona/sociedad (ver mismo criterio en
  // DocumentosLegajo).
  const { cadenaId: cadenaActivaId } = useCadenaActiva();
  const cadenaId = adminMode ? Number(cadenaIdOverride) || null : cadenaActivaId;
  const { requisitos } = useRequisitos(cadenaId, tipoPersonaId, nombreEmpresa);

  // Reutiliza la misma validación que ya decide si el legajo está completo,
  // para no duplicar el criterio (ver useValidacionLegajo para el manejo de
  // adminMode).
  const {
    accionistasCompletos,
    apoderadosCompletos,
    representanteLegalCompletos,
    agentesBolsaCompletos,
    completitudPorRelacionExtra,
  } = useValidacionLegajo({
    adminMode,
    socioIdActivo,
    tipoPersonaId,
    nombreEmpresa,
    cadenaId,
  });

  const completitudPorTab = {
    accionistas: accionistasCompletos,
    representanteLegal: representanteLegalCompletos,
    apoderados: apoderadosCompletos,
    agentesBolsa: agentesBolsaCompletos,
    ...completitudPorRelacionExtra,
  };

  const esPersonaFisica = Number(tipoPersonaId) === 1;
  const tituloTab = (doc) => doc.title;
  const infoTab = (doc) => doc.info;

  // Datos para el panel de "Perfil corporativo" (ver render más abajo) -
  // mismos catálogos/helpers que antes vivían en DocumentosLegajo.jsx,
  // trasladados acá junto con la pestaña.
  const { data: tamaniosEmpresa } = useTamanioEmpresa();
  const { data: situacionesBcra } = useSituacionBCRA();
  const { data: canalesComercializacion } = useTipoCanalComercializacion();
  const { data: estadosSocio } = useEstadoSocio();

  const resolverLabel = (opciones, id) => {
    if (id === undefined || id === null || Number(id) === 0) return null;
    const encontrada = (opciones || []).find((o) => o.value === String(id));
    return encontrada?.label || null;
  };

  const formatCuit = (cuit) => {
    const digitos = String(cuit || "").replace(/\D/g, "");
    if (digitos.length !== 11) return cuit || null;
    return `${digitos.slice(0, 2)}-${digitos.slice(2, 10)}-${digitos.slice(10)}`;
  };

  const formatFecha = (fecha) => {
    if (!fecha) return null;
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat("es-AR", { dateStyle: "medium" }).format(d);
  };

  const tamanioEmpresaLabel = resolverLabel(tamaniosEmpresa?.opciones, tamanioEmpresaId);
  const situacionBcraLabel = resolverLabel(situacionesBcra?.opciones, situacionBcraId);
  const canalComercializacionLabel = resolverLabel(
    canalesComercializacion?.opciones,
    tipoCanalComercializacionId,
  );
  const estadoSocioLabel = resolverLabel(estadosSocio?.opciones, socioEstadoId);

  const tipoPersonaLabel = esPersonaFisica
    ? "Persona Física"
    : Number(tipoPersonaId) === 10
      ? "Persona Jurídica"
      : null;

  const domicilioCompleto = useMemo(() => {
    const calleNumero = [direccion, numero].filter(Boolean).join(" ");
    const pisoDepto = [piso && `Piso ${piso}`, departamento && `Depto ${departamento}`]
      .filter(Boolean)
      .join(" ");
    return (
      [calleNumero, pisoDepto, partido, codigoPostal && `CP ${codigoPostal}`]
        .filter(Boolean)
        .join(", ") || null
    );
  }, [direccion, numero, piso, departamento, partido, codigoPostal]);

  // Ninguna de las 4 relaciones con pestaña propia de siempre (accionista/
  // representante legal/apoderado/agente de bolsa) se asume disponible: se
  // arman acá desde lo que el admin efectivamente activó en
  // /admin/relaciones-documentos (ver resolverRelacionesBaseActivas). Un
  // ambiente que todavía no cargó ninguna (ej. desa recién levantado) no
  // muestra esas pestañas - quedan vacías, no rotas. Mientras el catálogo
  // no terminó de cargar se las deja ver con el título estático de siempre
  // en vez de ocultarlas de golpe (evita el parpadeo típico de "aparece y
  // después desaparece" en el caso normal, donde sí están activadas).
  const { data: catalogoActivosData, isLoading: isLoadingCatalogoActivo } =
    useTiposRelacionSocioActivos();

  const catalogoActivo = useMemo(
    () => normalizarCatalogoActivo(catalogoActivosData),
    [catalogoActivosData],
  );

  const relacionesBaseActivas = useMemo(
    () => resolverRelacionesBaseActivas(catalogoActivo),
    [catalogoActivo],
  );
  // Ojo: `descripcionBasePorClave[clave]` puede ser `undefined` con la
  // clave igual presente (ej. Accionista sin activar en el catálogo, pero
  // siempre disponible - ver resolverRelacionesBaseActivas) - por eso la
  // disponibilidad se chequea contra este Set, nunca contra la verdad de la
  // descripción.
  const clavesBaseActivas = useMemo(
    () => new Set(relacionesBaseActivas.map((r) => r.clave)),
    [relacionesBaseActivas],
  );
  const descripcionBasePorClave = useMemo(
    () => Object.fromEntries(relacionesBaseActivas.map((r) => [r.clave, r.descripcion])),
    [relacionesBaseActivas],
  );

  // Se sube acá (antes vivía junto con el resto de socioLegajoData, más
  // abajo) porque tabsDisponibles necesita accionistas.length para decidir
  // fiadorForzado antes de armar las pestañas.
  const queryClient = useQueryClient();
  const { data: socioLegajoData, isLoading: loadingQuery } = useObtenerDatosSocioLegajo(socioIdActivo);
  const accionistas = socioLegajoData?.accionistas || [];

  // Fiador obligatorio forzado (SGRPLUSPLA-137): persona física siempre, o
  // jurídica con un único accionista (SAS/SAU/sociedad unipersonal) - en
  // ambos casos el fiador es una persona DISTINTA del titular/accionista, no
  // un dato opcional que dependa de la parametrización de la cadena. Con 2+
  // accionistas el backend ya los da de alta como fiadores automáticamente
  // (ver AltaOperacion/legajo) y ahí sí aplica la parametrización normal de
  // la cadena (Opcional/Obligatorio/No mostrar, según si el contrato es con
  // o sin fianza).
  const fiadorForzado = esPersonaFisica || accionistas.length === 1;
  const accionistaUnico = !esPersonaFisica && accionistas.length === 1 ? accionistas[0] : null;
  const cuitSocio = adminMode ? cuitOverride : cuitActivo;
  const coincidenciasProhibidasFiador = [
    cuitSocio && {
      cuit: cuitSocio,
      mensaje: "El fiador no puede ser el mismo CUIT que solicita la línea.",
    },
    accionistaUnico && {
      cuit: accionistaUnico.cuit,
      mensaje: "El fiador no puede ser la misma persona que el accionista único.",
      email: accionistaUnico.email,
      mensajeEmail: "El fiador no puede tener el mismo email que el accionista único.",
    },
  ].filter(Boolean);

  // Cualquier relación que el admin haya activado más allá de las 4 de
  // siempre se agrega acá como pestaña extra con TerceroRelacionSection -
  // siempre ANTES de "Vincular usuarios" (ver el splice más abajo), que
  // tiene que quedar última pase lo que pase.
  const tabsExtra = useMemo(() => {
    return catalogoActivo
      .filter((item) => !IDS_RELACIONES_TERCEROS_BASE.includes(item.id))
      .map((item) => ({
        category: "Legajo",
        key: String(item.id),
        title: item.descripcion || `Relación #${item.id}`,
        info: `Administración de "${item.descripcion || `Relación #${item.id}`}" habilitados para esta empresa.`,
      }));
  }, [catalogoActivo]);

  const tabsSegunRequisitos = useMemo(() => {
    const usuariosTab = ESTRUCTURA_SOCIOS.find((t) => t.key === "usuarios");
    const mappedBase = ESTRUCTURA_SOCIOS.filter((t) => t.key !== "usuarios").map((t) => {
      const idConocido = ID_POR_CLAVE_BASE[t.key];
      if (!idConocido) return t; // "perfil" - no es una relación de terceros
      const tituloVivo = descripcionBasePorClave[t.key];
      return tituloVivo ? { ...t, title: tituloVivo } : t;
    });

    // Fiador (SGRPLUSPLA-137) se saca del resto de las relaciones extra y se
    // inserta pegado a "Accionistas" en vez de ir al final con las demás -
    // están directamente relacionados (el fiador es el propio accionista
    // único, o uno de los accionistas cuando son varios). El resto de las
    // relaciones activadas dinámicamente sigue yendo después de las 4 con
    // sección fija, como siempre.
    const fiadorKey = String(RELACION_FIADOR_ID);
    const fiadorTab = tabsExtra.find((t) => t.key === fiadorKey);
    const restoTabsExtra = tabsExtra.filter((t) => t.key !== fiadorKey);
    const indiceAccionistas = mappedBase.findIndex((t) => t.key === "accionistas");

    const conFiadorInsertado = [...mappedBase];
    if (fiadorTab && indiceAccionistas !== -1) {
      conFiadorInsertado.splice(indiceAccionistas + 1, 0, fiadorTab);
    }

    let baseTabs = [
      ...conFiadorInsertado,
      ...restoTabsExtra,
      ...(usuariosTab ? [usuariosTab] : []),
    ];
    // "Perfil corporativo" es solo informativo para el cliente: en el panel
    // admin esos mismos datos ya se editan desde EmpresaDetalle.jsx.
    if (adminMode) {
      baseTabs = baseTabs.filter(t => t.key !== "perfil");
    } else {
      // "Vincular usuarios" dejó de ser una pestaña propia para el cliente -
      // ahora cuelga de "Perfil corporativo" (ver el render de isPerfil más
      // abajo). En adminMode sigue siendo su propia pestaña: ahí no existe
      // "perfil" (se filtra arriba) y admin no tiene otro lugar donde
      // ofrecer esta acción dentro de este mismo componente.
      baseTabs = baseTabs.filter(t => t.key !== "usuarios");
    }
    if (esPersonaFisica) {
      // Persona Física no tiene Representante Legal (230) - solo Apoderado
      // (210, ver tab "apoderados" más abajo), ni Accionistas (no puede ser
      // accionista de sí misma).
      baseTabs = baseTabs.filter(t => t.key !== "accionistas" && t.key !== "representanteLegal");
    }
    // Solo se muestra una relación base si el admin la activó en el
    // catálogo curado - mientras esa consulta sigue en curso se la deja
    // pasar (ver comentario más arriba).
    if (!isLoadingCatalogoActivo) {
      baseTabs = baseTabs.filter((t) => {
        const idConocido = ID_POR_CLAVE_BASE[t.key];
        return !idConocido || clavesBaseActivas.has(t.key);
      });
    }
    // Filtrar según los requisitos configurados - el Fiador forzado
    // (SGRPLUSPLA-137) ignora "No mostrar": es obligatorio sin importar la
    // parametrización de la cadena.
    return baseTabs.filter(t => {
      if (fiadorForzado && t.key === String(RELACION_FIADOR_ID)) return true;
      const configVal = requisitos?.relaciones?.[t.key];
      return configVal !== 0; // 0 = no mostrar
    });
  }, [esPersonaFisica, requisitos, adminMode, tabsExtra, descripcionBasePorClave, clavesBaseActivas, isLoadingCatalogoActivo, fiadorForzado]);

  const { permiso } = usePermisos();
  const tabsDisponibles = useMemo(
    () =>
      tabsSegunRequisitos
        .map((t) => {
          const valor = adminMode
            ? permiso(TAREAS.EmpresaTerceros, CONTROL_TAB_TERCERO[t.key] ?? "tabOtrasRelaciones")
            : HABILITADO;
          return { ...t, permiso: valor, deshabilitada: valor !== HABILITADO };
        })
        .filter((t) => t.permiso !== OCULTO),
    [tabsSegunRequisitos, adminMode, permiso],
  );
  const tabsSeleccionables = tabsDisponibles.filter((t) => !t.deshabilitada);

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("seccion");
  const setActiveTab = useCallback(
    (valor) => {
      setSearchParams(
        (previos) => {
          const nuevos = new URLSearchParams(previos);
          const seccion = typeof valor === "function" ? valor(previos.get("seccion")) : valor;
          if (seccion) nuevos.set("seccion", seccion);
          else nuevos.delete("seccion");
          return nuevos;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );
  const [perfilModalOpen, setPerfilModalOpen] = useState(false);
  const [facturacionModalOpen, setFacturacionModalOpen] = useState(false);

  // El email de facturación se edita acá directo (antes vivía en el Paso 2
  // del alta y en "Mi Perfil" — se sacó de los dos, ver Paso2Datos.jsx y
  // PerfilModal.jsx): reutiliza el mismo FacturacionModal, con un form
  // propio y acotado a este único campo. Nunca se monta en adminMode (la
  // pestaña "perfil" ya se filtra para admin más arriba), así que no hace
  // falta pasarle socioIdOverride acá.
  const { data: socioWebParaFacturacion } = useSocioWebPorId(
    !adminMode ? socioIdActivo : undefined,
  );
  const actualizarSocioMutation = useActualizarSocio();
  const metodosFacturacion = useForm({
    resolver: zodResolver(AltaDatosEmpresaSchema),
    mode: "onTouched",
    defaultValues: { emailfacturacion: emailFacturacion || "" },
  });

  useEffect(() => {
    metodosFacturacion.reset({ emailfacturacion: emailFacturacion || "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailFacturacion]);

  const handleGuardarFacturacion = () => {
    const nuevoEmail = metodosFacturacion.getValues("emailfacturacion");
    if (socioWebParaFacturacion && socioIdActivo) {
      actualizarSocioMutation.mutate(
        {
          ...socioWebParaFacturacion,
          socioid: Number(socioIdActivo),
          emailfacturacion: nuevoEmail,
        },
        {
          onSuccess: () => {
            toast.success("Email de facturación actualizado correctamente");
            queryClient.invalidateQueries({
              queryKey: ["sociosWeb", "detalle", Number(socioIdActivo)],
            });
          },
          onError: () => {
            toast.error("No se pudo actualizar", {
              description:
                "Ocurrió un error al guardar el email de facturación. Intentá nuevamente.",
            });
          },
        },
      );
    }
    setFacturacionModalOpen(false);
  };

  useEffect(() => {
    if (tabsSeleccionables.length > 0) {
      const isMobile = window.innerWidth <= 768;
      if (!isMobile && !activeTab) {
        setActiveTab(tabsSeleccionables[0].key);
      } else if (activeTab && !tabsSeleccionables.some(t => t.key === activeTab)) {
        setActiveTab(isMobile ? null : tabsSeleccionables[0].key);
      }
    }
  }, [tabsSeleccionables, activeTab, setActiveTab]);

  // socioLegajoData.representantes junta Representante Legal (230) y
  // Apoderado (210, ver useObtenerDatosSocioLegajo) - cada pestaña se
  // queda solo con lo suyo.
  const representantesYApoderados = socioLegajoData?.representantes || [];
  const representantes = representantesYApoderados.filter((r) => Number(r.rolId) === RELACION_REPRESENTANTE_LEGAL_ID);
  const apoderados = representantesYApoderados.filter((r) => Number(r.rolId) === RELACION_APODERADO_ID);
  const agentesBolsa = socioLegajoData?.agentesBolsa || [];

  // Todas las personas ya cargadas en el legajo (sin agentes de bolsa, que
  // son sociedades), una sola vez por CUIT con todos sus roles. Alimenta el
  // atajo "O elegí a alguien que ya está en tu legajo" de los modales de alta.
  const personasLegajo = useMemo(() => {
    const porCuit = new Map();
    const sumar = (lista, rol) =>
      (lista || []).forEach((p) => {
        const cuit = soloDigitos(p.cuit);
        if (cuit.length !== 11) return;
        const previa = porCuit.get(cuit);
        if (previa) {
          if (!previa.roles.includes(rol)) previa.roles.push(rol);
        } else {
          porCuit.set(cuit, { cuit, nombre: p.nombre || "", roles: [rol] });
        }
      });
    sumar(accionistas, "Accionista");
    sumar(representantes, "Representante legal");
    sumar(apoderados, "Apoderado");
    tabsDisponibles
      .filter((doc) => Number.isInteger(Number(doc.key)) && Number(doc.key) > 0)
      .forEach((doc) => sumar(socioLegajoData?.porTipoRelacion?.[doc.key], doc.title));
    return Array.from(porCuit.values());
  }, [accionistas, representantes, apoderados, tabsDisponibles, socioLegajoData]);

  // `actualizando` cubre la ventana entre "se guardó algo" y "las queries ya
  // refetchearon de verdad" — antes, la modal (SocioAccionistaModal/
  // RepresentanteModal) cerraba apenas terminaba el guardado y la card de la
  // persona seguía mostrando el estado viejo un instante (ej. recién
  // guardado seguía en "incompleto", o el DNI recién subido no aparecía al
  // reabrir "Editar") hasta que algo más disparara otro refetch. Se
  // reutiliza el mismo loader de "Cargando composición accionaria/etc." que
  // ya usan las secciones (ver loadingSocios más abajo) en vez de bloquear
  // el cierre de la modal — así, aunque el refresh tarde, siempre queda
  // claro para el usuario que algo sigue en curso.
  const [actualizando, setActualizando] = useState(false);
  const loadingSocios = loadingQuery || actualizando;

  const [archivosBackend, setArchivosBackend] = useState([]);
  const [cargandoArchivos, setCargandoArchivos] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [loadingDelete, setLoadingDelete] = useState(false);

  // Se espera (await) a que las 3 invalidaciones Y el refetch local de
  // archivos terminen de verdad, no solo a que arranquen: invalidateQueries
  // devuelve una promesa que resuelve recién cuando el refetch en curso
  // completa.
  const cargarSocios = async () => {
    setActualizando(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["socioLegajoCompleto", socioIdActivo] }),
        queryClient.invalidateQueries({ queryKey: ["socioArchivos", socioIdActivo] }),
        // Sin esto, la card de accionistas/representantes/apoderados (y el
        // gate de isValid de useValidacionLegajo) siguen mostrando el estado
        // CDA viejo hasta que algo más invalide esta query a mano — ver
        // useEstadoCdaTerceros. Coincide con el prefijo de TODAS las
        // variantes de idsKey (invalidateQueries matchea por prefijo).
        queryClient.invalidateQueries({ queryKey: ["terceros", "estadoCdaBulk"] }),
        cargarArchivosExistentes(),
      ]);
    } finally {
      setActualizando(false);
    }
  };

  const cargarArchivosExistentes = async () => {
    if (!socioIdActivo) return;
    setCargandoArchivos(true);
    try {
      const archivos = await socioArchivoService.obtenerArchivos(socioIdActivo, true);
      if (Array.isArray(archivos)) {
        setArchivosBackend(archivos);
      }
    } catch (err) {
      console.error("Error cargando archivos del legajo:", err);
    } finally {
      setCargandoArchivos(false);
    }
  };

  useEffect(() => {
    cargarArchivosExistentes();
  }, [socioIdActivo]);

  const tituloDocumento = useTituloDocumento();
  const documentacionTerceros = useMemo(
    () => ({
      archivos: archivosBackend,
      cargandoArchivos,
      tituloDe: tituloDocumento,
      refrescar: () =>
        Promise.all([
          cargarArchivosExistentes(),
          queryClient.invalidateQueries({ queryKey: ["socioArchivos", socioIdActivo] }),
        ]),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [archivosBackend, cargandoArchivos, tituloDocumento, socioIdActivo, queryClient],
  );

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768 && !activeTab && tabsSeleccionables.length > 0) {
        setActiveTab(tabsSeleccionables[0]?.key);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activeTab, tabsSeleccionables, setActiveTab]);

  const totalParticipacion = useMemo(() => {
    const sum = accionistas.reduce((a, s) => a + Number(s.participacion || 0), 0);
    return Number(sum.toFixed(2));
  }, [accionistas]);

  const handleEliminarRelacion = (item) => {
    setDeleteTarget(item);
  };

  const handleConfirmEliminar = async () => {
    if (!deleteTarget) return;
    setLoadingDelete(true);
    const item = deleteTarget;
    const isBolsa = item.rolId === RELACION_AGENTE_BOLSA_ID;

    try {
      const ayer = new Date();
      ayer.setDate(ayer.getDate() - 1);
      const ayerStr = ayer.toISOString().split(".")[0];

      const payload = {
        ...item.relacion,
        fechahasta: ayerStr,
        FechaHasta: ayerStr,
      };
      await tercerosService.actualizarRelacionDeSocio(payload);
      toast.success(
        isBolsa
          ? "Agente de bolsa desvinculado exitosamente."
          : "Registro eliminado exitosamente del legajo.",
      );
      await cargarSocios();
      setDeleteTarget(null);
    } catch (err) {
      console.error("[LEGAJO] Error al eliminar relación:", err);
      toast.error("Ocurrió un error al procesar la desvinculación.");
    } finally {
      setLoadingDelete(false);
    }
  };

  // Botón + etiqueta de categoría de una pestaña: se llama dos veces (ver
  // .sidebarNav más abajo) - una para la columna de navegación propia de
  // escritorio, otra para la lista intercalada de mobile (acordeón, con
  // el contenido de la pestaña activa justo debajo de su botón). Mismo
  // estado/handler en los dos casos, así que no hay lógica que duplicar
  // además de este render.
  const renderCategoriaYBoton = (doc, index, { inlineOnly = false } = {}) => {
    const isNewCategory =
      index === 0 || doc.category !== tabsDisponibles[index - 1].category;
    const isActive = activeTab === doc.key;
    const isPerfil = doc.key === "perfil";
    const esObligatorio =
      requisitos?.relaciones?.[doc.key] === 1 ||
      (fiadorForzado && doc.key === String(RELACION_FIADOR_ID));
    const marcaInline = inlineOnly ? ` ${styles.inlineOnly}` : "";

    return (
      <React.Fragment key={doc.key}>
        {isNewCategory && (
          <p className={`${styles.categoryLabel}${marcaInline}`}>{doc.category}</p>
        )}
        <button
          type="button"
          onClick={() => {
            if (window.innerWidth <= 768) {
              setActiveTab((prev) => (prev === doc.key ? null : doc.key));
            } else {
              setActiveTab(doc.key);
            }
          }}
          className={`${styles.tabBtn} ${isActive ? styles.tabActive : ""}${marcaInline}`}
          disabled={doc.deshabilitada}
          title={doc.deshabilitada ? TEXTO_SIN_PERMISO : undefined}
        >
          {isActive && <span className={styles.activeBar} />}
          <div className={styles.tabTitleGroup}>
            <span className={styles.tabTitle} title={tituloTab(doc)}>{tituloTab(doc)}</span>
            {!isPerfil &&
              (esObligatorio ? (
                <Badge forma="tag" tono={completitudPorTab[doc.key] ? "exito" : "acento"}>Obligatorio</Badge>
              ) : (
                <Badge forma="tag">Opcional</Badge>
              ))}
          </div>
          {!isPerfil && loadingSocios ? (
            <PuntoEstado cargando />
          ) : (
            <PuntoEstado tono={isPerfil || completitudPorTab[doc.key] ? "exito" : esObligatorio ? "acento" : "neutro"} />
          )}
          <FiChevronDown
            className={styles.mobileChevron}
            style={{
              transform: isActive ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.3s ease",
              color: isActive ? "var(--white)" : "var(--text-muted)",
              fontSize: "1.1rem"
            }}
          />
        </button>
      </React.Fragment>
    );
  };

  return (
    <CadenaLegajoContext.Provider value={adminMode ? cadenaId : null}>
    <LegajoAdminContext.Provider value={adminMode}>
    <DocumentacionTercerosContext.Provider value={documentacionTerceros}>
    <div className={`${styles.workspace} ${adminMode ? "legajoAdmin" : styles.workspaceCliente}`}>
      <div className={styles.sidebarBg} />
      {/* Columna de navegación propia de escritorio (ver .sidebarNav en el
          CSS): a diferencia de la lista de acá abajo (intercalada con el
          contenido de la pestaña activa, para el acordeón de mobile),
          ésta tiene su propio overflow-y:auto acotado al alto real de
          .workspace - con muchas relaciones activadas el listado puede no
          entrar en el presupuesto fijo del panel admin, y antes esa falta
          de espacio terminaba comprimiendo toda la columna en vez de
          scrollear (reportado el 2026-09-30). Oculta en mobile (ver el
          mismo comentario del lado del CSS). */}
      <div className={`${styles.sidebarNav} scroll-visible`}>
        {tabsDisponibles.map((doc, index) => renderCategoriaYBoton(doc, index))}
      </div>
      {tabsDisponibles.map((doc, index) => {
        const isActive = activeTab === doc.key;

        const isPerfil = doc.key === "perfil";
        const isAccionistas = doc.key === "accionistas";
        const isRepresentantes = doc.key === "representanteLegal";
        const isApoderados = doc.key === "apoderados";
        const isAgentesBolsa = doc.key === "agentesBolsa";
        // Solo alcanzable en adminMode: para el cliente "usuarios" ya no es
        // una pestaña navegable (se filtra en tabsDisponibles), vive como
        // tarjeta dentro de "perfil" (ver el render de isPerfil más abajo).
        const isUsuarios = doc.key === "usuarios";
        // Cualquier otra clave es un TipoRelacionSocioID activado
        // dinámicamente (ver tabsExtra más arriba).
        const idRelacionExtra = Number(doc.key);
        const isExtra = Number.isInteger(idRelacionExtra) && idRelacionExtra > 0;

        return (
          <React.Fragment key={doc.key}>
            {renderCategoriaYBoton(doc, index, { inlineOnly: true })}

            {isActive && (
              <section className={`${styles.viewer} scroll-visible`}>
                {/* La categoría ("Legajo") y el nombre de la pestaña ya se ven
                    resaltados en el botón activo del sidebar, a centímetros de
                    acá: repetirlos como badge + título aparte era puro relleno
                    visual. Se deja solo el título (con la acción propia de la
                    pestaña, si la tiene, a la derecha) y la descripción.
                    Perfil corporativo es la excepción: su acción de
                    Editar vive en la propia columna de identidad (ver
                    .perfilIdentidad, más abajo) en vez de en este header
                    genérico compartido con el resto de las pestañas. */}
                {!isPerfil && (
                  <EncabezadoLegajo
                    icono={ICONO_POR_SECCION[doc.key] || ICONO_SECCION_POR_DEFECTO}
                    titulo={tituloTab(doc)}
                    descripcion={
                      <>
                        {infoTab(doc)}
                        {doc.url && (
                          <a
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.helperLink}
                          >
                            {doc.linkText} <FiExternalLink size={11} />
                          </a>
                        )}
                      </>
                    }
                    accion={<div id="socios-header-action-portal" />}
                  />
                )}

                {isPerfil ? (
                  <div className={styles.perfilPanel}>
                    {/* Rediseño 2026-10 (opción C): identidad + acción
                        principal en su propia columna y los datos en
                        tarjetas cortas por tema (facturación, ubicación,
                        datos comerciales) en vez de una sola tarjeta larga.
                        En mobile se apilan; desde 64rem la identidad queda
                        a la izquierda, del mismo alto que la columna de datos (ver .perfilIdentidad). El
                        título de la pestaña no se repite acá: ya está
                        resaltado en el botón activo del sidebar. */}
                    <div className={styles.perfilFila}>
                      <aside className={styles.perfilIdentidad}>
                        <div className={styles.perfilAvatar} aria-hidden="true">
                          {(nombreEmpresa || "?").trim().charAt(0).toUpperCase()}
                        </div>
                        <h4 className={styles.perfilNombre}>{nombreEmpresa || "—"}</h4>
                        <span className={styles.perfilMeta}>
                          {formatCuit(cuitActivo) || "CUIT no disponible"}
                          {tipoPersonaLabel && <> · {tipoPersonaLabel}</>}
                        </span>
                        {estadoSocioLabel && (
                          <Badge tono="exito">{estadoSocioLabel}</Badge>
                        )}
                        <ul className={styles.perfilContacto}>
                          <li className={styles.perfilContactoItem}>
                            <FiMail size={13} role="img" aria-label="Email" />
                            <span
                              className={email ? "" : styles.perfilVacio}
                              title={email || undefined}
                            >
                              {email || "—"}
                            </span>
                          </li>
                          <li className={styles.perfilContactoItem}>
                            <FiPhone size={13} role="img" aria-label="Teléfono" />
                            <span
                              className={[telefono, telefono2].filter(Boolean).length ? "" : styles.perfilVacio}
                            >
                              {[telefono, telefono2].filter(Boolean).join(" / ") || "—"}
                            </span>
                          </li>
                        </ul>
                        {/* Al pie de la tarjeta (margin-top:auto): la tarjeta
                            mide lo mismo que la columna de datos, así el botón
                            queda alineado con el final de "Datos comerciales". */}
                        <button
                          type="button"
                          className={styles.perfilEditarBtn}
                          onClick={() => setPerfilModalOpen(true)}
                        >
                          <FiEdit2 size={14} /> Editar perfil
                        </button>
                      </aside>

                      <div className={styles.perfilDetalle}>
                        <section className={styles.perfilCard}>
                          <header className={styles.perfilCardHeader}>
                            <h5 className={styles.perfilCardTitle}>
                              <span className={styles.perfilCardIcono} aria-hidden="true"><FiFileText size={13} /></span>
                              Facturación
                            </h5>
                            <button
                              type="button"
                              className={styles.perfilEditarLink}
                              onClick={() => setFacturacionModalOpen(true)}
                              aria-label="Editar email de facturación"
                            >
                              <FiEdit2 size={13} aria-hidden="true" /> Editar
                            </button>
                          </header>
                          <dl className={styles.perfilRows}>
                            <div className={styles.perfilRow}>
                              <dt className={styles.perfilRowLabel}>Email de facturación</dt>
                              <dd
                                className={`${styles.perfilRowValue} ${emailFacturacion ? "" : styles.perfilVacio}`}
                              >
                                {emailFacturacion || "—"}
                              </dd>
                            </div>
                          </dl>
                        </section>

                        <section className={styles.perfilCard}>
                          <header className={styles.perfilCardHeader}>
                            <h5 className={styles.perfilCardTitle}>
                              <span className={styles.perfilCardIcono} aria-hidden="true"><FiMapPin size={13} /></span>
                              Ubicación
                            </h5>
                          </header>
                          <dl className={styles.perfilRows}>
                            <div className={styles.perfilRow}>
                              <dt className={styles.perfilRowLabel}>Dirección</dt>
                              <dd className={`${styles.perfilRowValue} ${domicilioCompleto ? "" : styles.perfilVacio}`}>
                                {domicilioCompleto || "—"}
                              </dd>
                            </div>
                          </dl>
                        </section>

                        <section className={styles.perfilCard}>
                          <header className={styles.perfilCardHeader}>
                            <h5 className={styles.perfilCardTitle}>
                              <span className={styles.perfilCardIcono} aria-hidden="true"><FiBriefcase size={13} /></span>
                              Datos comerciales
                            </h5>
                          </header>
                          <dl className={styles.perfilRows}>
                            {[
                              ["Tamaño de empresa", tamanioEmpresaLabel],
                              ["Situación BCRA", situacionBcraLabel],
                              ["Canal de comercialización", canalComercializacionLabel],
                              ["Inicio de actividades", formatFecha(fechaInicioActividades)],
                              ["Cierre de ejercicio", formatFecha(fechaCierreEjercicio)],
                            ].map(([label, valor]) => (
                              <div key={label} className={styles.perfilRow}>
                                <dt className={styles.perfilRowLabel}>{label}</dt>
                                <dd className={`${styles.perfilRowValue} ${valor ? "" : styles.perfilVacio}`}>
                                  {valor || "—"}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </section>

                      </div>
                    </div>

                  </div>
                ) : isUsuarios ? (
                  <VincularUsuarioSection socioIdActivo={socioIdActivo} cuit={cuitActivo} />
                ) : isAccionistas ? (
                  <AccionistasSection
                    personasLegajo={personasLegajo}
                    loadingSocios={loadingSocios}
                    totalParticipacion={totalParticipacion}
                    accionistas={accionistas}
                    handleEliminarRelacion={handleEliminarRelacion}
                    cargarSocios={cargarSocios}
                    socioIdActivo={socioIdActivo}
                    archivosBackend={archivosBackend}
                    cargandoArchivos={cargandoArchivos}
                    cadenaValorId={cadenaId}
                  />
                ) : isRepresentantes ? (
                  <RepresentantesSection
                    personasLegajo={personasLegajo}
                    loadingSocios={loadingSocios}
                    representantes={representantes}
                    handleEliminarRelacion={handleEliminarRelacion}
                    cargarSocios={cargarSocios}
                    socioIdActivo={socioIdActivo}
                    cadenaValorId={cadenaId}
                  />
                ) : isApoderados ? (
                  <ApoderadosSection
                    personasLegajo={personasLegajo}
                    loadingSocios={loadingSocios}
                    apoderados={apoderados}
                    handleEliminarRelacion={handleEliminarRelacion}
                    cargarSocios={cargarSocios}
                    socioIdActivo={socioIdActivo}
                    cadenaValorId={cadenaId}
                  />
                ) : isAgentesBolsa ? (
                  <AgentesBolsaSection
                    loadingSocios={loadingSocios}
                    agentesBolsa={agentesBolsa}
                    handleEliminarRelacion={handleEliminarRelacion}
                    cargarSocios={cargarSocios}
                    socioIdActivo={socioIdActivo}
                  />
                ) : isExtra ? (
                  <TerceroRelacionSection
                    personasLegajo={personasLegajo}
                    loadingSocios={loadingSocios}
                    items={
                      idRelacionExtra === RELACION_FIADOR_ID && accionistaUnico
                        ? // El backend todavía no distingue el caso de accionista
                          // único (pendiente del lado del backend, SGRPLUSPLA-137):
                          // sigue auto-creando la relación de Fiador apuntando
                          // al mismo tercero que el accionista, que acá no
                          // cuenta como un fiador real. Se oculta ese registro
                          // en vez de mostrarlo como si fuera válido - en
                          // cuanto se carga un fiador de verdad (persona
                          // distinta), ese pasa a ser el único que se ve.
                          (socioLegajoData?.porTipoRelacion?.[doc.key] || []).filter(
                            (p) => Number(p.id) !== Number(accionistaUnico.id),
                          )
                        : socioLegajoData?.porTipoRelacion?.[doc.key] || []
                    }
                    titulo={doc.title}
                    tipoRelacionSocioId={idRelacionExtra}
                    handleEliminarRelacion={handleEliminarRelacion}
                    cargarSocios={cargarSocios}
                    socioIdActivo={socioIdActivo}
                    cadenaValorId={cadenaId}
                    evitarCoincidenciaCon={
                      idRelacionExtra === RELACION_FIADOR_ID ? coincidenciasProhibidasFiador : undefined
                    }
                  />
                ) : null}
              </section>
            )}
          </React.Fragment>
        );
      })}
      <ConfirmacionModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmEliminar}
        titulo={
          deleteTarget?.rolId === RELACION_AGENTE_BOLSA_ID
            ? "Desvincular Agente"
            : "Eliminar del legajo"
        }
        mensaje={
          deleteTarget?.rolId === RELACION_AGENTE_BOLSA_ID
            ? `¿Está seguro de que desea desvincular al Agente de Bolsa ${deleteTarget?.nombre}?`
            : `¿Está seguro de que desea eliminar a ${deleteTarget?.nombre} del legajo?`
        }
        tono="peligro"
        icono={<FiUserMinus />}
        detalle={
          deleteTarget?.nombre
            ? { badge: obtenerInicialesEmpresa(deleteTarget.nombre), titulo: deleteTarget.nombre }
            : undefined
        }
        confirmText={deleteTarget?.rolId === RELACION_AGENTE_BOLSA_ID ? "Desvincular" : "Eliminar"}
        isLoading={loadingDelete}
      />
      <PerfilModal
        isOpen={perfilModalOpen}
        onClose={() => setPerfilModalOpen(false)}
      />
      <FormProvider {...metodosFacturacion}>
        <FacturacionModal
          isOpen={facturacionModalOpen}
          onClose={() => setFacturacionModalOpen(false)}
          onGuardar={handleGuardarFacturacion}
        />
      </FormProvider>
    </div>
    </DocumentacionTercerosContext.Provider>
    </LegajoAdminContext.Provider>
    </CadenaLegajoContext.Provider>
  );
}

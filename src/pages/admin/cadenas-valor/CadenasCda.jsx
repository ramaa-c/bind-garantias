import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiFileText, FiUsers, FiDollarSign, FiInbox } from "react-icons/fi";
import styles from "./CadenasCda.module.css";
import { Skeleton } from "../../../components/ui/Skeleton/Skeleton";
import { CdaPanel, CdaPanelCargando } from "../../../components/features/admin/CdaPanel/CdaPanel";
import { CadenaSelectCard } from "../../../components/features/admin/CadenaSelectCard/CadenaSelectCard";
import { PANTALLAS_CDA, PANTALLA_LINEAS } from "../../../utils/pantallasCda";
import { useObtenerTodasWebConEstado, useObtenerGrupoCdaConCdas } from "../../../hooks/useCadenaValor";
import { useObtenerLimitesCadenaValor } from "../../../hooks/useLinea";
import { useTiposProducto } from "../../../hooks/useCatalogos";
import { esCdaActivo } from "../../../utils/cdaUtils";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import { Pestanas } from "../../../components/ui/Pestanas/Pestanas";
import { Aviso } from "../../../components/ui/Aviso/Aviso";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { InfoTooltip } from "../../../components/ui/InfoTooltip/InfoTooltip";
import { Tarjeta } from "../../../components/ui/Tarjeta/Tarjeta";
import { TAREAS, OCULTO, HABILITADO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";
import { usePermisos } from "../../../hooks/useSeguridad";

const PANTALLAS = [
  {
    value: PANTALLAS_CDA[0].value,
    label: "Validación de CUIT",
    corta: "CUIT",
    icono: <FiFileText />,
    control: "tabValidacionCuit",
    ayuda: "Se evalúa cuando la empresa ingresa su CUIT en el primer paso del alta.",
  },
  {
    value: PANTALLAS_CDA[1].value,
    label: "Socios y representantes",
    corta: "Socios",
    icono: <FiUsers />,
    control: "tabSociosRepresentantes",
    ayuda: "Se evalúa en cada accionista, representante o apoderado que se carga en el legajo.",
  },
  {
    value: PANTALLA_LINEAS,
    label: "Alta de línea",
    corta: "Líneas",
    icono: <FiDollarSign />,
    control: "tabAltaLinea",
    ayuda: "Se evalúa cuando la empresa pide una línea.",
  },
];

const AYUDA_PANTALLAS =
  "Cada pantalla del recorrido de la empresa valida con su propio grupo de criterios. Elegí cuál configurar; el número indica cuántos criterios tiene activos en esta cadena.";

const contarCdasActivos = (data) => {
  const cdas = Array.isArray(data?.cdas) ? data.cdas : data?.cdas?.items || data?.cdas?.data || [];
  return cdas.filter(esCdaActivo).length;
};

export default function CadenasCda() {
  // Defensa en profundidad: ver useBloqueoAdminRestringido.
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const [searchParams] = useSearchParams();
  const pantallaInicial = PANTALLAS.some((p) => p.value === searchParams.get("pantalla"))
    ? searchParams.get("pantalla")
    : PANTALLAS[0].value;

  const [selectedCadenaId, setSelectedCadenaId] = useState(() => searchParams.get("cadena") || "");
  const [pantallaElegida, setSelectedPantalla] = useState(pantallaInicial);
  const [contenedorPie, setContenedorPie] = useState(null);
  const { permiso, pantalla } = usePermisos();
  const { soloLectura } = pantalla(TAREAS.CdasPorCadena);
  const pantallasVisibles = PANTALLAS.map((p) => ({ ...p, permiso: permiso(TAREAS.CdasPorCadena, p.control) })).filter(
    (p) => p.permiso !== OCULTO,
  );
  const pantallasHabilitadas = pantallasVisibles.filter((p) => p.permiso === HABILITADO);
  const selectedPantalla = pantallasHabilitadas.some((p) => p.value === pantallaElegida)
    ? pantallaElegida
    : pantallasHabilitadas[0]?.value;

  const { data: cadenasConsultadas, isLoading: cargandoCadenas } = useObtenerTodasWebConEstado();
  const isLoadingActive = cargandoCadenas || verificando;

  // Solo cadenas activas: no tiene sentido configurarle CDAs a una cadena inactiva.
  const activeList = (verificando ? [] : cadenasConsultadas || []).filter((c) => c.activaOperativa);
  const activeItem =
    activeList.find((c) => String(c.cadenavalorid) === String(selectedCadenaId)) || activeList[0];
  const cadenaId = activeItem?.cadenavalorid;

  const grupoCuit = useObtenerGrupoCdaConCdas(cadenaId, PANTALLAS[0].value);
  const grupoSocios = useObtenerGrupoCdaConCdas(cadenaId, PANTALLAS[1].value);
  const grupoLineas = useObtenerGrupoCdaConCdas(cadenaId, PANTALLAS[2].value);
  const estados = {
    [PANTALLAS[0].value]: grupoCuit,
    [PANTALLAS[1].value]: grupoSocios,
    [PANTALLAS[2].value]: grupoLineas,
  };

  // El backend no tiene "CDA por línea": los CDAs de alta de línea se
  // vinculan a la cadena entera y aplican a todas sus líneas activas.
  const esLineas = selectedPantalla === PANTALLA_LINEAS;
  const { data: lineasCadena, isLoading: isLoadingLineas } = useObtenerLimitesCadenaValor(
    esLineas ? cadenaId : undefined,
  );
  const { data: tiposLimite } = useTiposProducto();
  const nombresLineasActivas = (lineasCadena || [])
    .filter((l) => String(l.activa) === "1")
    .map((l) => {
      const tipo = tiposLimite?.raw?.find((t) => String(t.tipolimiteid) === String(l.tipolimiteid));
      return l.descripcion || tipo?.descripcion || `Línea #${l.tipolimiteid}`;
    });

  const opcionesPantalla = pantallasVisibles.map((p) => {
    const estado = estados[p.value];
    return {
      valor: p.value,
      etiqueta: p.label,
      etiquetaCorta: p.corta,
      icono: p.icono,
      cargando: estado.isLoading,
      contador: estado.isError ? "!" : contarCdasActivos(estado.data),
      tonoContador: estado.isError ? "error" : undefined,
      deshabilitada: p.permiso !== HABILITADO,
      title: p.permiso !== HABILITADO ? TEXTO_SIN_PERMISO : undefined,
    };
  });

  if (bloqueado) return null;

  const pantallaActual = PANTALLAS.find((p) => p.value === selectedPantalla);
  let ayudaPantalla = pantallaActual?.ayuda;
  if (esLineas && !isLoadingLineas && nombresLineasActivas.length > 0) {
    ayudaPantalla = (
      <>
        Se evalúa cuando la empresa pide{" "}
        {nombresLineasActivas.length === 1 ? "la línea activa" : `alguna de las ${nombresLineasActivas.length} líneas activas`}:{" "}
        <strong>{nombresLineasActivas.join(", ")}</strong>.
      </>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.encabezado}>
        <h1 className={styles.titulo}>CDAs por cadena</h1>
        <Tarjeta padding="md" className={styles.contexto}>
          <div className={styles.contextoFila}>
            <div className={`${styles.campo} ${styles.campoCadena}`}>
              <span className={styles.campoEtiqueta}>Cadena de valor</span>
              {isLoadingActive ? (
                <Skeleton width="100%" height="3rem" radius="var(--radio-lg)" />
              ) : (
                activeList.length > 0 && (
                  <CadenaSelectCard
                    compacta
                    options={activeList}
                    value={cadenaId}
                    onChange={(id) => setSelectedCadenaId(String(id))}
                  />
                )
              )}
            </div>
            {(isLoadingActive || activeItem) && (
              <div className={`${styles.campo} ${styles.campoPantalla}`}>
                <span className={styles.campoEtiqueta}>
                  Pantalla
                  <InfoTooltip tamano="sm" label="Qué es una pantalla" texto={AYUDA_PANTALLAS} />
                </span>
                {isLoadingActive ? (
                  <Skeleton width="100%" height="3rem" radius="var(--radio-lg)" />
                ) : (
                  <Pestanas
                    tamano="lg"
                    llenar
                    etiqueta="Pantalla"
                    valor={selectedPantalla}
                    onChange={setSelectedPantalla}
                    opciones={opcionesPantalla}
                  />
                )}
                {isLoadingActive || (esLineas && isLoadingLineas) ? (
                  <Skeleton width="22rem" height="0.75rem" />
                ) : (
                  ayudaPantalla && <p className={styles.campoAyuda}>{ayudaPantalla}</p>
                )}
              </div>
            )}
          </div>
        </Tarjeta>
      </header>

      {!activeItem ? (
        isLoadingActive ? (
          <div className={styles.cuerpo}>
            <CdaPanelCargando isReadOnly={soloLectura} />
          </div>
        ) : (
          <EstadoVacio icon={FiInbox} message="Activá una cadena de valor para configurar sus CDAs." />
        )
      ) : (
        <>
          <div className={styles.cuerpo}>
            {esLineas && !isLoadingLineas && nombresLineasActivas.length === 0 && (
              <Aviso tono="advertencia">
                La cadena no tiene líneas activas: estos criterios no tienen efecto hasta que tenga alguna.
              </Aviso>
            )}

            {selectedPantalla ? (
              <CdaPanel
                activeItem={activeItem}
                pantalla={selectedPantalla}
                isReadOnly={soloLectura}
                contenedorPie={contenedorPie}
                key={`${activeItem.cadenavalorid}-${selectedPantalla}`}
              />
            ) : (
              <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada ninguna pantalla de CDAs." />
            )}
          </div>
          <div ref={setContenedorPie} className={styles.pie} />
        </>
      )}
    </div>
  );
}

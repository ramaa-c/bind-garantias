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
import { TAREAS, OCULTO, HABILITADO, TEXTO_SIN_PERMISO } from "../../../seguridad/permisos";
import { usePermisos } from "../../../hooks/useSeguridad";

const PANTALLAS = [
  { value: PANTALLAS_CDA[0].value, label: "Validación de CUIT", corta: "CUIT", icono: <FiFileText />, control: "tabValidacionCuit" },
  { value: PANTALLAS_CDA[1].value, label: "Socios y representantes", corta: "Socios", icono: <FiUsers />, control: "tabSociosRepresentantes" },
  { value: PANTALLA_LINEAS, label: "Alta de línea", corta: "Líneas", icono: <FiDollarSign />, control: "tabAltaLinea" },
];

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

  return (
    <div className={styles.container}>
      <header className={styles.barra}>
        <h1 className={styles.titulo}>CDAs por cadena</h1>
        <div className={styles.selector}>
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
        {isLoadingActive && <Skeleton className={styles.pantallas} width="27rem" height="2.5rem" radius="var(--radio-lg)" />}
        {activeItem && (
          <Pestanas
            className={styles.pantallas}
            etiqueta="Pantalla"
            valor={selectedPantalla}
            onChange={setSelectedPantalla}
            opciones={opcionesPantalla}
          />
        )}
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
            {esLineas &&
              (isLoadingLineas ? (
                <Skeleton width="50%" height="2.5rem" radius="var(--radio-lg)" />
              ) : nombresLineasActivas.length === 0 ? (
                <Aviso tono="advertencia">
                  La cadena no tiene líneas activas: estos criterios no tienen efecto hasta que tenga alguna.
                </Aviso>
              ) : (
                <Aviso tono="info">
                  Se validan al pedir una línea y aplican a{" "}
                  {nombresLineasActivas.length === 1 ? "la línea activa" : `las ${nombresLineasActivas.length} líneas activas`}:{" "}
                  <strong>{nombresLineasActivas.join(", ")}</strong>.
                </Aviso>
              ))}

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

import React, { useState, useMemo, useEffect } from "react";
import { FiMapPin, FiMap, FiLock, FiHome } from "react-icons/fi";
import { useFormContext } from "react-hook-form";
import { Modal } from "../../../ui/Modal/Modal";
import { Button } from "../../../ui/Button/Button";
import { InputSimple } from "../../../ui/InputSimple/InputSimple";
import { SelectSimple } from "../../../ui/SelectSimple/SelectSimple";
import styles from "./UbicacionModal.module.css";
import { useProvincias, useCiudades, usePartidos } from "../../../../hooks/useCatalogos";
import { useSincronizarCatalogoPorTexto } from "../../../../hooks/useSincronizarCatalogoPorTexto";

export default function UbicacionModal({
  isOpen,
  onClose,
  onGuardar,
  // El wizard de onboarding (Paso2Datos) reutiliza este mismo "Guardar"
  // para marcar ubicacionConfirmada=true, incluso cuando reanuda con datos
  // ya completos y nada para cambiar - ahí el botón debe seguir siempre
  // habilitado. Fuera de ese flujo (ej. PerfilModal, edición de datos ya
  // guardados) si no se tocó nada no hay nada que guardar.
  bloquearSinCambios = false,
}) {
  const {
    control,
    trigger,
    watch,
    setValue,
    clearErrors,
    formState: { errors, dirtyFields },
  } = useFormContext();

  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  const { data: provinciasData, isLoading: cargandoProvincias } =
    useProvincias();
  const opcionesProvincias = provinciasData?.opciones || [];

  const currentProvincia = watch("provincia");

  // Fetch cities and localities based on selected province
  const { data: ciudadesData, isLoading: cargandoCiudades } =
    useCiudades(currentProvincia);
  const opcionesCiudades = useMemo(
    () => ciudadesData?.opciones || [],
    [ciudadesData],
  );
  const ciudadesRaw = useMemo(() => ciudadesData?.raw || [], [ciudadesData]);

  const { data: partidosData, isLoading: cargandoPartidos } =
    usePartidos(currentProvincia);
  const opcionesLocalidades = useMemo(
    () => partidosData?.opciones || [],
    [partidosData],
  );

  const currentCiudad = watch("ciudad");
  const currentCiudadId = watch("ciudadid");
  const currentLocalidadId = watch("localidadid");

  // Ciudad se filtra por la provincia elegida (useCiudades recibe
  // currentProvincia) - ver useSincronizarCatalogoPorTexto para el detalle
  // de como se resuelve/limpia ciudadid a partir del texto que puede venir
  // de AFIP/Nosis.
  useSincronizarCatalogoPorTexto({
    cargando: cargandoCiudades,
    opciones: opcionesCiudades,
    valorTexto: currentCiudad,
    valorId: currentCiudadId,
    campoTexto: "ciudad",
    campoId: "ciudadid",
    setValue,
  });

  // Localidad (Partido) ya NO se elige a mano ni se matchea por texto: cada
  // Ciudad trae su propio PartidoID (confirmado en vivo contra
  // catalogos/Ciudad - viene poblado), así que se deriva directo apenas se
  // resuelve la Ciudad. El select queda deshabilitado (ver más abajo).
  useEffect(() => {
    if (cargandoCiudades || cargandoPartidos || !currentCiudadId) return;

    const ciudadElegida = ciudadesRaw.find(
      (c) => String(c.ciudadid) === String(currentCiudadId),
    );
    if (!ciudadElegida) return;

    const partidoIdDerivado = Number(ciudadElegida.partidoid) || 0;
    if (Number(currentLocalidadId) === partidoIdDerivado) return;

    const partidoMatch = opcionesLocalidades.find(
      (p) => Number(p.value) === partidoIdDerivado,
    );

    setValue("localidadid", partidoIdDerivado, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("localidad", partidoMatch?.label || "", {
      shouldValidate: true,
      shouldDirty: true,
    });
  }, [
    cargandoCiudades,
    cargandoPartidos,
    currentCiudadId,
    currentLocalidadId,
    ciudadesRaw,
    opcionesLocalidades,
    setValue,
  ]);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIntentoGuardar(false);
    }
  }

  if (!isOpen) return null;

  // Campos propios de este modal: los auto-completados por la triangulación
  // de provincia/ciudad (ver PerfilModal.jsx) no marcan dirty a propósito
  // (no llevan shouldDirty), así que no habilitan el botón por sí solos -
  // solo un cambio real del usuario lo hace.
  const CAMPOS_PROPIOS = [
    "calle",
    "numero",
    "sinNumero",
    "piso",
    "departamento",
    "provincia",
    "ciudadid",
    "localidadid",
    "codpos",
  ];
  const hayCambios = CAMPOS_PROPIOS.some((campo) => dirtyFields?.[campo]);
  const guardarDeshabilitado = bloquearSinCambios && !hayCambios;

  // `ciudadid`/`localidadid` usan 0 como "sin seleccionar" - sin el
  // `val !== 0`, ese 0 pasaba `hasValue` igual (Number(0).toString() es
  // "0", un string no vacío), mostrando el error de esos dos selects apenas
  // se completaban en segundo plano (ver useSincronizarCatalogoPorTexto),
  // sin que el usuario hubiera tocado nada todavía.
  const getError = (campo) => {
    if (campo === "numero" && watch("sinNumero")) return null;
    const err = errors?.[campo];
    const val = watch(campo);
    const hasValue =
      val !== undefined && val !== null && val !== 0 && val.toString().trim().length > 0;
    return err && (hasValue || intentoGuardar) ? err.message : null;
  };

  const getEsValido = (campo) => {
    if (campo === "numero" && watch("sinNumero")) return true;
    const err = errors?.[campo];
    const val = watch(campo);
    const hasValue =
      val !== undefined && val !== null && val !== 0 && val.toString().trim().length > 0;
    return !err && hasValue;
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    setIntentoGuardar(true);

    const okZod = await trigger([
      "calle",
      "numero",
      "provincia",
      "ciudadid",
      "localidadid",
    ]);

    if (okZod) {
      const calleVal = watch("calle") || "";
      const numeroVal = watch("numero") || "";
      const pisoVal = watch("piso") || "";
      const deptoVal = watch("departamento") || "";

      // Reconstruct full direccion for backward compatibility
      let fullDir = calleVal;
      if (numeroVal && Number(numeroVal) > 0) fullDir += ` ${numeroVal}`;
      if (pisoVal) fullDir += ` Piso:${pisoVal}`;
      if (deptoVal) fullDir += ` Dpto:${deptoVal}`;

      setValue("direccion", fullDir, {
        shouldDirty: true,
        shouldValidate: true,
      });

      // Keep provinciaid in sync with selected provincia ID
      const provVal = watch("provincia");
      if (provVal) {
        setValue("provinciaid", Number(provVal) || 0, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      // Keep ciudad and localidad text in sync with selected IDs
      const ciudadidVal = watch("ciudadid");
      if (ciudadidVal) {
        const selectedCiudad = opcionesCiudades.find(
          (c) => String(c.value) === String(ciudadidVal)
        );
        if (selectedCiudad) {
          setValue("ciudad", selectedCiudad.label, { shouldDirty: true });
        }
      }

      const localidadidVal = watch("localidadid");
      if (localidadidVal) {
        const selectedLocalidad = opcionesLocalidades.find(
          (l) => String(l.value) === String(localidadidVal)
        );
        if (selectedLocalidad) {
          setValue("localidad", selectedLocalidad.label, { shouldDirty: true });
        }
      }

      onGuardar();
    }
  };

  const CAMPOS_VISIBLES = [
    "calle",
    "numero",
    "piso",
    "departamento",
    "provincia",
    "localidadid",
    "ciudadid",
    "codpos",
  ];
  const cantidadErrores = CAMPOS_VISIBLES.filter((c) => getError(c)).length;

  const sinNumero = watch("sinNumero");
  const toggleSinNumero = (e) => {
    setValue("sinNumero", e.target.checked, { shouldValidate: true, shouldDirty: true });
    // Al marcar o desmarcar no se valida el número: queda vacío sin error
    // hasta que se intente guardar (handleGuardar corre el trigger). Antes,
    // desmarcar disparaba trigger("numero") y aparecía "requerido" al
    // instante, y ese error viejo quedaba aunque después se tipeara.
    if (e.target.checked) {
      setValue("numero", "", { shouldDirty: true });
    }
    clearErrors("numero");
  };

  return (
    <Modal
      acento
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="45rem"
      footer={
        <div className={styles.footer}>
          <span
            className={`${styles.footerTexto} ${cantidadErrores > 0 ? styles.footerTextoError : ""}`}
          >
            {cantidadErrores > 0
              ? `Revisá ${cantidadErrores === 1 ? "el campo marcado" : `los ${cantidadErrores} campos marcados`}.`
              : "Piso y depto. son opcionales."}
          </span>
          <div className={styles.footerAcciones}>
            <Button type="button" variant="secundario" onClick={onClose} className={styles.footerBtn}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="ubicacion-form"
              variant="primario"
              disabled={guardarDeshabilitado}
              className={styles.footerBtn}
            >
              Guardar datos
            </Button>
          </div>
        </div>
      }
    >
      {/* El submit vive en el footer del Modal (fuera de este <form>), por
          eso va con form="ubicacion-form". */}
      <form id="ubicacion-form" className={styles.body} onSubmit={handleGuardar}>
        <div className={styles.header}>
          <span className={styles.iconWrapper} aria-hidden="true">
            <FiMapPin size={20} />
          </span>
          <div className={styles.headerTexto}>
            <h2 className={styles.title}>Datos de ubicación</h2>
            <p className={styles.description}>
              Ingresá el domicilio fiscal de la empresa.
            </p>
          </div>
        </div>

        <div className={styles.formSection}>
          <p className={styles.seccion}>Dirección</p>
          <InputSimple
            name="calle"
            control={control}
            label="Calle / Avenida"
            iconoInicio={<FiMapPin />}
            error={getError("calle")}
            esValido={getEsValido("calle")}
          />

          <div className={styles.inputRow3}>
            {/* "Sin número" va adentro del propio campo (endAdornment) y no
                debajo: ahí abajo vive el mensaje de error del campo y se
                pisaban. */}
            <InputSimple
              name="numero"
              control={control}
              label="Número"
              type="number"
              error={getError("numero")}
              esValido={getEsValido("numero")}
              disabled={sinNumero}
              adornoFinal={
                <label className={styles.sinNumero}>
                  <input
                    type="checkbox"
                    className={styles.customCheckbox}
                    checked={!!sinNumero}
                    onChange={toggleSinNumero}
                  />
                  S/N
                </label>
              }
            />

            <InputSimple
              name="piso"
              control={control}
              label="Piso"
              error={getError("piso")}
              esValido={getEsValido("piso")}
            />

            <InputSimple
              name="departamento"
              control={control}
              label="Depto / Oficina"
              error={getError("departamento")}
              esValido={getEsValido("departamento")}
            />
          </div>

          <p className={styles.seccion}>Localidad</p>
          <div className={styles.inputRow}>
            <SelectSimple
              isSearchable
              name="provincia"
              control={control}
              label={cargandoProvincias ? "Cargando..." : "Provincia"}
              iconoInicio={<FiMap />}
              options={opcionesProvincias}
              disabled={cargandoProvincias}
              error={getError("provincia")}
              esValido={getEsValido("provincia")}
            />

            <SelectSimple
              isSearchable
              name="localidadid"
              control={control}
              label={cargandoPartidos ? "Cargando..." : "Localidad"}
              iconoInicio={<FiLock />}
              options={opcionesLocalidades}
              isLoading={cargandoPartidos}
              disabled
              error={getError("localidadid")}
              esValido={getEsValido("localidadid")}
            />
          </div>

          <div className={styles.inputRow}>
            <SelectSimple
              isSearchable
              name="ciudadid"
              control={control}
              label={cargandoCiudades ? "Cargando..." : "Ciudad"}
              iconoInicio={<FiHome />}
              options={opcionesCiudades}
              isLoading={cargandoCiudades}
              error={getError("ciudadid")}
              esValido={getEsValido("ciudadid")}
            />

            <InputSimple
              name="codpos"
              control={control}
              label="Código postal"
              error={getError("codpos")}
              esValido={getEsValido("codpos")}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

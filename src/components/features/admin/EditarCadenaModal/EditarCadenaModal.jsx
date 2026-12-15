import React, { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FiEdit2, FiHash, FiBriefcase, FiFileText, FiDollarSign } from "react-icons/fi";
import { toast } from "sonner";
import { useActualizarCadenaValor } from "../../../../hooks/useCadenaValor";
import { useTipoCanalComercializacion, useEquipoComercial, useTipoContrato, useMonedas, useTipoModeloDocumento } from "../../../../hooks/useCatalogos";
import { useModelosDocumentoDisponibles } from "../../../../hooks/useModeloDocumento";
import { filtrarTiposModeloDocumento } from "../../../../utils/parametrosModeloDocumento";
import { Modal, Button, InputSimple, SelectSimple, MontoEnPalabras } from "../../../ui";
import { CadenaHeaderCard } from "../CadenaHeaderCard/CadenaHeaderCard";
import { SeccionCadena, CargaLogoCadena } from "../FormularioCadena/FormularioCadena";
import f from "../FormularioCadena/FormularioCadena.module.css";
import { ConfirmacionModal } from "../../../ui/ConfirmacionModal/ConfirmacionModal";
import { FORMATOS_ARCHIVO, validarTipoArchivo } from "../../../../utils/fileUtils";
import { mensajeNegocio } from "../../../../utils/mensajesError";
import { ConPermiso } from "../../../guards/ConPermiso/ConPermiso";
import { TAREAS } from "../../../../seguridad/permisos";
import { usePermisos } from "../../../../hooks/useSeguridad";
import { BloqueSoloLectura } from "../../../ui/BloqueSoloLectura/BloqueSoloLectura";

const construirDatosFormulario = (activeItem) => ({
  cadenavalorid: activeItem?.cadenavalorid ?? 0,
  denominacion: activeItem?.denominacion ?? "",
  referencia: activeItem?.referencia || "",
  logo: activeItem?.logo || "",
  tipocanalcomercializacionid: activeItem?.tipocanalcomercializacionid != null ? activeItem.tipocanalcomercializacionid.toString() : "",
  equipocomercialid: activeItem?.equipocomercialid != null ? activeItem.equipocomercialid.toString() : "",
  tipocontratoid: Number(activeItem?.tipocontratoid) > 0 ? activeItem.tipocontratoid.toString() : "",
  montomaximo: activeItem?.montomaximo != null && activeItem.montomaximo !== "" ? activeItem.montomaximo.toString() : "100",
  montomaximoutilizado: activeItem?.montomaximoutilizado != null && activeItem.montomaximoutilizado !== "" ? activeItem.montomaximoutilizado.toString() : "0",
  porcentajemaximoutilizado: activeItem?.porcentajemaximoutilizado != null && activeItem.porcentajemaximoutilizado !== "" ? activeItem.porcentajemaximoutilizado.toString() : "100",
  monedaid: Number(activeItem?.monedaid) > 0 ? activeItem.monedaid.toString() : "",
  activa: activeItem?.activa || "1",
  // El listado de cadenas solo trae ModeloDocumentoID (no el TipoModeloDocumentoID
  // que le dio origen), así que el combo de Tipo arranca vacío en edición aunque
  // ya haya un modelo configurado - ver tipoModeloDocumentoIdSeleccionUI más abajo.
  modelodocumentoid: activeItem?.modelodocumentoid != null ? activeItem.modelodocumentoid.toString() : "0",
});

// El padre remonta este modal en cada apertura (ver key en CadenasValor.jsx),
// así que alcanza con calcular el estado inicial una sola vez a partir de
// activeItem - no hace falta un efecto que lo vuelva a sincronizar.
export const EditarCadenaModal = ({ isOpen, onClose, activeItem, onSuccess }) => {
  const { soloLectura } = usePermisos().pantalla(TAREAS.EditarCadena);
  const [formState, setFormState] = useState(() => construirDatosFormulario(activeItem));

  // Solo sirve para filtrar el combo de Modelo - no se persiste (ver comentario
  // en construirDatosFormulario sobre por qué no se puede derivar en edición).
  const [tipoModeloDocumentoIdUI, setTipoModeloDocumentoIdUI] = useState("");

  const queryClient = useQueryClient();

  // El backend no guarda el TipoModeloDocumentoID en la cadena (solo el
  // ModeloDocumentoID ya elegido), así que no hay forma de pedírselo
  // directamente a la API sin traer catalogos/ModeloDocumento SIN filtro
  // (17MB, ver comentario en catalogosService.js) - probar tipo por tipo
  // tampoco sirve, cada uno pesa ~1MB+.
  // Como mejor esfuerzo, se busca el modelo ya asignado en lo que
  // react-query ya tenga en caché de esta sesión (ej: si este mismo admin
  // lo acaba de configurar). Si no está en caché, el combo de Tipo queda
  // vacío y se muestra el hint de "Modelo actual N.º X" más abajo.
  useEffect(() => {
    const modeloId = Number(activeItem?.modelodocumentoid);
    if (!modeloId) return;
    const cachedEntries = queryClient.getQueriesData({ queryKey: ["catalogos", "modelosDocumento"] });
    for (const [queryKey, data] of cachedEntries) {
      const lista = Array.isArray(data) ? data : [];
      const encontrado = lista.find((m) => Number(m?.modelodocumentoid) === modeloId);
      if (encontrado) {
        setTipoModeloDocumentoIdUI(String(queryKey[2]));
        break;
      }
    }
    // Solo al montar: activeItem no cambia durante la vida de este modal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mismo patrón que LineasCadena.jsx/ActivarCadenaModal.jsx: cada campo
  // obligatorio muestra su propio error debajo en vez de un toast que
  // desaparece solo y no señala qué campo hay que corregir.

  const fileInputRef = useRef(null);

  // Bloque numérico compartido por los inputs enmascarados de Monto/Porcentaje
  // Máximo: coma como separador decimal (es-AR) y "." mapeado a coma al tipear.
  const bloqueNumerico = (max) => ({
    mask: Number,
    scale: 2,
    signed: false,
    min: 0,
    ...(max !== undefined ? { max } : {}),
    thousandsSeparator: ".",
    padFractionalZeros: true,
    normalizeZeros: true,
    radix: ",",
    mapToRadix: ["."],
  });

  // El valor que llega por onAccept es el string ya enmascarado (ej: "$ 1.234,56"
  // o "% 66,32"); antes de validar/enviar hay que limpiarlo a un número plano.
  const desenmascarar = (val) => {
    if (typeof val !== "string") return val;
    return val.replace(/[^0-9,]/g, "").replace(",", ".");
  };

  // Queries & Mutations
  const { data: canalesData } = useTipoCanalComercializacion();
  const { data: equiposData } = useEquipoComercial();
  const { data: contratosData } = useTipoContrato();
  const { data: monedasData } = useMonedas();
  const { data: tiposModeloDocumentoData } = useTipoModeloDocumento();
  const {
    opciones: modelosDocumentoOpciones,
    cargando: cargandoModelosDocumento,
    ocultos: modelosDocumentoOcultos,
  } = useModelosDocumentoDisponibles(tipoModeloDocumentoIdUI, formState.modelodocumentoid);
  const actualizarMutation = useActualizarCadenaValor();

  const canalesOpciones = canalesData?.opciones || [];
  const equiposOpciones = equiposData?.opciones || [];
  const contratosOpciones = contratosData?.opciones || [];
  const monedasOpciones = monedasData?.opciones || [];
  const tiposModeloDocumentoOpciones = filtrarTiposModeloDocumento(
    tiposModeloDocumentoData?.opciones,
    tipoModeloDocumentoIdUI,
  );

  const [confirmOpen, setConfirmOpen] = useState(false);
  // Snapshot del formState al abrir el modal: permite saber si el usuario
  // realmente modificó algo antes de disparar el ConfirmacionModal de
  // "¿guardar cambios?" - evita el falso positivo de confirmar un guardado
  // que no cambia nada (mismo criterio que LineasCadena).
  const [formStateInicial] = useState(() => construirDatosFormulario(activeItem));

  // Los inputs enmascarados de Monto/Porcentaje reformatean su valor (padding
  // de decimales, separador de miles) apenas montan, disparando su propio
  // onAccept - eso pisa formState con el string ya formateado sin que el
  // usuario haya tocado nada. Comparar los strings crudos contra el snapshot
  // sin formatear daba un falso "hay cambios" permanente; se normalizan a
  // número (mismo criterio que al armar el payload) antes de comparar.
  const normalizarParaComparar = (fs) => ({
    ...fs,
    montomaximo: Number(desenmascarar(fs.montomaximo)) || 0,
    montomaximoutilizado: Number(desenmascarar(fs.montomaximoutilizado)) || 0,
    porcentajemaximoutilizado: Number(desenmascarar(fs.porcentajemaximoutilizado)) || 0,
  });

  const sinCambios =
    !!formStateInicial &&
    JSON.stringify(normalizarParaComparar(formState)) ===
      JSON.stringify(normalizarParaComparar(formStateInicial));

  const handleInputChange = (field, val) => {
    setFormState((prev) => ({ ...prev, [field]: val }));
  };

  // Cambiar el tipo invalida el modelo elegido previamente (los modelos de
  // otro tipo no son válidos acá) - mismo criterio que provincia/ciudad.
  const handleTipoModeloDocumentoChange = (val) => {
    setTipoModeloDocumentoIdUI(val);
    handleInputChange("modelodocumentoid", "0");
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!validarTipoArchivo(file, FORMATOS_ARCHIVO.imagen)) return;
      if (file.size > 500 * 1024) {
        toast.error("El tamaño máximo permitido para la imagen es 500kb");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result.split(",")[1] || reader.result;
        setFormState(prev => ({ ...prev, logo: base64 }));
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Sin toast genérico: cada campo obligatorio muestra su propio error
  // debajo (mismo patrón que ya usan LineasCadena.jsx/ActivarCadenaModal.jsx).
  const validarFormulario = () => {
    const errores = {};

    if (!formState.tipocanalcomercializacionid) {
      errores.tipocanalcomercializacionid = "Seleccioná un canal";
    }
    if (!formState.equipocomercialid) {
      errores.equipocomercialid = "Seleccioná un equipo comercial";
    }
    if (!formState.tipocontratoid) {
      errores.tipocontratoid = "Seleccioná un tipo de contrato";
    }

    // Si no hay moneda asignada, los inputs de monto están deshabilitados
    // (ver el hint que se muestra en su lugar) - no tiene sentido duplicar el
    // reclamo con un error superpuesto en el mismo espacio reservado (el
    // error de "monedaid" de más abajo ya cubre este caso).
    if (formState.monedaid) {
      const montoLimpio = desenmascarar(formState.montomaximo);
      if (montoLimpio === "" || isNaN(Number(montoLimpio)) || Number(montoLimpio) <= 0) {
        errores.montomaximo = "Ingresá un monto válido";
      }

      const montoUtilizadoLimpio = desenmascarar(formState.montomaximoutilizado);
      if (montoUtilizadoLimpio === "" || isNaN(Number(montoUtilizadoLimpio)) || Number(montoUtilizadoLimpio) <= 0) {
        errores.montomaximoutilizado = "Ingresá un monto válido";
      }
    }

    const porcentajeLimpio = desenmascarar(formState.porcentajemaximoutilizado);
    if (porcentajeLimpio === "" || isNaN(Number(porcentajeLimpio)) || Number(porcentajeLimpio) <= 0 || Number(porcentajeLimpio) > 100) {
      errores.porcentajemaximoutilizado = "Ingresá un porcentaje válido (0 a 100)";
    }

    // Campo deshabilitado (no editable acá) - el mensaje queda igual, solo
    // cambia de toast a texto debajo del select para ser consistente con el
    // resto, aunque no se limpie solo (no hay onChange que lo dispare).
    if (!formState.monedaid) {
      errores.monedaid = "Esta cadena no tiene una moneda asignada. Contactá a soporte para configurarla.";
    }

    return errores;
  };

  const errorPendiente = Object.values(validarFormulario())[0];

  const handleSave = () => {
    if (errorPendiente) return;
    setConfirmOpen(true);
  };

  const confirmSave = () => {
    const payload = {
      cadenavalorid: Number(formState.cadenavalorid),
      denominacion: formState.denominacion,
      referencia: formState.referencia,
      logo: formState.logo,
      tipocanalcomercializacionid: Number(formState.tipocanalcomercializacionid),
      equipocomercialid: Number(formState.equipocomercialid),
      tipocontratoid: Number(formState.tipocontratoid),
      montomaximo: Number(desenmascarar(formState.montomaximo)),
      montomaximoutilizado: Number(desenmascarar(formState.montomaximoutilizado)),
      porcentajemaximoutilizado: Number(desenmascarar(formState.porcentajemaximoutilizado)),
      monedaid: Number(formState.monedaid),
      activa: formState.activa,
      modelodocumentoid: Number(formState.modelodocumentoid) || 0,
    };

    actualizarMutation.mutate(payload, {
      onSuccess: () => {
        toast.success("Cadena de valor modificada exitosamente");
        setConfirmOpen(false);
        onSuccess();
        onClose();
      },
      onError: (err) => {
        console.error("Error al actualizar cadena:", err);
        toast.error("Ocurrió un error al modificar la cadena de valor", { description: mensajeNegocio(err, "") });
        setConfirmOpen(false);
      }
    });
  };

  const getLogoSrc = (logo) => {
    if (!logo) return "";
    if (logo.startsWith("data:") || logo.startsWith("http")) return logo;
    return `data:image/png;base64,${logo}`;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Modificar cadena de valor"
      subtitle={activeItem?.denominacion}
      icono={<FiEdit2 />}
      maxWidth="780px"
      preventClose={actualizarMutation.isPending}
      footer={
        <>
          <span className={`${f.pieAyuda} ${!formState.monedaid ? f.pieAyudaError : ""}`}>
            {!formState.monedaid
              ? "Esta cadena no tiene moneda asignada. Contactá a soporte para configurarla."
              : sinCambios && tipoModeloDocumentoIdUI && Number(formState.modelodocumentoid) === 0
                ? "Elegí un modelo para guardar."
                : sinCambios
                  ? "No hay cambios para guardar."
                  : "Los campos con * son obligatorios"}
          </span>
          <Button variant="neutro" onClick={onClose} disabled={actualizarMutation.isPending}>
            Cancelar
          </Button>
          <ConPermiso tarea={TAREAS.EditarCadena} control="btnGuardar">
            <Button
              variant="primario"
              onClick={handleSave}
              isLoading={actualizarMutation.isPending}
              disabled={sinCambios || !!errorPendiente}
              title={sinCambios ? "No hay cambios para guardar" : errorPendiente}
            >
              Guardar cambios
            </Button>
          </ConPermiso>
        </>
      }
    >
      <BloqueSoloLectura activo={soloLectura}>
        <div className={f.cuerpo}>
          <CadenaHeaderCard
            compacta
            denominacion={activeItem?.denominacion || formState.denominacion}
            logo={formState.logo || activeItem?.logo}
            referencia={activeItem?.referencia}
            cadenavalorid={activeItem?.cadenavalorid || formState.cadenavalorid}
            cuittercero={activeItem?.cuittercero}
          />

          <SeccionCadena icono={<FiHash />} titulo="Identificación">
            <div className={`${f.grilla} ${f.grilla3}`}>
              <InputSimple label="ID de Cadena" value={formState.cadenavalorid} disabled hideErrorSpace />
              <InputSimple label="Denominación" value={formState.denominacion} disabled hideErrorSpace />
              <InputSimple
                label="Referencia"
                value={formState.referencia}
                onChange={(val) => setFormState({ ...formState, referencia: val })}
                hideErrorSpace
              />
            </div>
            <CargaLogoCadena
              logoSrc={getLogoSrc(formState.logo)}
              onElegir={triggerFileSelect}
              onQuitar={() => setFormState({ ...formState, logo: "" })}
            />
          </SeccionCadena>

          <SeccionCadena icono={<FiBriefcase />} titulo="Configuración comercial">
            <div className={`${f.grilla} ${f.grilla3}`}>
              <SelectSimple
                label="Canal Comercialización *"
                placeholder="Seleccione canal comercial..."
                options={canalesOpciones}
                value={formState.tipocanalcomercializacionid}
                onChange={(val) => handleInputChange("tipocanalcomercializacionid", val)}
                hideErrorSpace
              />
              <SelectSimple
                label="Equipo Comercial *"
                placeholder="Seleccione equipo comercial..."
                options={equiposOpciones}
                value={formState.equipocomercialid}
                onChange={(val) => handleInputChange("equipocomercialid", val)}
                hideErrorSpace
              />
              <SelectSimple
                label="Tipo de Contrato *"
                placeholder="Seleccione tipo de contrato..."
                options={contratosOpciones}
                value={formState.tipocontratoid}
                onChange={(val) => handleInputChange("tipocontratoid", val)}
                hideErrorSpace
              />
            </div>
          </SeccionCadena>

          <SeccionCadena icono={<FiFileText />} titulo="Modelo de documento">
            <div className={`${f.grilla} ${f.grilla2}`}>
              <div className={f.campo}>
                <SelectSimple
                  label="Tipo de Modelo"
                  placeholder="Seleccione tipo de modelo..."
                  options={tiposModeloDocumentoOpciones}
                  value={tipoModeloDocumentoIdUI}
                  onChange={handleTipoModeloDocumentoChange}
                  hideErrorSpace
                />
                {!tipoModeloDocumentoIdUI && Number(formState.modelodocumentoid) > 0 && (
                  <span className={f.ayuda}>
                    Modelo actual N.º {formState.modelodocumentoid}. Elegí un tipo para cambiarlo.
                  </span>
                )}
              </div>
              <div className={f.campo}>
                <SelectSimple
                  label="Modelo de Documento"
                  placeholder={
                    cargandoModelosDocumento
                      ? "Cargando..."
                      : tipoModeloDocumentoIdUI && modelosDocumentoOpciones.length === 0
                        ? "Sin modelos disponibles"
                        : "Seleccione modelo..."
                  }
                  options={modelosDocumentoOpciones}
                  value={formState.modelodocumentoid !== "0" ? formState.modelodocumentoid : ""}
                  onChange={(val) => handleInputChange("modelodocumentoid", val)}
                  disabled={!tipoModeloDocumentoIdUI || modelosDocumentoOpciones.length === 0}
                  hideErrorSpace
                />
                {!cargandoModelosDocumento && modelosDocumentoOcultos > 0 && modelosDocumentoOpciones.length === 0 && (
                  <span className={f.ayuda}>
                    Sin modelos disponibles para este tipo.
                  </span>
                )}
              </div>
            </div>
          </SeccionCadena>

          <SeccionCadena icono={<FiDollarSign />} titulo="Límites financieros">
            <div className={`${f.grilla} ${f.grilla2}`}>
              <SelectSimple
                label="Moneda *"
                placeholder="Sin moneda asignada"
                options={monedasOpciones}
                value={formState.monedaid}
                onChange={() => {}}
                disabled
                hideErrorSpace
              />
              <div className={f.campo}>
                <InputSimple
                  label="Monto Máximo *"
                  value={formState.montomaximo}
                  onChange={(val) => handleInputChange("montomaximo", val)}
                  mask="$ num"
                  blocks={{ num: bloqueNumerico() }}
                  lazy={false}
                  sinIconos
                  disabled={!formState.monedaid}
                />
                {!formState.monedaid && <span className={f.ayudaEnCampo}>Sin moneda asignada</span>}
                {formState.monedaid && (
                  <MontoEnPalabras value={desenmascarar(formState.montomaximo)} />
                )}
              </div>
              <div className={f.campo}>
                <InputSimple
                  label="Monto Máximo Utilizado *"
                  value={formState.montomaximoutilizado}
                  onChange={(val) => handleInputChange("montomaximoutilizado", val)}
                  mask="$ num"
                  blocks={{ num: bloqueNumerico() }}
                  lazy={false}
                  sinIconos
                  disabled={!formState.monedaid}
                />
                {!formState.monedaid && <span className={f.ayudaEnCampo}>Sin moneda asignada</span>}
                {formState.monedaid && (
                  <MontoEnPalabras value={desenmascarar(formState.montomaximoutilizado)} />
                )}
              </div>
              <InputSimple
                label="Porcentaje Máximo Utilizado (%) *"
                value={formState.porcentajemaximoutilizado}
                onChange={(val) => handleInputChange("porcentajemaximoutilizado", val)}
                mask="% num"
                blocks={{ num: bloqueNumerico(100) }}
                lazy={false}
                hideErrorSpace
              />
            </div>
          </SeccionCadena>

          <input
            type="file"
            ref={fileInputRef}
            style={{ display: "none" }}
            accept={FORMATOS_ARCHIVO.imagen.accept}
            onChange={handleFileChange}
          />
        </div>
      </BloqueSoloLectura>

      <ConfirmacionModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmSave}
        titulo="Confirmar modificación"
        mensaje="¿Estás seguro de que deseas guardar los cambios realizados en esta cadena de valor?"
        confirmText="Guardar"
        cancelText="Cancelar"
        isLoading={actualizarMutation.isPending}
      />
    </Modal>
  );
};

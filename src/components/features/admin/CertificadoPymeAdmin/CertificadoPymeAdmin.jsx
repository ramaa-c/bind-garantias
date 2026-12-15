import React, { useState } from "react";
import { FiAward, FiRefreshCw, FiCheckCircle, FiXCircle, FiEdit2, FiTrash2, FiPlus } from "react-icons/fi";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { sociosService } from "../../../../services/sociosService";
import { useCertificadoPyme } from "../../../../hooks/useSocios";
import { useTamanioEmpresa, useTipoActividadGlobal } from "../../../../hooks/useCatalogos";
import { formatearTextoCatalogo } from "../../../../utils/textoCatalogo";
import { Button } from "../../../ui/Button/Button";
import { InputSimple } from "../../../ui/InputSimple/InputSimple";
import { SelectFechaSimple } from "../../../ui/SelectFechaSimple/SelectFechaSimple";
import { SelectSimple } from "../../../ui/SelectSimple/SelectSimple";
import { Modal } from "../../../ui/Modal/Modal";
import { ConfirmacionModal } from "../../../ui/ConfirmacionModal/ConfirmacionModal";
import styles from "./CertificadoPymeAdmin.module.css";
import { Badge } from "../../../ui/Badge/Badge";
import { Tarjeta } from "../../../ui/Tarjeta/Tarjeta";
import { EstadoVacio } from "../../../ui/EstadoVacio/EstadoVacio";
import { ConPermiso } from "../../../guards/ConPermiso/ConPermiso";
import { TAREAS } from "../../../../seguridad/permisos";

const TONO_VIGENCIA = { ok: "exito", porVencer: "advertencia", vencido: "error" };

const FORM_INICIAL = { fchDesde: "", fchHasta: "", numero: "", observaciones: "", sector: "", tamanio: "0" };

// Ids de TipoActividadGlobal / TamanioEmpresa de SGR+. La API exige un sector (1 a 5): con 0 la migración
// del socio a SGR+ falla por la clave foránea de TipoActividadGlobal.
const SECTOR_MINIMO = 1;
const SECTOR_MAXIMO = 5;
const aOpciones = (lista, campoId, conId = false) =>
  [...lista]
    .sort((a, b) => Number(a[campoId]) - Number(b[campoId]))
    .map((item) => {
      const descripcion = formatearTextoCatalogo(item.descripcion);
      return { value: String(item[campoId]), label: conId ? `${item[campoId]} - ${descripcion}` : descripcion };
    });

const esSectorAdmitido = (s) => {
  const id = Number(s.tipoactividadglobalid);
  return id >= SECTOR_MINIMO && id <= SECTOR_MAXIMO;
};

const etiquetaDe = (opciones, valor) => opciones.find((o) => o.value === String(valor))?.label;

const formatearFecha = (fecha) => {
  if (!fecha) return "-";
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "short" }).format(d);
};

// Mismo formato que getCSharpIsoDate (usado en toda la app para mandar
// fechas al backend): sin milisegundos ni "Z", así calza con
// WSSocioCertificadoPYME.fchDesde/fchHasta ("yyyy-MM-ddTHH:mm:ss").
// SelectFechaSimple entrega un ISO completo (con milisegundos y "Z").
const aFechaBackend = (isoCompleto) => {
  if (!isoCompleto) return null;
  return isoCompleto.split(".")[0];
};

// 0 = certificado viejo cargado sin sector: el formulario lo deja vacío para obligar a elegirlo
const sectorGuardado = (c) => {
  const id = String(c?.tipoactividadglobalid ?? c?.TipoActividadGlobalId ?? "");
  return id === "0" ? "" : id;
};

const MS_POR_DIA = 1000 * 60 * 60 * 24;

// Días restantes de vigencia (o vencidos) + un tono para el pill. Sin fecha
// de vencimiento válida no hay nada que mostrar - el llamador decide si
// renderiza el pill o no.
const calcularVigencia = (hasta) => {
  const hastaDate = hasta ? new Date(hasta) : null;
  if (!hastaDate || Number.isNaN(hastaDate.getTime())) return null;
  const diasRestantes = Math.ceil((hastaDate.getTime() - Date.now()) / MS_POR_DIA);
  let tono = "ok";
  if (diasRestantes < 0) tono = "vencido";
  else if (diasRestantes <= 30) tono = "porVencer";
  return { diasRestantes, tono };
};

// Panel admin para el Certificado PyME de un socio: NO es el documento
// (eso sigue siendo un SocioArchivo común, vía la precarga de LUFE), es la
// fila de SocioCertificadoPYME que condiciona si el socio puede migrar a
// SGR+ o no. Esa tabla no se completa sola — se carga llamando a
// Socio/CertificadoVigente con Vincular=true (botón "Reverificar", el mismo
// chequeo que ya corre una vez en Paso1Cuit), o a mano acá si CASFOG/LUFE
// no refleja la realidad.
export function CertificadoPymeAdmin({ socioId, cuit }) {
  const queryClient = useQueryClient();
  const { data: certificados, isLoading } = useCertificadoPyme(socioId);
  const { data: sectores } = useTipoActividadGlobal();
  const { data: tamanios } = useTamanioEmpresa();
  const sectoresAdmitidos = (sectores?.raw || []).filter(esSectorAdmitido);
  const nombresSector = aOpciones(sectoresAdmitidos, "tipoactividadglobalid");
  const opcionesSector = aOpciones(sectoresAdmitidos, "tipoactividadglobalid", true);
  const nombresTamanio = aOpciones(tamanios?.raw || [], "tamanioempresaid");
  const opcionesTamanio = aOpciones(tamanios?.raw || [], "tamanioempresaid", true);
  const [reverificando, setReverificando] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [certificadoEditando, setCertificadoEditando] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [confirmEliminarOpen, setConfirmEliminarOpen] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const lista = Array.isArray(certificados) ? certificados : [];
  // Si el backend llegara a guardar más de uno, el más reciente (mayor ID)
  // es el que manda — el resto queda solo como historial, no se muestra.
  const certificadoActual = [...lista].sort(
    (a, b) =>
      (Number(b.sociocertificadopymeid ?? b.SocioCertificadoPYMEID) || 0) -
      (Number(a.sociocertificadopymeid ?? a.SocioCertificadoPYMEID) || 0),
  )[0];
  const tieneCertificado = !!certificadoActual;

  const claveConsulta = ["socios", "certificadoPyme", Number(socioId) || null];

  // Despues de guardar o eliminar se actualiza la lista en el momento (con lo que devolvio la API) y se vuelve a
  // pedir al servidor: antes solo se invalidaba y el panel seguia en "No habilitado" hasta recargar la pagina.
  const idDe = (c) => Number(c?.sociocertificadopymeid ?? c?.SocioCertificadoPYMEID) || 0;
  const invalidarConsulta = async (guardado) => {
    if (guardado && typeof guardado === "object" && idDe(guardado) > 0) {
      queryClient.setQueryData(claveConsulta, (previo) => {
        const lista = Array.isArray(previo) ? previo.filter((c) => idDe(c) !== idDe(guardado)) : [];
        return [...lista, guardado];
      });
    }
    await queryClient.refetchQueries({ queryKey: claveConsulta, type: "all" });
  };

  const handleReverificar = async () => {
    if (!cuit) {
      toast.error("No se pudo detectar el CUIT del socio.");
      return;
    }
    setReverificando(true);
    try {
      const resultado = await sociosService.obtenerCertificadoVigente(cuit, true);
      await invalidarConsulta();
      if (resultado.status === 200) {
        toast.success("Certificado PyME vigente confirmado.");
      } else {
        toast.error("No se encontró un Certificado PyME vigente para este CUIT en CASFOG/LUFE.");
      }
    } catch (err) {
      toast.error("No se pudo verificar el Certificado PyME: " + err.message);
    } finally {
      setReverificando(false);
    }
  };

  const abrirAlta = () => {
    setCertificadoEditando(null);
    setForm(FORM_INICIAL);
    setModalAbierto(true);
  };

  const abrirEdicion = () => {
    if (!certificadoActual) return;
    setCertificadoEditando(certificadoActual);
    setForm({
      fchDesde: certificadoActual.fchdesde ?? certificadoActual.fchDesde ?? "",
      fchHasta: certificadoActual.fchhasta ?? certificadoActual.fchHasta ?? "",
      numero: certificadoActual.numero ?? certificadoActual.Numero ?? "",
      observaciones: certificadoActual.observaciones ?? certificadoActual.Observaciones ?? "",
      sector: sectorGuardado(certificadoActual),
      tamanio: String(certificadoActual.tamanioempresaid ?? certificadoActual.TamanioEmpresaId ?? 0),
    });
    setModalAbierto(true);
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    const numero = String(form.numero ?? "").trim();
    if (!numero || !form.sector) return;
    setGuardando(true);
    try {
      const payload = {
        sociocertificadopymeid:
          certificadoEditando?.sociocertificadopymeid ?? certificadoEditando?.SocioCertificadoPYMEID ?? 0,
        socioid: socioId,
        fchdesde: aFechaBackend(form.fchDesde),
        fchhasta: aFechaBackend(form.fchHasta),
        numero,
        observaciones: form.observaciones,
        tipoactividadglobalid: Number(form.sector),
        tamanioempresaid: Number(form.tamanio) || 0,
      };
      let guardado;
      if (certificadoEditando) {
        guardado = await sociosService.actualizarCertificadoPyme(payload);
        toast.success("Certificado PyME actualizado.");
      } else {
        guardado = await sociosService.crearCertificadoPyme(payload);
        toast.success("Certificado PyME cargado.");
      }
      setModalAbierto(false);
      await invalidarConsulta(guardado);
    } catch (err) {
      toast.error("No se pudo guardar el Certificado PyME: " + err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async () => {
    if (!certificadoActual) return;
    setEliminando(true);
    try {
      const id = certificadoActual.sociocertificadopymeid ?? certificadoActual.SocioCertificadoPYMEID;
      await sociosService.eliminarCertificadoPyme(id);
      toast.success("Certificado PyME eliminado.");
      setConfirmEliminarOpen(false);
      queryClient.setQueryData(claveConsulta, (previo) =>
        Array.isArray(previo) ? previo.filter((c) => idDe(c) !== Number(id)) : [],
      );
      await invalidarConsulta();
    } catch (err) {
      toast.error("No se pudo eliminar el Certificado PyME: " + err.message);
    } finally {
      setEliminando(false);
    }
  };

  const numeroActual = certificadoActual?.numero ?? certificadoActual?.Numero;
  const observacionesActuales = certificadoActual?.observaciones ?? certificadoActual?.Observaciones;
  const fchDesdeActual = certificadoActual?.fchdesde ?? certificadoActual?.fchDesde;
  const fchHastaActual = certificadoActual?.fchhasta ?? certificadoActual?.fchHasta;
  const sectorActual = sectorGuardado(certificadoActual);
  const tamanioActual = certificadoActual?.tamanioempresaid ?? certificadoActual?.TamanioEmpresaId;
  const vigencia = tieneCertificado ? calcularVigencia(fchHastaActual) : null;

  return (
    <div className={styles.tabPage}>
      <div className={styles.scroll}>
        {/* Antes esto era una tarjeta angosta (max-width 42rem) centrada
            sobre un contenedor mucho más ancho, dejando aire vacío a los
            costados sin motivo — un solo registro (no una lista) igual
            necesita usar el ancho real para no verse como que "falta
            contenido". El hero ocupa todo el ancho, y los datos pasan de
            líneas sueltas a una grilla de fichas (mismo lenguaje que ya usa
            la pestaña "Datos" de esta misma página). */}
        <section className={styles.hero}>
          <span className={styles.heroIcon}>
            <FiAward size={20} />
          </span>
          <div className={styles.heroInfo}>
            <h3>Certificado PyME</h3>
            <p className={styles.heroHint}>
              Condiciona si este socio puede migrar a SGR+. No es el documento del legajo (ese sigue siendo el
              archivo precargado desde LUFE) — es el registro que confirma que tiene un certificado vigente
              habilitado.
            </p>
          </div>
          <Badge
            tono={isLoading ? "neutro" : tieneCertificado ? "exito" : "error"}
            tamano="md"
            icono={isLoading ? null : tieneCertificado ? <FiCheckCircle /> : <FiXCircle />}
            className={styles.badge}
          >
            {isLoading ? "Verificando..." : tieneCertificado ? "Habilitado" : "No habilitado"}
          </Badge>
        </section>

        {!isLoading && tieneCertificado && (
          <>
            <Tarjeta as="section" padding="md" className={styles.vigenciaCard}>
              <div>
                <span className={styles.factLabel}>Vigencia</span>
                <span className={styles.vigenciaFechas}>
                  {formatearFecha(fchDesdeActual)} — {formatearFecha(fchHastaActual)}
                </span>
              </div>
              {vigencia && (
                <Badge tono={TONO_VIGENCIA[vigencia.tono]} tamano="md" className={styles.vigenciaPill}>
                  {vigencia.tono === "vencido"
                    ? `Venció hace ${Math.abs(vigencia.diasRestantes)} días`
                    : `Vence en ${vigencia.diasRestantes} días`}
                </Badge>
              )}
            </Tarjeta>

            <section className={styles.factsGrid}>
              <div className={styles.factCell}>
                <span className={styles.factLabel}>N° de certificado</span>
                <span className={styles.factValue}>{numeroActual || "—"}</span>
              </div>
              <div className={styles.factCell}>
                <span className={styles.factLabel}>Sector</span>
                <span className={styles.factValue}>{etiquetaDe(nombresSector, sectorActual) || "Sin definir (editalo)"}</span>
              </div>
              <div className={styles.factCell}>
                <span className={styles.factLabel}>Tamaño</span>
                <span className={styles.factValue}>{etiquetaDe(nombresTamanio, tamanioActual) || "—"}</span>
              </div>
              <div className={styles.factCell}>
                <span className={styles.factLabel}>Observaciones</span>
                <span className={styles.factValue}>{observacionesActuales || "—"}</span>
              </div>
            </section>
          </>
        )}

        {!isLoading && !tieneCertificado && (
          <EstadoVacio
            icon={FiXCircle}
            tono="error"
            title="Sin Certificado PyME cargado"
            message="El socio no va a poder migrar a SGR+ hasta que tenga uno cargado. Reverificá contra CASFOG/LUFE o cargalo a mano con los botones de abajo."
          />
        )}
      </div>

      {/* Dos grupos (reverificar vs. editar/eliminar) en vez de todos los
          botones sueltos en una fila: con espacio, quedan separados
          (space-between); en un contenedor angosto, la @container query de
          abajo los apila cada uno a ancho completo - se adapta al ancho
          real del panel, no al del viewport. */}
      <div className={styles.footer}>
        <div className={styles.footerGroup}>
          <ConPermiso tarea={TAREAS.EmpresaCertificadoPyme} control="btnReverificar">
            <Button variant="secundario" tamano="sm" onClick={handleReverificar} isLoading={reverificando}>
              <FiRefreshCw size={12} /> Reverificar (CASFOG/LUFE)
            </Button>
          </ConPermiso>
        </div>
        <div className={styles.footerGroup}>
          {tieneCertificado ? (
            <>
              <ConPermiso tarea={TAREAS.EmpresaCertificadoPyme} control="btnEditar">
                <Button variant="secundario" tamano="sm" onClick={abrirEdicion}>
                  <FiEdit2 size={12} /> Editar
                </Button>
              </ConPermiso>
              <ConPermiso tarea={TAREAS.EmpresaCertificadoPyme} control="btnEliminar">
                <Button variant="peligro" tamano="sm" onClick={() => setConfirmEliminarOpen(true)}>
                  <FiTrash2 size={12} /> Eliminar
                </Button>
              </ConPermiso>
            </>
          ) : (
            <ConPermiso tarea={TAREAS.EmpresaCertificadoPyme} control="btnCargarManual">
              <Button variant="secundario" tamano="sm" onClick={abrirAlta}>
                <FiPlus size={12} /> Cargar a mano
              </Button>
            </ConPermiso>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalAbierto}
        onClose={() => setModalAbierto(false)}
        title={certificadoEditando ? "Editar Certificado PyME" : "Cargar Certificado PyME"}
        subtitle="Carga manual, sin depender de CASFOG/LUFE."
        icono={<FiAward />}
        maxWidth="540px"
        preventClose={guardando}
        footer={
          <>
            <span className={styles.pieAyuda}>Los campos con * son obligatorios</span>
            <Button type="button" variant="neutro" onClick={() => setModalAbierto(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="form-certificado-pyme"
              variant="primario"
              isLoading={guardando}
              disabled={!String(form.numero ?? "").trim() || !form.sector}
              title={!String(form.numero ?? "").trim() || !form.sector ? "Completá los campos obligatorios" : undefined}
            >
              {certificadoEditando ? "Guardar" : "Cargar certificado"}
            </Button>
          </>
        }
      >
        <form id="form-certificado-pyme" onSubmit={handleGuardar} className={styles.form}>
          <InputSimple
            label="Número de certificado *"
            value={form.numero}
            onChange={(val) => setForm((f) => ({ ...f, numero: val }))}
            hideErrorSpace
            aria-required="true"
          />
          <div className={styles.formRow}>
            <SelectSimple
              label="Sector *"
              value={form.sector}
              onChange={(val) => setForm((f) => ({ ...f, sector: val }))}
              options={opcionesSector}
              isSearchable={false}
              hideErrorSpace
            />
            <SelectSimple
              label="Tamaño"
              value={form.tamanio}
              onChange={(val) => setForm((f) => ({ ...f, tamanio: val }))}
              options={opcionesTamanio}
              isSearchable={false}
              hideErrorSpace
            />
          </div>
          <div className={styles.formRow}>
            <SelectFechaSimple
              label="Vigente desde"
              value={form.fchDesde}
              onChange={(val) => setForm((f) => ({ ...f, fchDesde: val }))}
              hideErrorSpace
              disableFuture
            />
            <SelectFechaSimple
              label="Vigente hasta"
              value={form.fchHasta}
              onChange={(val) => setForm((f) => ({ ...f, fchHasta: val }))}
              hideErrorSpace
            />
          </div>
          <InputSimple
            label="Observaciones"
            value={form.observaciones}
            onChange={(val) => setForm((f) => ({ ...f, observaciones: val }))}
            hideErrorSpace
          />
        </form>
      </Modal>

      <ConfirmacionModal
        isOpen={confirmEliminarOpen}
        onClose={() => setConfirmEliminarOpen(false)}
        onConfirm={handleEliminar}
        titulo="Eliminar Certificado PyME"
        mensaje="¿Confirmás eliminar el Certificado PyME de este socio? A partir de ahí, no va a poder migrar a SGR+ hasta que se cargue uno nuevo."
        icono={<FiTrash2 />}
        detalle={
          numeroActual
            ? {
                badge: "PY",
                titulo: `Certificado N° ${numeroActual}`,
                subtitulo: `Vigencia ${formatearFecha(fchDesdeActual)} — ${formatearFecha(fchHastaActual)}`,
              }
            : undefined
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        tono="peligro"
        isLoading={eliminando}
      />
    </div>
  );
}

export default CertificadoPymeAdmin;

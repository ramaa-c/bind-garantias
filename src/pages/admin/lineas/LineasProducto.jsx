import React, { useState } from "react";
import { FiEdit, FiLink, FiPlus, FiInbox } from "react-icons/fi";
import { toast } from "sonner";

import { useTiposProducto, useObligaciones } from "../../../hooks/useCatalogos";
import {
  useObtenerProductosPorLimite,
  useAsociarProductoLimite,
  useActualizarProductoLimite,
} from "../../../hooks/useLinea";

import {
  Modal,
  Button,
  Skeleton,
  InputSimple,
  SelectSimple,
} from "../../../components/ui";
import { CadenaSelectCard } from "../../../components/features/admin/CadenaSelectCard/CadenaSelectCard";
import { useBloqueoAdminRestringido } from "../../../hooks/useBloqueoAdminRestringido";
import styles from "./LineasProductos.module.css";
import { EstadoVacio } from "../../../components/ui/EstadoVacio/EstadoVacio";
import { ConPermiso } from "../../../components/guards/ConPermiso/ConPermiso";
import { TAREAS, OCULTO } from "../../../seguridad/permisos";
import { usePermisos } from "../../../hooks/useSeguridad";

// --- CHILD COMPONENT: SKELETON CARD ---
const LineaSkeletonCard = () => {
  return (
    <div className={styles.lineaCard}>
      <div className={styles.cardHeader} style={{ padding: "0.75rem 1rem" }}>
        <div className={styles.headerTitleWrapper}>
          <Skeleton height="0.95rem" width="140px" />
          <Skeleton height="0.7rem" width="80px" />
        </div>
        <div className={styles.headerActions}>
          <Skeleton height="26px" width="26px" radius="0.375rem" />
        </div>
      </div>
      <div
        className={styles.cardBody}
        style={{
          padding: "0.75rem 1rem",
          gap: "0.75rem",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div className={styles.detailItem} style={{ gap: "0.15rem" }}>
          <Skeleton height="0.65rem" width="90px" />
          <Skeleton height="0.85rem" width="120px" />
        </div>
        <div className={styles.detailItem} style={{ gap: "0.15rem" }}>
          <Skeleton height="0.65rem" width="70px" />
          <Skeleton height="0.85rem" width="40px" />
        </div>
      </div>
    </div>
  );
};

// --- CHILD COMPONENT: PRODUCTO CARD ---
const ProductoCard = ({ producto, allObligaciones, onEdit }) => {
  let productoNombreOriginal = "Desconocido";
  if (producto && allObligaciones) {
    const matched = allObligaciones.find(
      (o) => String(o.value) === String(producto.tipoobligacionid),
    );
    if (matched) productoNombreOriginal = matched.label;
  }

  return (
    <div className={styles.lineaCard}>
      <div className={styles.cardHeader} style={{ padding: "0.75rem 1rem" }}>
        <div className={styles.headerTitleWrapper}>
          <h3
            className={`${styles.cardTitle} ${styles.cardTitleBlue}`}
            style={{ fontSize: "0.95rem" }}
          >
            {producto.descripcion || productoNombreOriginal}
          </h3>
          <span className={styles.cardSubtitle} style={{ fontSize: "0.7rem" }}>
            ID Vinculación #{producto.tipoobligaciontipolimiteid}
          </span>
        </div>
        <div className={styles.headerActions}>
          <ConPermiso tarea={TAREAS.LineasProducto} control="grdProductos.Editar">
            <button
              className={styles.iconBtnAction}
              style={{ padding: "0.4rem" }}
              onClick={() => onEdit(producto)}
            >
              <FiEdit size={14} />
            </button>
          </ConPermiso>
        </div>
      </div>

      <div
        className={styles.cardBody}
        style={{
          padding: "0.75rem 1rem",
          gap: "0.75rem",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div className={styles.detailItem} style={{ gap: "0.15rem" }}>
          <span className={styles.detailLabel} style={{ fontSize: "0.65rem" }}>
            TIPO DE PRODUCTO
          </span>
          <span className={styles.detailValue} style={{ fontSize: "0.85rem" }}>
            {productoNombreOriginal}
          </span>
        </div>
        <div className={styles.detailItem} style={{ gap: "0.15rem" }}>
          <span className={styles.detailLabel} style={{ fontSize: "0.65rem" }}>
            ID OBLIGACIÓN
          </span>
          <span className={styles.detailValue} style={{ fontSize: "0.85rem" }}>
            #{producto.tipoobligacionid}
          </span>
        </div>
      </div>
    </div>
  );
};

// --- COMPONENT: CONFIG MODAL INNER ---
const ProductoModal = ({
  isOpen,
  activeProducto,
  tipoLimiteId,
  allObligaciones,
  onClose,
}) => {
  const [formData, setFormData] = useState({
    tipoobligacionid: activeProducto?.tipoobligacionid
      ? String(activeProducto.tipoobligacionid)
      : "",
    tipoobligaciontipolimiteid: activeProducto?.tipoobligaciontipolimiteid || 0,
    descripcionProducto: activeProducto?.descripcion || "",
  });

  const asociarMutation = useAsociarProductoLimite();
  const actualizarProductoMutation = useActualizarProductoLimite();

  const handleInputChange = (field, val) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();

    if (faltanObligatorios) return;

    const payload = {
      tipoobligaciontipolimiteid: formData.tipoobligaciontipolimiteid || 0,
      tipoobligacionid: Number(formData.tipoobligacionid),
      tipolimiteid: Number(tipoLimiteId),
      descripcion: formData.descripcionProducto || "",
    };

    if (formData.tipoobligaciontipolimiteid) {
      actualizarProductoMutation.mutate(payload, {
        onSuccess: () => {
          toast.success("Producto actualizado correctamente");
          onClose();
        },
        onError: (err) => {
          toast.error("Error al actualizar el producto: " + err.message);
        },
      });
    } else {
      asociarMutation.mutate(payload, {
        onSuccess: () => {
          toast.success("Producto asociado correctamente");
          onClose();
        },
        onError: (err) => {
          toast.error("Error al asociar el producto: " + err.message);
        },
      });
    }
  };

  const guardandoProducto = asociarMutation.isPending || actualizarProductoMutation.isPending;
  const faltanObligatorios = !formData.tipoobligacionid || !String(formData.descripcionProducto || "").trim();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activeProducto ? "Editar producto" : "Nuevo producto vinculado"}
      icono={<FiLink />}
      maxWidth="540px"
      footer={
        <>
          <span className={styles.ayudaPie}>Los campos con * son obligatorios</span>
          <Button type="button" variant="neutro" onClick={onClose} disabled={guardandoProducto}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="form-producto"
            variant="primario"
            isLoading={guardandoProducto}
            disabled={guardandoProducto || faltanObligatorios}
            title={faltanObligatorios ? "Completá los campos obligatorios" : undefined}
          >
            {formData.tipoobligaciontipolimiteid ? "Guardar cambios" : "Vincular producto"}
          </Button>
        </>
      }
    >
      <form id="form-producto" onSubmit={handleSubmitForm} className={styles.formProducto}>
        <SelectSimple
          label="Producto Base *"
          options={allObligaciones}
          value={formData.tipoobligacionid}
          onChange={(val) => {
            handleInputChange("tipoobligacionid", val);
            const matchedOption = allObligaciones.find((o) => o.value === val);
            if (matchedOption && !formData.descripcionProducto) {
              handleInputChange("descripcionProducto", matchedOption.label);
            }
          }}
        />
        <div className={styles.campoConAyuda}>
          <InputSimple
            label="Nombre Comercial *"
            value={formData.descripcionProducto}
            onChange={(val) => handleInputChange("descripcionProducto", val)}
          />
          <span className={styles.ayudaCampo}>Es el nombre con el que se identifica el producto dentro de esta línea.</span>
        </div>
      </form>
    </Modal>
  );
};
// --- MAIN PAGE COMPONENT ---
export default function LineasProducto() {
  // Defensa en profundidad: ver useBloqueoAdminRestringido.
  const { bloqueado, verificando } = useBloqueoAdminRestringido();
  const grillaVisible = usePermisos().permiso(TAREAS.LineasProducto, "grdProductos") !== OCULTO;
  const [selectedTipoLimiteId, setSelectedTipoLimiteId] = useState("");
  const [activeProducto, setActiveProducto] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: tiposConsultados, isLoading: cargandoTipos } =
    useTiposProducto();
  const limitTypes = verificando ? undefined : tiposConsultados;
  const isLoadingLimitTypes = cargandoTipos || verificando;
  const { data: allObligaciones } = useObligaciones();

  const { data: productosAsociados, isFetching: isFetchingProductos } =
    useObtenerProductosPorLimite(selectedTipoLimiteId);

  const listLimitTypes = limitTypes?.raw || [];
  const obligacionesOptions = allObligaciones?.opciones || [];

  const mappedLimitTypes = listLimitTypes.map((tl) => ({
    cadenavalorid: String(tl.tipolimiteid),
    denominacion: tl.descripcion || tl.label,
    referencia: "LÍNEA",
    cuittercero: null,
    logo: null,
  }));

  const handleOpenConfigModal = (producto = null) => {
    setActiveProducto(producto);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setActiveProducto(null);
    setIsModalOpen(false);
  };

  if (bloqueado) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleBox}>
          <h1>Productos por Línea</h1>
          <p>
            Configurá qué productos financieros están asociados a cada Línea
            (Global)
          </p>
        </div>
        <div className={styles.headerActions}>
          <ConPermiso tarea={TAREAS.LineasProducto} control="btnNuevoProducto">
            <Button
              type="button"
              variant="primario"
              tamano="md"
              onClick={() => handleOpenConfigModal(null)}
              disabled={!selectedTipoLimiteId}
            >
              <FiPlus /> Nuevo producto
            </Button>
          </ConPermiso>
        </div>
      </div>

      <div className={styles.selectorSection}>
        {isLoadingLimitTypes ? (
          <Skeleton height="82px" width="100%" radius="0.75rem" />
        ) : (
          <CadenaSelectCard
            options={mappedLimitTypes}
            value={selectedTipoLimiteId}
            onChange={(val) => setSelectedTipoLimiteId(String(val))}
            placeholder="Seleccionar Línea..."
          />
        )}
      </div>

      <div className={styles.cardSection}>
        {!grillaVisible ? (
          <EstadoVacio icon={FiInbox} message="Tu perfil no tiene habilitada la grilla de productos." />
        ) : selectedTipoLimiteId && isFetchingProductos ? (
          <div className={styles.productoCardGrid}>
            {[1, 2, 3, 4].map((i) => (
              <LineaSkeletonCard key={i} />
            ))}
          </div>
        ) : selectedTipoLimiteId &&
          (!productosAsociados || productosAsociados.length === 0) ? (
          <EstadoVacio
            icon={FiInbox}
            message={'Esta línea global no tiene productos financieros vinculados. Hacé clic en "NUEVO PRODUCTO" para vincular uno.'}
          />
        ) : selectedTipoLimiteId && productosAsociados ? (
          <div className={styles.productoCardGrid}>
            {productosAsociados.map((prod) => (
              <ProductoCard
                key={prod.tipoobligaciontipolimiteid}
                producto={prod}
                onEdit={handleOpenConfigModal}
                allObligaciones={obligacionesOptions}
              />
            ))}
          </div>
        ) : (
          <EstadoVacio icon={FiInbox} message="Seleccioná una línea en el buscador para ver sus productos." />
        )}
      </div>

      <ProductoModal
        key={`${activeProducto?.tipoobligaciontipolimiteid ?? "nuevo"}-${isModalOpen}`}
        isOpen={isModalOpen}
        activeProducto={activeProducto}
        tipoLimiteId={selectedTipoLimiteId}
        allObligaciones={obligacionesOptions}
        onClose={handleCloseModal}
      />
    </div>
  );
}

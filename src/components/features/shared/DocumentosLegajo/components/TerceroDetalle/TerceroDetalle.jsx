import React from "react";
import { REQUERIMIENTO_OBLIGATORIO } from "../../../../../../utils/documentacionTerceros";
import { datosDeTercero } from "../TerceroCard/terceroCardUtils";
import { TerceroCdaEstado } from "../TerceroCdaEstado/TerceroCdaEstado";
import { ColumnaDetalle, FilaVerificacion } from "./ColumnaDetalle";
import styles from "./TerceroDetalle.module.css";

const estadoDocumento = (item) => {
  if (item.archivo || item.local) return "completo";
  return item.requerimiento === REQUERIMIENTO_OBLIGATORIO ? "falta" : "opcional";
};

export function TerceroDetalle({ persona, rol, documentacion, mostrarCda = false, socioIdActivo }) {
  const datos = datosDeTercero(persona);
  const completos = datos.filter((dato) => dato.completo).length;

  return (
    <div className={styles.columnas}>
      <ColumnaDetalle titulo="Datos" resumen={`${completos} de ${datos.length}`}>
        <ul className={styles.lista}>
          {datos.map((dato) => (
            <FilaVerificacion
              key={dato.clave}
              estado={dato.completo ? "completo" : "falta"}
              etiqueta={dato.etiqueta}
              valor={dato.valor}
            />
          ))}
        </ul>
      </ColumnaDetalle>
      {documentacion && (
        <ColumnaDetalle
          titulo="Documentación"
          resumen={`${documentacion.cargados} de ${documentacion.total}`}
        >
          <ul className={styles.lista}>
            {documentacion.items.map((item) => (
              <FilaVerificacion
                key={item.tipoDocumentoId ?? item.clave}
                estado={estadoDocumento(item)}
                etiqueta={item.titulo}
              />
            ))}
          </ul>
        </ColumnaDetalle>
      )}
      {mostrarCda && <TerceroCdaEstado terceroId={persona.id} rol={rol} socioIdActivo={socioIdActivo} />}
    </div>
  );
}

export default TerceroDetalle;

import React, { useState } from "react";
import { FiChevronDown, FiChevronUp, FiEdit2, FiGlobe, FiInbox, FiPlus, FiSearch } from "react-icons/fi";
import { Button } from "../../../../components/ui";
import { TABS_TIPO_PERSONA, esRelacionVisible } from "../../../../utils/relacionesTercerosUtils";
import { TripleRequisito } from "./ControlesRequisito";
import { NO_SE_PIDE } from "./requisitosLegajoUtils";
import styles from "./RequisitosLegajo.module.css";

function DocumentosDeTercero({ modelo, relacion }) {
  const [todos, setTodos] = useState(false);
  const pedidos = modelo.documentosPersona.filter(
    (d) => modelo.guardadoTercero(relacion.id, d.id) !== NO_SE_PIDE || modelo.valorTercero(relacion.id, d.id) !== NO_SE_PIDE,
  );
  const visibles = todos ? modelo.documentosPersona : pedidos;
  return (
    <div className={styles.mobDocs}>
      <span className={styles.alcanceGlobal}>
        <FiGlobe aria-hidden="true" /> Todas las cadenas
      </span>
      {visibles.length === 0 && <p className={styles.mobDocsVacio}>No se le pide ningún documento.</p>}
      {visibles.map((doc) => (
        <div key={doc.id} className={styles.mobDocFila}>
          <span>{doc.descripcion || `Documento #${doc.id}`}</span>
          <TripleRequisito
            corto
            valor={modelo.valorTercero(relacion.id, doc.id)}
            guardado={modelo.guardadoTercero(relacion.id, doc.id)}
            onCambiar={(v) => modelo.cambiarTercero(relacion.id, doc.id, v)}
            etiqueta={`${doc.descripcion} para ${relacion.titulo}`}
            disabled={modelo.soloLecturaTerceros}
          />
        </div>
      ))}
      {modelo.documentosPersona.length > pedidos.length && (
        <button type="button" className={styles.botonTexto} onClick={() => setTodos((v) => !v)}>
          {todos ? "Ver solo los que se piden" : `Ver todos los documentos (${modelo.documentosPersona.length})`}
        </button>
      )}
    </div>
  );
}

function PorCadena({ modelo }) {
  const [tipo, setTipo] = useState("sa");
  const [grupo, setGrupo] = useState("documentos");
  const [abierta, setAbierta] = useState(null);

  if (!modelo.cadenaSeleccionada) {
    return (
      <div className={styles.vacio}>
        <FiInbox aria-hidden="true" />
        <span>Elegí una cadena para ver qué se le pide a la empresa y a sus terceros.</span>
      </div>
    );
  }

  const relaciones = modelo.relaciones.filter((r) => esRelacionVisible(r.clave, tipo));
  const filas = grupo === "documentos" ? modelo.docsEmpresa : relaciones;

  return (
    <>
      <div className={styles.tipos} role="tablist" aria-label="Tipo de persona">
        {TABS_TIPO_PERSONA.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tipo === t.id}
            className={`${styles.tipo} ${tipo === t.id ? styles.tipoActivo : ""}`}
            onClick={() => setTipo(t.id)}
          >
            {t.label}
            {modelo.tiposConCambios.has(t.id) && <i className={styles.puntoCambio} aria-label="con cambios" />}
          </button>
        ))}
      </div>
      <div className={styles.mobSegmento} role="tablist">
        {[
          ["documentos", `Empresa · ${modelo.docsEmpresa.length}`],
          ["relaciones", `Terceros · ${relaciones.length}`],
        ].map(([id, texto]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={grupo === id}
            className={grupo === id ? styles.mobSegmentoActivo : ""}
            onClick={() => setGrupo(id)}
          >
            {texto}
          </button>
        ))}
      </div>

      <div className={styles.mobLista}>
        {filas.map((fila) => {
          const conDocs = grupo === "relaciones" && fila.id && modelo.relacionesCatalogoIds.has(fila.id);
          const expandida = conDocs && abierta === fila.clave;
          return (
            <div key={fila.clave} className={`${styles.mobFila} ${expandida ? styles.mobFilaAbierta : ""}`}>
              <div className={styles.mobFilaCabecera}>
                <strong>{fila.titulo}</strong>
                {conDocs && (
                  <button
                    type="button"
                    className={styles.botonTexto}
                    onClick={() => setAbierta(expandida ? null : fila.clave)}
                    aria-expanded={expandida}
                  >
                    {modelo.resumenTercero(fila.id)}
                    {expandida ? <FiChevronUp aria-hidden="true" /> : <FiChevronDown aria-hidden="true" />}
                  </button>
                )}
              </div>
              <TripleRequisito
                valor={modelo.valorCadena(tipo, grupo, fila.clave)}
                guardado={modelo.guardadoCadena(tipo, grupo, fila.clave)}
                onCambiar={(v) => modelo.cambiarCadena(tipo, grupo, fila.clave, v)}
                etiqueta={fila.titulo}
              />
              {expandida && <DocumentosDeTercero modelo={modelo} relacion={fila} />}
            </div>
          );
        })}
      </div>
    </>
  );
}

function ListaCatalogo({ titulo, items, busqueda, onRenombrar, onActivar, textoActivar }) {
  const termino = busqueda.trim().toLowerCase();
  const filtrados = items.filter(
    (i) => !termino || i.descripcion.toLowerCase().includes(termino) || String(i.id).includes(termino),
  );
  return (
    <section className={styles.mobCatalogo}>
      <div className={styles.mobCatalogoCabecera}>
        <h2>{titulo}</h2>
        <span className={styles.contador}>{items.length}</span>
        <Button type="button" variant="adminSuave" size="sm" onClick={onActivar}>
          <FiPlus aria-hidden="true" /> {textoActivar}
        </Button>
      </div>
      {filtrados.map((item) => (
        <div key={item.id} className={styles.mobCatalogoFila}>
          <span className={styles.idTag}>#{item.id}</span>
          <span className={styles.mobCatalogoNombre}>{item.descripcion || "-"}</span>
          <button
            type="button"
            className={styles.botonIcono}
            onClick={() => onRenombrar(item.id)}
            aria-label={`Renombrar ${item.descripcion}`}
          >
            <FiEdit2 aria-hidden="true" />
          </button>
        </div>
      ))}
      {filtrados.length === 0 && <p className={styles.mobDocsVacio}>Nada coincide con la búsqueda.</p>}
    </section>
  );
}

/** Mobile: lo mismo que la matriz, en listas (opción A del rediseño). */
export function VistaMobile({ modelo, solapa }) {
  const [busqueda, setBusqueda] = useState("");
  if (solapa === "cadena") return <PorCadena modelo={modelo} />;
  return (
    <>
      <p className={styles.notaCatalogo}>
        Los IDs son los del catálogo real de SGR+ y no cambian: acá se activa cada relación o documento para la web y
        se define el nombre que ve el cliente.
      </p>
      <label className={styles.buscador}>
        <FiSearch aria-hidden="true" />
        <input
          type="text"
          placeholder="Buscar por nombre o ID"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar en el catálogo"
        />
      </label>
      <ListaCatalogo
        titulo="Relaciones de terceros"
        items={modelo.relacionesCatalogo}
        busqueda={busqueda}
        onRenombrar={modelo.renombrarRelacion}
        onActivar={modelo.activarRelacion}
        textoActivar="Activar"
      />
      <ListaCatalogo
        titulo="Tipos de documento"
        items={modelo.documentosCatalogo}
        busqueda={busqueda}
        onRenombrar={modelo.renombrarDocumento}
        onActivar={modelo.activarDocumento}
        textoActivar="Activar"
      />
    </>
  );
}

export default VistaMobile;

import {
  FiAward,
  FiBarChart2,
  FiBook,
  FiClipboard,
  FiDollarSign,
  FiFeather,
  FiFileText,
  FiFolder,
  FiHome,
  FiMail,
  FiPercent,
  FiTrendingUp,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";

export const ICONO_POR_DOCUMENTO = {
  estatuto: FiBook,
  eecc: FiBarChart2,
  balance: FiTrendingUp,
  ddjjIva: FiPercent,
  poderes: FiFeather,
  certificadoPyme: FiAward,
  actaDesignacion: FiUserCheck,
  actaSocios: FiUsers,
  f1272: FiClipboard,
  ddjjGanancias: FiDollarSign,
  manifestacionBienes: FiHome,
  constanciaMonotributo: FiFileText,
  cartasDocumento: FiMail,
  otrosDocumentos: FiFolder,
};

export const ESTRUCTURA_LEGAJO = [
  {
    category: "Documentación",
    key: "estatuto",
    info: "Normas constitutivas de la entidad legal.",
  },
  {
    category: "Documentación",
    key: "eecc",
    info: "Estados contables auditados de los últimos ejercicios.",
  },
  {
    category: "Documentación",
    key: "balance",
    info: "Cargá o visualizá el último balance de tu empresa firmado por contador público.",
  },
  {
    category: "Documentación",
    key: "ddjjIva",
    info: "Declaración jurada de IVA y su constancia de presentación.",
  },
  {
    category: "Documentación",
    key: "poderes",
    info: "Documento que autoriza a un representante legal.",
  },
  {
    category: "Documentación",
    key: "certificadoPyme",
    info: "Acredita tu condición ante la ARCA y organismos. Si no lo tenés, podés ",
    linkText: "obtenerlo aquí.",
    url: "https://pyme.produccion.gob.ar/certificado/",
  },
  {
    category: "Documentación",
    key: "actaDesignacion",
    info: "Designación de autoridades vigente o declaración jurada equivalente.",
  },
  {
    category: "Documentación",
    key: "actaSocios",
    info: "Acta de última reunión de socios o asamblea.",
  },
  {
    category: "Documentación",
    key: "f1272",
    info: "Formulario de declaración de PyME ante la ARCA.",
  },
  {
    category: "Documentación",
    key: "ddjjGanancias",
    info: "Declaración jurada de Ganancias presentada ante ARCA.",
  },
  {
    category: "Documentación",
    key: "manifestacionBienes",
    info: "Manifestación de bienes o DDJJ de Bienes Personales.",
  },
  {
    category: "Documentación",
    key: "constanciaMonotributo",
    info: "Constancia de opción al Monotributo de ARCA.",
  },
  {
    category: "Documentación",
    key: "cartasDocumento",
    info: "Cargá o visualizá las cartas documento vinculadas a la empresa.",
  },
  {
    category: "Documentación",
    key: "otrosDocumentos",
    info: "Adjuntá cualquier otro documento que consideres necesario.",
  },
];

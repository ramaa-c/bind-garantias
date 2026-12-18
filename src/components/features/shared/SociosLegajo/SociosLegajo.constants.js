import { FiBriefcase, FiKey, FiPieChart, FiTrendingUp, FiUserCheck, FiUsers, FiFeather } from "react-icons/fi";

export const ICONO_POR_SECCION = {
  perfil: FiBriefcase,
  accionistas: FiPieChart,
  representanteLegal: FiUserCheck,
  apoderados: FiFeather,
  agentesBolsa: FiTrendingUp,
  usuarios: FiKey,
};

export const ICONO_SECCION_POR_DEFECTO = FiUsers;

export const ESTRUCTURA_SOCIOS = [
  {
    category: "Empresa",
    key: "perfil",
    title: "Perfil corporativo",
    info: "Datos identificatorios registrados en la plataforma.",
  },
  {
    category: "Legajo",
    key: "accionistas",
    title: "Composición accionaria",
    info: "Administración del cuadro accionario y participaciones de socios.",
  },
  {
    category: "Legajo",
    key: "representanteLegal",
    title: "Representantes legales",
    info: "Administración de representantes legales habilitados.",
  },
  {
    category: "Legajo",
    key: "apoderados",
    title: "Apoderados",
    info: "Administración de apoderados habilitados para operar en nombre del titular.",
  },
  {
    category: "Legajo",
    key: "agentesBolsa",
    title: "Agentes de bolsa",
    info: "Vinculación y administración de agentes de bolsa y cuentas comitentes.",
  },
  {
    category: "Accesos",
    key: "usuarios",
    title: "Vincular usuarios",
    info: "Otorgá acceso a otros usuarios para operar con esta empresa.",
  },
];

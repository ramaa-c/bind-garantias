import { createContext, useContext } from "react";

export const LegajoAdminContext = createContext(false);

export const useLegajoAdmin = () => useContext(LegajoAdminContext);

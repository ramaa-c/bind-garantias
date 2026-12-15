import React, { Suspense, lazy } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { ChannelProvider } from "./context/ChannelContext";
import { useChannel } from "./context/useChannel";
import { Toaster } from "sonner";
import DashboardLayout from "./components/layout/DashboardLayout/DashboardLayout";
import OnboardingGuard from "./components/guards/OnboardingGuard/OnboardingGuard";
import LegajoDataGuard from "./components/guards/LegajoDataGuard/LegajoDataGuard";
import AdminGuard from "./components/guards/AdminGuard/AdminGuard";
import GuestGuard from "./components/guards/GuestGuard/GuestGuard";
import SessionTimeoutManager from "./components/guards/SessionTimeoutManager/SessionTimeoutManager";
import AdminLayout from "./components/layout/Admin/AdminLayout/AdminLayout";
import TenantLayout from "./components/layout/TenantLayout/TenantLayout";
import LoadingScreen from "./components/ui/LoadingScreen/LoadingScreen";
import "./styles/scroll.css";
import "./App.css";

const Login = lazy(() => import("./pages/cliente/auth/Login"));
const LoginAdmin = lazy(() => import("./pages/admin/auth/LoginAdmin"));
const Registro = lazy(() => import("./pages/cliente/auth/Registro"));
const CrearClave = lazy(() => import("./pages/cliente/auth/CrearClave"));
const ConfirmarCorreo = lazy(
  () => import("./pages/cliente/auth/ConfirmarCorreo"),
);
const Solicitudes = lazy(
  () => import("./pages/cliente/solicitudes/Solicitudes"),
);
const AceptarTerminos = lazy(
  () => import("./pages/cliente/auth/AceptarTerminos"),
);
const RecuperarClave = lazy(
  () => import("./pages/cliente/auth/RecuperarClave"),
);
const AltaOperacion = lazy(() =>
  import("./pages/cliente/operaciones/alta-operacion/AltaOperacion").then(
    (m) => ({ default: m.AltaOperacion }),
  ),
);
const DocumentacionView = lazy(
  () => import("./pages/cliente/operaciones/documentacion/DocumentacionView"),
);
const SociosView = lazy(
  () => import("./pages/cliente/operaciones/socios/SociosView"),
);
const NotFound = lazy(() => import("./pages/shared/NotFound/NotFound"));
const CadenaInactiva = lazy(
  () => import("./pages/shared/CadenaInactiva/CadenaInactiva"),
);
const FueraDeServicio = lazy(
  () => import("./pages/shared/FueraDeServicio/FueraDeServicio"),
);
const AltaDatosEmpresa = lazy(
  () => import("./pages/cliente/onboarding/AltaDatosEmpresa/AltaDatosEmpresa"),
);
const SeleccionarEmpresa = lazy(
  () =>
    import("./pages/cliente/onboarding/SeleccionarEmpresa/SeleccionarEmpresa"),
);
const ElegirEmpresa = lazy(
  () => import("./pages/cliente/onboarding/ElegirEmpresa/ElegirEmpresa"),
);
const UsuariosEmpresa = lazy(() => import("./pages/cliente/usuarios/UsuariosEmpresa"));
const Dashboard = lazy(() => import("./pages/admin/dashboard/Dashboard"));
const Empresas = lazy(() => import("./pages/admin/empresas/Empresas"));
const EmpresaDetalle = lazy(
  () => import("./pages/admin/empresas/EmpresaDetalle"),
);
const Usuarios = lazy(() => import("./pages/admin/usuarios/Usuarios"));
const Terminos = lazy(() => import("./pages/admin/configuracion/Terminos"));
const CadenasValor = lazy(
  () => import("./pages/admin/cadenas-valor/CadenasValor"),
);
const CadenasCda = lazy(() => import("./pages/admin/cadenas-valor/CadenasCda"));
const CdasGlobales = lazy(() => import("./pages/admin/cdas/CdasGlobales"));
const CdaFormPage = lazy(() => import("./pages/admin/cdas/CdaFormPage"));
const LineasCadena = lazy(() => import("./pages/admin/lineas/LineasCadena"));
const LineasProducto = lazy(
  () => import("./pages/admin/lineas/LineasProducto"),
);
const ModoOffline = lazy(
  () => import("./pages/admin/configuracion/ModoOffline"),
);
const RequisitosLegajo = lazy(() => import("./pages/admin/configuracion/RequisitosLegajo"));
const VariablesParametrizacion = lazy(
  () => import("./pages/admin/configuracion/VariablesParametrizacion"),
);
const PermisosPerfil = lazy(() => import("./pages/admin/seguridad/PermisosPerfil"));

// Rutas de la zona cliente, compartidas por los dos modos de ruteo (ver
// utils/tenantConfig.js): cuelgan de "/" cuando la cadena se resuelve por
// hostname, y de "/:cadenaSlug" en el modo legacy. Van todas con path
// relativo justamente para poder montarse igual en los dos lugares (los
// <Navigate to="../algo"> resuelven bien en ambos casos).
const rutasCliente = (
  <>
    <Route index element={<Navigate to="login" replace />} />
              <Route
                path="login"
                element={
                  <GuestGuard>
                    <Login />
                  </GuestGuard>
                }
              />
              <Route
                path="ingresar"
                element={<Navigate to="../login" replace />}
              />
              <Route
                path="registro"
                element={
                  <GuestGuard>
                    <Registro />
                  </GuestGuard>
                }
              />

              <Route path="0" element={<CrearClave />} />
              <Route path="0/:token" element={<CrearClave />} />

              <Route path="confirmar-correo" element={<ConfirmarCorreo />} />
              <Route
                path="recuperar-clave"
                element={
                  <GuestGuard>
                    <RecuperarClave />
                  </GuestGuard>
                }
              />

              <Route
                path="legajo"
                element={
                  <OnboardingGuard>
                    <LegajoDataGuard>
                      <DashboardLayout conAyuda>
                        <SociosView />
                      </DashboardLayout>
                    </LegajoDataGuard>
                  </OnboardingGuard>
                }
              />
              <Route
                path="socios"
                element={<Navigate to="../legajo" replace />}
              />
              <Route
                path="documentacion"
                element={
                  <OnboardingGuard>
                    <LegajoDataGuard>
                      <DashboardLayout>
                        <DocumentacionView />
                      </DashboardLayout>
                    </LegajoDataGuard>
                  </OnboardingGuard>
                }
              />
              <Route
                path="inicio"
                element={<Navigate to="../legajo" replace />}
              />

              <Route
                path="solicitudes"
                element={
                  <OnboardingGuard>
                    <LegajoDataGuard>
                      <DashboardLayout>
                        <Solicitudes />
                      </DashboardLayout>
                    </LegajoDataGuard>
                  </OnboardingGuard>
                }
              />

              <Route
                path="terminos"
                element={
                  <OnboardingGuard>
                    <AceptarTerminos />
                  </OnboardingGuard>
                }
              />
              <Route
                path="alta-datos-empresa"
                element={
                  <OnboardingGuard>
                    <DashboardLayout>
                      <AltaDatosEmpresa />
                    </DashboardLayout>
                  </OnboardingGuard>
                }
              />
              <Route
                path="seleccionar-empresa"
                element={
                  <OnboardingGuard>
                    <DashboardLayout>
                      <SeleccionarEmpresa />
                    </DashboardLayout>
                  </OnboardingGuard>
                }
              />
              <Route
                path="usuarios"
                element={
                  <OnboardingGuard>
                    <DashboardLayout>
                      <UsuariosEmpresa />
                    </DashboardLayout>
                  </OnboardingGuard>
                }
              />
              <Route
                path="elegir-empresa"
                element={
                  <OnboardingGuard>
                    <DashboardLayout>
                      <ElegirEmpresa />
                    </DashboardLayout>
                  </OnboardingGuard>
                }
              />
              <Route
                path="alta-operacion"
                element={
                  <OnboardingGuard>
                    <DashboardLayout>
                      <AltaOperacion />
                    </DashboardLayout>
                  </OnboardingGuard>
                }
              />
  </>
);

const redireccionesAdminLegacy = (
  <>
    <Route path="admin" element={<Navigate to="/admin" replace />} />
    <Route path="admin/dashboard" element={<Navigate to="/admin" replace />} />
    <Route path="admin/usuarios" element={<Navigate to="/admin/usuarios" replace />} />
    <Route path="admin/terminos" element={<Navigate to="/admin/terminos" replace />} />
    <Route
      path="admin/cadenas-valor"
      element={<Navigate to="/admin/cadenas-valor" replace />}
    />
    <Route
      path="admin/lineas-productos"
      element={<Navigate to="/admin/lineas-productos" replace />}
    />
  </>
);

// Rutas de /admin/*: se montan tanto en modo legacy como en modo-por-host.
// Un usuario común de un banco jamás llega acá (AdminGuard lo filtra), pero
// un UsuarioCadenaValor (admin restringido a su propia cadena, ver
// Login.jsx → resolverDestinoPostLogin) entra desde el login normal de SU
// banco y necesita que /admin exista en ESE mismo árbol de rutas — si solo
// viviera en rutasLegacy, entrar por el dominio enmascarado del banco lo
// mandaría a un 404 después de loguearse.
const rutasAdmin = (
  <>
    <Route
      path="/admin"
      element={
        <AdminGuard>
          <AdminLayout>
            <Dashboard />
          </AdminLayout>
        </AdminGuard>
      }
    />

    <Route
      path="/admin/empresas"
      element={
        <AdminGuard>
          <AdminLayout>
            <Empresas />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/empresas/:id"
      element={
        <AdminGuard>
          <AdminLayout>
            <EmpresaDetalle />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/usuarios"
      element={
        <AdminGuard>
          <AdminLayout>
            <Usuarios />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/terminos"
      element={
        <AdminGuard>
          <AdminLayout>
            <Terminos />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/cadenas-valor"
      element={
        <AdminGuard>
          <AdminLayout>
            <CadenasValor />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/cadenas-cda"
      element={
        <AdminGuard>
          <AdminLayout>
            <CadenasCda />
          </AdminLayout>
        </AdminGuard>
      }
    />

    <Route
      path="/admin/cdas"
      element={
        <AdminGuard>
          <AdminLayout>
            <CdasGlobales />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/cdas/nuevo"
      element={
        <AdminGuard>
          <AdminLayout>
            <CdaFormPage />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/cdas/:cdaId"
      element={
        <AdminGuard>
          <AdminLayout>
            <CdaFormPage />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/lineas-productos"
      element={
        <AdminGuard>
          <AdminLayout>
            <LineasProducto />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/lineas-cda"
      element={<Navigate to="/admin/cadenas-cda?pantalla=PANTALLA_LINEAS" replace />}
    />
    <Route
      path="/admin/lineas-cadenas"
      element={
        <AdminGuard>
          <AdminLayout>
            <LineasCadena />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/modo-offline"
      element={
        <AdminGuard>
          <AdminLayout>
            <ModoOffline />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route
      path="/admin/relaciones-documentos"
      element={
        <AdminGuard>
          <AdminLayout>
            <RequisitosLegajo />
          </AdminLayout>
        </AdminGuard>
      }
    />
    <Route path="/admin/requisitos-legajo" element={<Navigate to="/admin/relaciones-documentos" replace />} />
    <Route path="/admin/tipos-relacion-socio" element={<Navigate to="/admin/relaciones-documentos" replace />} />
    <Route path="/admin/tipos-documento-archivo" element={<Navigate to="/admin/relaciones-documentos" replace />} />
    <Route
      path="/admin/variables-parametrizacion"
      element={
        <AdminGuard>
          <AdminLayout>
            <VariablesParametrizacion />
          </AdminLayout>
        </AdminGuard>
      }
    />

    <Route
      path="/admin/seguridad"
      element={
        <AdminGuard>
          <AdminLayout>
            <PermisosPerfil />
          </AdminLayout>
        </AdminGuard>
      }
    />

    {/* Redirecciones de compatibilidad para rutas legacy de admin */}
    <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
  </>
);

// Rutas del panel admin + las de cliente con el ID en el path. Es el árbol
// que se sirve cuando el hostname NO corresponde a ninguna cadena de
// /tenants.json: exactamente lo mismo que había antes de introducir el
// ruteo por hostname, para no romper links viejos ya circulando (mails de
// creación de clave, favoritos) ni el acceso al admin.
const rutasLegacy = (
  <>
    {/* Antes acá se auto-seleccionaba la primera cadena activa y se
        redirigía a /{cadenaId}/login (ver RootRedirect, ya eliminado) —
        pedido explícito de sacarlo: la URL de cada cadena se arma siempre a
        mano, nunca automática, y un redirect acá (aunque sea client-side)
        rompe el enmascarado de la URL en el entorno del banco. Ese riesgo no aplica al admin: nunca estuvo enmascarado
        (su URL siempre mostró /login o /admin), así que no hay nada que
        proteger acá. Con el deploy por carpeta (una por banco + una para
        admin, con tenants.json vacío) llegar a "/" en modo legacy significa
        "este hostname no es de ningún banco" — se interpreta como el
        entrypoint de admin y se manda directo a /login en vez de 404. */}
    <Route path="/" element={<Navigate to="/login" replace />} />
    <Route path="/login" element={<LoginAdmin />} />
    <Route path="/not-found" element={<NotFound />} />
    <Route path="/cadena-inactiva" element={<CadenaInactiva />} />
    <Route path="/fuera-de-servicio" element={<FueraDeServicio />} />

    <Route path="/0" element={<CrearClave />} />
    <Route path="/0/:token" element={<CrearClave />} />
    <Route
      path="/recuperar-clave"
      element={
        <GuestGuard>
          <RecuperarClave />
        </GuestGuard>
      }
    />
    <Route path="/confirmar-correo" element={<ConfirmarCorreo />} />

    <Route path="/:cadenaSlug" element={<TenantLayout />}>
      {rutasCliente}
      {redireccionesAdminLegacy}
    </Route>

    {rutasAdmin}
  </>
);

// El árbol de rutas se elige según cómo se haya resuelto la cadena de valor
// (ver utils/tenantConfig.js). Va en un componente aparte de App porque
// necesita leer el ChannelContext, y App es justamente quien monta el
// provider.
const RutasApp = () => {
  const { modoPorHost } = useChannel();

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        {modoPorHost ? (
          <>
            {/* El hostname ya identifica la cadena: las pantallas de cliente
                cuelgan de la raíz, sin ID en la URL. /admin también vive
                acá (rutasAdmin) porque un UsuarioCadenaValor de ESTE banco
                entra por el login normal de este mismo dominio y necesita
                que /admin exista en este árbol — no es un acceso "cruzado"
                a otro banco, AdminGuard igual lo deja ver solo lo suyo. */}
            <Route path="/not-found" element={<NotFound />} />
            <Route path="/cadena-inactiva" element={<CadenaInactiva />} />
            <Route path="/fuera-de-servicio" element={<FueraDeServicio />} />
            <Route path="/" element={<TenantLayout />}>
              {rutasCliente}
            </Route>
            {rutasAdmin}
          </>
        ) : (
          rutasLegacy
        )}

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <BrowserRouter>
      <ChannelProvider>
        <Toaster position="top-right" closeButton theme="dark" />
        <SessionTimeoutManager />
        <RutasApp />
      </ChannelProvider>
    </BrowserRouter>
  );
}

export default App;

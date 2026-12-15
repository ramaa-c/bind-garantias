import React, { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { FiUser, FiLock, FiAlertCircle, FiShield, FiMail, FiCheckCircle } from "react-icons/fi";
import {
  Modal,
  Button,
  InputSimple,
  InputPasswordSeguro,
  Skeleton,
} from "../../../ui";
import { useAuthStore } from "../../../../store/useAuthStore";
import {
  useObtenerPorNombreOEmail,
  useActualizarUsuario,
  useCambiarPassword,
  useSolicitarPrimeraClave,
} from "../../../../hooks/useUsuario";
import { useChannel } from "../../../../context/useChannel";
import {
  esClaveActualIncorrecta,
  esDemasiadosIntentos,
  esUrlNoAdmitida,
  avisarUrlNoAdmitida,
} from "../../../../utils/usuarioUtils";
import { cerrarSesionLocal } from "../../../../api/axios";
import { mensajeNegocio } from "../../../../utils/mensajesError";
import styles from "./CuentaUsuarioModal.module.css";
import { ConPermiso } from "../../../guards/ConPermiso/ConPermiso";
import { TAREAS } from "../../../../seguridad/permisos";
import { Pestanas } from "../../../ui/Pestanas/Pestanas";
import { Tarjeta } from "../../../ui/Tarjeta/Tarjeta";
import { Aviso } from "../../../ui/Aviso/Aviso";

const usernameSchema = z.object({
  denominacion: z
    .string()
    .trim()
    .min(3, "Debe tener al menos 3 caracteres")
    .max(60, "Máximo 60 caracteres"),
});

const passwordSchema = z
  .object({
    oldPassword: z.string().min(1, "Ingresá tu contraseña actual"),
    newPassword: z
      .string()
      .min(12, "Mínimo 12 caracteres")
      .max(128, "Máximo 128 caracteres")
      .regex(/[a-z]/, "Incluir una minúscula")
      .regex(/[A-Z]/, "Incluir una mayúscula")
      .regex(/[0-9]/, "Incluir un número")
      .regex(/[!_.*@#$%^&()\-+]/, "Incluir un caracter especial"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.oldPassword, {
    message: "Debe ser distinta de la contraseña actual",
    path: ["newPassword"],
  });

const SEGUNDOS_REENVIO = 60;
const formatearCuentaRegresiva = (segundos) =>
  `${String(Math.floor(segundos / 60)).padStart(2, "0")}:${String(segundos % 60).padStart(2, "0")}`;

const extraerRegistroUsuario = (db) => {
  if (!db) return null;
  if (Array.isArray(db)) return db[0] || null;
  if (db.items) return db.items[0] || null;
  if (db.data) return db.data[0] || null;
  return db;
};

export const CuentaUsuarioModal = ({ isOpen, onClose }) => {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [seccionMovil, setSeccionMovil] = useState("usuario");
  const [primeraClaveEnviada, setPrimeraClaveEnviada] = useState(false);
  const [segundosReenvio, setSegundosReenvio] = useState(0);
  const { baseAcceso } = useChannel();

  const {
    data: usuarioDb,
    isPending: isLoadingUsuario,
    refetch: refetchUsuario,
  } = useObtenerPorNombreOEmail(isOpen ? user?.email || "" : "");

  const registro = extraerRegistroUsuario(usuarioDb);
  const usuarioWebId =
    registro?.usuariowebid ?? registro?.UsuarioWebID ?? registro?.id ?? null;
  const denominacionActual = registro?.denominacion ?? registro?.Denominacion ?? "";
  const tieneClave = registro?.tieneclave !== false;

  const actualizarUsuarioMutation = useActualizarUsuario();
  const cambiarPasswordMutation = useCambiarPassword();
  const solicitarPrimeraClaveMutation = useSolicitarPrimeraClave();

  useEffect(() => {
    if (!isOpen) {
      setPrimeraClaveEnviada(false);
      setSegundosReenvio(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (segundosReenvio <= 0) return;
    const id = setTimeout(() => setSegundosReenvio((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [segundosReenvio]);

  const {
    control: usernameControl,
    handleSubmit: handleUsernameSubmit,
    reset: resetUsernameForm,
    formState: { errors: usernameErrors, isDirty: usernameIsDirty },
  } = useForm({
    resolver: zodResolver(usernameSchema),
    defaultValues: { denominacion: "" },
  });

  useEffect(() => {
    if (isOpen && usuarioWebId) {
      resetUsernameForm({ denominacion: denominacionActual || "" });
    }
  }, [isOpen, usuarioWebId, denominacionActual, resetUsernameForm]);

  const {
    control: passwordControl,
    handleSubmit: handlePasswordSubmit,
    watch: watchPassword,
    reset: resetPasswordForm,
    setError: setPasswordError,
    formState: { errors: passwordErrors, isValid: isPasswordValid },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    mode: "onChange",
    defaultValues: { oldPassword: "", newPassword: "", confirmPassword: "" },
  });

  const newPasswordValue = watchPassword("newPassword") || "";
  const confirmPasswordValue = watchPassword("confirmPassword") || "";

  useEffect(() => {
    if (!isOpen) {
      resetPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
    }
  }, [isOpen, resetPasswordForm]);

  const onSubmitUsername = (formData) => {
    if (!usuarioWebId) {
      toast.error("No se pudo identificar al usuario logueado; recargá la página e intentá de nuevo.");
      return;
    }
    const denominacion = formData.denominacion.trim();

    actualizarUsuarioMutation.mutate(
      { ...registro, usuariowebid: usuarioWebId, denominacion },
      {
        onSuccess: () => {
          toast.success("Nombre de usuario actualizado correctamente");
          setUser({ ...user, nombre: denominacion });
          resetUsernameForm({ denominacion });
        },
        onError: (error) => {
          const status = error?.response?.status;
          const mensaje = error?.response?.data?.message;
          toast.error(
            status && status < 500 ? "No se pudo actualizar" : "Error de servidor",
            {
              description:
                mensaje ||
                "Ocurrió un error al actualizar el nombre de usuario. Intentá nuevamente.",
            },
          );
        },
      },
    );
  };

  const onSolicitarPrimeraClave = () => {
    solicitarPrimeraClaveMutation.mutate(window.location.origin + baseAcceso, {
      onSuccess: () => {
        setPrimeraClaveEnviada(true);
        setSegundosReenvio(SEGUNDOS_REENVIO);
      },
      onError: (error) => {
        const status = error?.response?.status;
        if (status === 401) return;
        if (status === 409) {
          refetchUsuario();
          setPrimeraClaveEnviada(false);
          toast.info("Tu cuenta ya tiene una contraseña");
          return;
        }
        if (status === 429) {
          toast.error("Demasiados pedidos", {
            description:
              "Ya te enviamos varios correos. Revisá tu bandeja (y la de spam) o intentá más tarde.",
          });
          return;
        }
        if (status === 403) {
          toast.error("No tenés permiso para esta acción");
          return;
        }
        if (esUrlNoAdmitida(error)) {
          avisarUrlNoAdmitida();
          return;
        }
        toast.error("No pudimos enviar el correo", {
          description: "Intentá nuevamente en unos minutos.",
        });
      },
    });
  };

  const onSubmitPassword = (formData) => {
    if (!usuarioWebId) {
      toast.error("No se pudo identificar al usuario logueado; recargá la página e intentá de nuevo.");
      return;
    }

    cambiarPasswordMutation.mutate(
      {
        usuarioid: usuarioWebId,
        data: { oldpassword: formData.oldPassword, newpassword: formData.newPassword },
      },
      {
        onSuccess: () => {
          cerrarSesionLocal({
            tipo: "success",
            titulo: "Contraseña actualizada",
            descripcion: "Cambiaste tu contraseña: volvé a ingresar.",
          });
        },
        onError: (error) => {
          const status = error?.response?.status;
          if (esDemasiadosIntentos(error)) {
            toast.error("Demasiados intentos", {
              description: mensajeNegocio(error, "Intentá nuevamente más tarde."),
            });
            return;
          }
          if (esClaveActualIncorrecta(error)) {
            setPasswordError("oldPassword", {
              type: "server",
              message: "La contraseña actual es incorrecta",
            });
            return;
          }
          if (status === 401) {
            cerrarSesionLocal();
            return;
          }
          if (status === 409) {
            toast.error("Tu cuenta todavía no tiene contraseña", {
              description: "Cargala desde Mi cuenta.",
            });
            resetPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
            refetchUsuario();
            return;
          }
          if (status === 400) {
            setPasswordError("newPassword", {
              type: "server",
              message: mensajeNegocio(error, "La contraseña nueva no es válida"),
            });
            return;
          }
          if (status === 403) {
            toast.error("No se pudo actualizar la contraseña", {
              description: mensajeNegocio(
                error,
                "Revisá los datos ingresados e intentá nuevamente.",
              ),
            });
            return;
          }
          toast.error("Error de servidor", {
            description:
              "No pudimos actualizar tu contraseña. Intentá nuevamente más tarde.",
          });
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mi cuenta"
      subtitle="Tu nombre de usuario y tu contraseña de acceso."
      icono={<FiUser />}
      maxWidth="780px"
      footer={
        <Button variant="neutro" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {isLoadingUsuario ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", padding: "0.9rem 1rem", border: "1px solid var(--vidrio-borde)", borderRadius: "var(--radio-lg)" }}>
            <Skeleton width="2.6rem" height="2.6rem" radius="50%" />
            <div style={{ flex: 1 }}>
              <Skeleton width="55%" height="0.9rem" />
              <Skeleton width="30%" height="0.7rem" style={{ marginTop: "0.45rem" }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} style={{ flex: "1 1 16rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                <Skeleton width="50%" height="0.9rem" />
                <Skeleton width="80%" height="0.7rem" />
                <Skeleton width="100%" height="2.6rem" radius="0.5rem" />
                <Skeleton width="9rem" height="2.2rem" radius="0.5rem" style={{ marginLeft: "auto" }} />
              </div>
            ))}
          </div>
        </div>
      ) : !usuarioWebId ? (
        <Aviso tono="error" className={styles.avisoNoDisponible}>
          <p>
            No pudimos identificar tu cuenta de usuario. Intentá nuevamente más
            tarde.
          </p>
        </Aviso>
      ) : (
        <div className={styles.modalBody}>
          <Tarjeta padding="sm" className={styles.identityCard}>
            <div className={styles.identityAvatar} aria-hidden="true">
              {(user?.email || "?").slice(0, 2).toUpperCase()}
            </div>
            <div className={styles.identityTextos}>
              <p className={styles.identityEmail}>{user?.email}</p>
              <p className={styles.identityRole}>Administrador</p>
            </div>
            <span className={styles.identityChip}>
              <FiShield aria-hidden="true" /> Admin
            </span>
          </Tarjeta>

          <div className={styles.selectorMovil}>
            <Pestanas
              llenar
              etiqueta="Qué querés cambiar"
              valor={seccionMovil}
              onChange={setSeccionMovil}
              opciones={[
                { valor: "usuario", etiqueta: "Usuario" },
                { valor: "password", etiqueta: "Contraseña" },
              ]}
            />
          </div>

          <div className={styles.columnsGrid}>
            <form
              className={`${styles.sectionGroup} ${seccionMovil !== "usuario" ? styles.ocultoMovil : ""}`}
              onSubmit={handleUsernameSubmit(onSubmitUsername)}
              noValidate
            >
              <h4 className={styles.sectionTitle}>
                <FiUser /> Nombre de usuario
              </h4>
              <p className={styles.sectionHint}>
                Este nombre se muestra en el panel de administración.
              </p>
              <div className={styles.sectionBody}>
                <InputSimple
                  name="denominacion"
                  control={usernameControl}
                  label="Nombre de usuario"
                  error={usernameErrors.denominacion}
                  disabled={actualizarUsuarioMutation.isPending}
                />
              </div>
              <div className={styles.sectionActions}>
                <ConPermiso tarea={TAREAS.MiCuenta} control="btnGuardarNombre">
                  <Button
                    type="submit"
                    variant="suave"
                    tamano="sm"
                    isLoading={actualizarUsuarioMutation.isPending}
                    disabled={!usernameIsDirty}
                  >
                    Guardar nombre
                  </Button>
                </ConPermiso>
              </div>
            </form>

            {!tieneClave ? (
              <div
                className={`${styles.sectionGroup} ${seccionMovil !== "password" ? styles.ocultoMovil : ""}`}
              >
                <h4 className={styles.sectionTitle}>
                  <FiLock /> Contraseña
                </h4>

                {primeraClaveEnviada ? (
                  <div className={styles.primeraClaveBloque}>
                    <div className={styles.primeraClaveIcono} data-tono="exito" aria-hidden="true">
                      <FiCheckCircle />
                    </div>
                    <p className={styles.primeraClaveTitulo}>Revisá tu correo</p>
                    <p className={styles.primeraClaveTexto}>
                      Te enviamos un correo a <strong>{user?.email}</strong>. Abrí el
                      enlace dentro de los próximos 30 minutos para crear tu
                      contraseña.
                    </p>
                  </div>
                ) : (
                  <div className={styles.primeraClaveBloque}>
                    <div className={styles.primeraClaveIcono} aria-hidden="true">
                      <FiMail />
                    </div>
                    <p className={styles.primeraClaveTitulo}>
                      Todavía no tenés una contraseña
                    </p>
                    <p className={styles.primeraClaveTexto}>
                      Hoy ingresás con un código que te enviamos por correo. Si
                      querés, podés crear una contraseña: te enviaremos un enlace
                      a <strong>{user?.email}</strong> para cargarla. Podés seguir
                      usando el ingreso con código en cualquier momento.
                    </p>
                  </div>
                )}

                <div className={styles.sectionActions}>
                  {primeraClaveEnviada ? (
                    <Button
                      type="button"
                      variant="neutro"
                      tamano="sm"
                      onClick={onSolicitarPrimeraClave}
                      isLoading={solicitarPrimeraClaveMutation.isPending}
                      disabled={segundosReenvio > 0 || solicitarPrimeraClaveMutation.isPending}
                    >
                      {solicitarPrimeraClaveMutation.isPending
                        ? "Enviando…"
                        : segundosReenvio > 0
                          ? `Reenviar correo (${formatearCuentaRegresiva(segundosReenvio)})`
                          : "Reenviar correo"}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primario"
                      tamano="sm"
                      onClick={onSolicitarPrimeraClave}
                      isLoading={solicitarPrimeraClaveMutation.isPending}
                      disabled={solicitarPrimeraClaveMutation.isPending}
                    >
                      {solicitarPrimeraClaveMutation.isPending
                        ? "Enviando…"
                        : "Cargar mi primera clave"}
                    </Button>
                  )}
                </div>
              </div>
            ) : (
            <form
              className={`${styles.sectionGroup} ${seccionMovil !== "password" ? styles.ocultoMovil : ""}`}
              onSubmit={handlePasswordSubmit(onSubmitPassword)}
              noValidate
            >
              <h4 className={styles.sectionTitle}>
                <FiLock /> Contraseña
              </h4>
              <p className={styles.sectionHint}>
                Usá una contraseña que no utilices en otros sitios.
              </p>

              <div className={styles.sectionBody}>
                <InputSimple
                  name="oldPassword"
                  control={passwordControl}
                  label="Contraseña actual"
                  type="password"
                  error={passwordErrors.oldPassword}
                  disabled={cambiarPasswordMutation.isPending}
                />

                <Controller
                  name="newPassword"
                  control={passwordControl}
                  render={({ field }) => (
                    <InputPasswordSeguro
                      {...field}
                      label="Nueva contraseña"
                      currentValue={newPasswordValue}
                      email={user?.email || ""}
                      esValido={!passwordErrors.newPassword && !!newPasswordValue}
                      disabled={cambiarPasswordMutation.isPending}
                      theme="blue"
                    />
                  )}
                />

                <InputSimple
                  name="confirmPassword"
                  control={passwordControl}
                  label="Confirmar nueva contraseña"
                  type="password"
                  esValido={
                    !!confirmPasswordValue &&
                    newPasswordValue === confirmPasswordValue &&
                    !passwordErrors.confirmPassword
                  }
                  error={passwordErrors.confirmPassword}
                  disabled={cambiarPasswordMutation.isPending}
                />
              </div>

              <div className={styles.sectionActions}>
                <ConPermiso tarea={TAREAS.MiCuenta} control="btnCambiarClave">
                  <Button
                    type="submit"
                    variant="suave"
                    tamano="sm"
                    isLoading={cambiarPasswordMutation.isPending}
                    disabled={!isPasswordValid}
                  >
                    Cambiar contraseña
                  </Button>
                </ConPermiso>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default CuentaUsuarioModal;

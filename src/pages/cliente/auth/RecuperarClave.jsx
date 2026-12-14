import React from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { useResetearPassword } from "../../../hooks/useUsuario";
import { InputSimple } from "../../../components/ui/InputSimple/InputSimple";
import { Button } from "../../../components/ui/Button/Button";
import { Alert } from "../../../components/ui/Alert/Alert";
import { useChannel } from "../../../context/useChannel";
import { useThemeStore } from "../../../store/useThemeStore";
import {
  denominacionDesdeEmail,
  FECHA_VENCIMIENTO_USUARIO,
  esDemasiadosIntentos,
  avisarDemasiadosIntentos,
  esUrlNoAdmitida,
  avisarUrlNoAdmitida,
} from "../../../utils/usuarioUtils";
import styles from "./Login.module.css";
import logoBind from "../../../assets/images/bind-g-logo.svg";
import logoBindBlack from "../../../assets/images/bind-g-logo-black.svg";

const recuperarSchema = z.object({
  email: z
    .string()
    .min(1, { message: "El email es obligatorio" })
    .email({ message: "Formato de email inválido" }),
});

const RecuperarClave = () => {
  const navigate = useNavigate();
  const { channelInfo, baseAcceso, esSitioAdmin } = useChannel();
  const theme = useThemeStore((state) => state.theme);

  const {
    control,
    handleSubmit,
  } = useForm({
    resolver: zodResolver(recuperarSchema),
    defaultValues: { email: "" },
  });

  const {
    mutateAsync: enviarCorreoAsync,
    isPending,
  } = useResetearPassword();

  const getCSharpIsoDate = () => {
    const date = new Date();
    return date.toISOString().split(".")[0];
  };

  const onSubmit = async (data) => {
    const canalId = channelInfo.id;

    const payloadReset = {
      email: data.email,
      usuariowebid: 0,
      fchalta: getCSharpIsoDate(),
      fchvencimiento: FECHA_VENCIMIENTO_USUARIO,
      hashseguridad: "",
      estado: "",
      debecambiarclave: "",
      esadministrador: "",
      denominacion: denominacionDesdeEmail(data.email),
      fronturl: window.location.origin + baseAcceso,
    };

    const irAConfirmacion = () =>
      navigate(`${baseAcceso}/confirmar-correo`, {
        replace: true,
        state: { emailIngresado: data.email, canal: canalId, origen: "recuperar" },
      });

    try {
      await enviarCorreoAsync(payloadReset);
      irAConfirmacion();
    } catch (error) {
      const status = error?.response?.status;
      if (!error?.response || status >= 500) {
        toast.error("Error al solicitar el enlace", {
          description: "Ocurrió un error. Intentá más tarde.",
        });
        return;
      }
      if (esDemasiadosIntentos(error)) {
        avisarDemasiadosIntentos();
        return;
      }
      if (esUrlNoAdmitida(error)) {
        avisarUrlNoAdmitida();
        return;
      }
      irAConfirmacion();
    }
  };

  return (
    <div className={styles.layoutSplit}>
      {/* --- COLUMNA IZQUIERDA --- */}
      <section className={styles.sideForm}>
        <div className={styles.globalLogo}>
          <div className={styles.logosWrapper}>
            <img
              src={theme === "light" ? logoBindBlack : logoBind}
              alt="Logo BIND"
              onClick={() => navigate(`${baseAcceso}/login`)}
              className={styles.clickableLogo}
            />
            {channelInfo.id !== "default" && channelInfo.logo && (
              <>
                <div className={styles.logoSeparator} />
                <img
                  src={channelInfo.logo}
                  alt={`Logo ${channelInfo.nombre}`}
                  className={styles.channelLogo}
                />
              </>
            )}
          </div>
        </div>

        <div className={styles.cardModern}>
          <div className={styles.headerText}>
            <h2>¿Olvidaste tu contraseña?</h2>
            <p>
              Completá tu dirección de correo y te enviaremos un email con las
              instrucciones para crear una nueva.
            </p>
          </div>

          <form
            className={styles.formContent}
            onSubmit={handleSubmit(onSubmit)}
          >
            <InputSimple
              name="email"
              control={control}
              label="Email"
              type="text"
              autoComplete="email"
              disabled={isPending}
            />

            <div className={styles.formActions}>
              <Button type="submit" variant="primario" isLoading={isPending}>
                {isPending ? "Enviando..." : "Recuperar contraseña"}
              </Button>
            </div>
          </form>

          <div className={styles.supportContainerModern}>
            <p>
              En caso de tener problemas o dudas con tu cuenta podés ponerte en
              contacto con nosotros en {" "}
              <a
                href="mailto:soporte@bind.com.ar"
                className={styles.linkYellow}
              >
                soporte@bind.com.ar
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* --- COLUMNA DERECHA --- */}
      <section className={styles.sideBrand}>
        <div className={styles.brandContent}>
          {esSitioAdmin ? (
            <>
              <h2 className={styles.brandTitle}>
                Panel de <em>Administración.</em>
              </h2>
              <p className={styles.brandSubtitle}>
                Recuperá el acceso a tu cuenta de administrador.
              </p>
            </>
          ) : (
            <>
              <h2 className={styles.brandTitle}>
                Potenciando y transformando el <em>financiamiento PyME.</em>
              </h2>
              <p className={styles.brandSubtitle}>
                Accedé a la mejor financiación para tu empresa.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default RecuperarClave;

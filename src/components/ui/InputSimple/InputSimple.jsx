import React, { useState, forwardRef } from "react";
import { Controller } from "react-hook-form";
import { IMaskInput } from "react-imask";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { FaCheck } from "react-icons/fa";
import { InfoTooltip } from "../InfoTooltip/InfoTooltip";
import styles from "./InputSimple.module.css";

const InputSimpleField = forwardRef(function InputSimpleField(
  {
    val,
    onCh,
    fieldError,
    error,
    esValido,
    className,
    iconoInicio,
    adornoFinal,
    ayuda,
    tamano,
    hideErrorSpace,
    sinIconos,
    type,
    mask,
    label,
    inputId,
    isFocused,
    setIsFocused,
    showPassword,
    setShowPassword,
    manualOnFocus,
    manualOnBlur,
    ...props
  },
  inputRef,
) {
  const [lastAccepted, setLastAccepted] = useState(undefined);
  const isPasswordType = type === "password";
  const currentType = isPasswordType && showPassword ? "text" : type;

  const hasError = !!(error || fieldError);
  const errorMessage = error?.message || (typeof error === "string" ? error : null) || fieldError?.message;
  const hasValue = val !== undefined && val !== null && String(val).length > 0;

  let statusClass = styles.statusDefault;
  if (hasError) {
    statusClass = styles.statusError;
  } else if (esValido) {
    statusClass = styles.statusSuccess;
  } else if (isFocused) {
    statusClass = styles.statusFocus;
  }

  const sinAccionesVisibles = !esValido && !isPasswordType && !ayuda;

  const containerClasses = [
    styles.group,
    statusClass,
    hasValue || isFocused ? styles.hasValue : "",
    iconoInicio ? styles.conIcono : "",
    adornoFinal ? styles.conAdorno : "",
    tamano === "lg" ? styles.grande : "",
    tamano === "sm" ? styles.compact : "",
    tamano === "sm" && !label ? styles.sinLabel : "",
    hideErrorSpace ? styles.noErrorSpace : "",
    sinIconos || sinAccionesVisibles ? styles.sinIconos : "",
    className,
  ].filter(Boolean).join(" ");

  const handleFocus = (e) => {
    setIsFocused(true);
    if (manualOnFocus) manualOnFocus(e);
  };

  const handleBlur = (e) => {
    setIsFocused(false);
    if (manualOnBlur) manualOnBlur(e);
  };

  return (
    <div className={containerClasses}>
      <div className={`${styles.inputWrapper} ${type === "textarea" ? styles.textareaWrapper : ""}`}>
        {iconoInicio && (
          <span className={styles.iconoInicio} aria-hidden="true">
            {iconoInicio}
          </span>
        )}
        {mask ? (
          <IMaskInput
            id={inputId}
            mask={mask}
            className={styles.input}
            placeholder=" "
            autoComplete="off"
            value={
              val !== undefined &&
              val !== null &&
              String(val) === lastAccepted
                ? undefined
                : val
                  ? String(val)
                  : ""
            }
            onAccept={(value) => {
              setLastAccepted(value);
              if (onCh) onCh(value);
            }}
            onFocus={handleFocus}
            onBlur={handleBlur}
            inputRef={inputRef}
            {...props}
          />
        ) : type === "textarea" ? (
          <textarea
            id={inputId}
            className={`${styles.input} ${styles.textarea}`}
            placeholder=" "
            autoComplete="off"
            value={val || ""}
            onChange={(e) => {
              if (onCh) onCh(e.target.value);
            }}
            onFocus={handleFocus}
            onBlur={handleBlur}
            ref={inputRef}
            {...props}
          />
        ) : (
          <input
            id={inputId}
            type={currentType}
            className={styles.input}
            placeholder=" "
            autoComplete="off"
            value={val || ""}
            onChange={(e) => {
              if (onCh) onCh(e.target.value);
            }}
            onFocus={handleFocus}
            onBlur={handleBlur}
            ref={inputRef}
            {...props}
          />
        )}
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>

        <div className={styles.actions}>
          {esValido && (
            <span className={styles.successIcon}>
              <FaCheck size={12} />
            </span>
          )}
          {ayuda && <InfoTooltip texto={ayuda} tamano="sm" />}
          {isPasswordType && (
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={() => setShowPassword(!showPassword)}
              tabIndex="-1"
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? <FiEyeOff size={17} /> : <FiEye size={17} />}
            </button>
          )}
        </div>

        {adornoFinal && <div className={styles.adornoFinal}>{adornoFinal}</div>}
      </div>

      {hasError && <span className={styles.errorMsg}>{errorMessage}</span>}
    </div>
  );
});

export const InputSimple = forwardRef(({
  control,
  name,
  label,
  type = "text",
  error,
  esValido,
  className = "",
  defaultValue = "",
  value: manualValue,
  onChange: manualOnChange,
  onFocus: manualOnFocus,
  onBlur: manualOnBlur,
  iconoInicio,
  adornoFinal,
  ayuda,
  tamano,
  mask,
  hideErrorSpace = false,
  sinIconos = false,
  ...props
}, ref) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const generatedId = React.useId();
  const inputId = props.id || name || generatedId;

  if (control && name) {
    return (
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        render={({ field: { onChange, value, ref: fieldRef }, fieldState }) => (
          <InputSimpleField
            ref={fieldRef || ref}
            val={value}
            onCh={onChange}
            fieldError={fieldState.error}
            error={error}
            esValido={esValido}
            className={className}
            iconoInicio={iconoInicio}
            adornoFinal={adornoFinal}
            ayuda={ayuda}
            tamano={tamano}
            hideErrorSpace={hideErrorSpace}
            sinIconos={sinIconos}
            type={type}
            mask={mask}
            label={label}
            inputId={inputId}
            isFocused={isFocused}
            setIsFocused={setIsFocused}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            manualOnFocus={manualOnFocus}
            manualOnBlur={manualOnBlur}
            {...props}
          />
        )}
      />
    );
  }

  return (
    <InputSimpleField
      ref={ref}
      val={manualValue}
      onCh={manualOnChange}
      fieldError={null}
      error={error}
      esValido={esValido}
      className={className}
      iconoInicio={iconoInicio}
            adornoFinal={adornoFinal}
            ayuda={ayuda}
            tamano={tamano}
      hideErrorSpace={hideErrorSpace}
      sinIconos={sinIconos}
      type={type}
      mask={mask}
      label={label}
      inputId={inputId}
      isFocused={isFocused}
      setIsFocused={setIsFocused}
      showPassword={showPassword}
      setShowPassword={setShowPassword}
      manualOnFocus={manualOnFocus}
      manualOnBlur={manualOnBlur}
      {...props}
    />
  );
});

InputSimple.displayName = "InputSimple";

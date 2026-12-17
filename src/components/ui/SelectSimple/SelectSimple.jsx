import React, { useState } from "react";
import { Controller } from "react-hook-form";
import ReactSelect from "react-select";
import CreatableSelect from "react-select/creatable";
import inputStyles from "../InputSimple/InputSimple.module.css";
import styles from "./SelectSimple.module.css";
import { Spinner } from "../Spinner/Spinner";
import { useMenuFlotante } from "./useMenuFlotante";

const ALTO_INTERNO = "calc(var(--alto-control) - 2px)";

const clasesSelect = {
  menu: (state) => (state.placement === "top" ? styles.menuArriba : styles.menu),
};

const estilosSelect = {
  control: (base, state) => ({
    ...base,
    backgroundColor: "transparent",
    border: "none",
    boxShadow: "none",
    minHeight: ALTO_INTERNO,
    height: ALTO_INTERNO,
    cursor: state.isDisabled ? "not-allowed" : "pointer",
  }),
  valueContainer: (base) => ({
    ...base,
    padding: "calc(var(--alto-control) * 0.3) 0 0",
    flexWrap: "nowrap",
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: ALTO_INTERNO,
    alignItems: "center",
  }),
  singleValue: (base, state) => ({
    ...base,
    margin: 0,
    color: state.isDisabled ? "var(--color-texto-suave)" : "var(--color-texto)",
    fontWeight: 500,
    fontSize: "var(--texto-control)",
    fontFamily: "var(--fuente)",
    letterSpacing: "0.01em",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  }),
  placeholder: (base) => ({
    ...base,
    margin: 0,
    color: "var(--color-texto-suave)",
    fontSize: "var(--texto-control)",
    fontFamily: "var(--fuente)",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    padding: 0,
    color: "var(--color-texto)",
    fontSize: "var(--texto-control)",
  }),
  indicatorSeparator: () => ({ display: "none" }),
  loadingIndicator: () => ({ display: "none" }),
  dropdownIndicator: (base, state) => ({
    ...base,
    padding: "0 0.75rem",
    color: state.isFocused ? "var(--color-acento-texto)" : "var(--color-texto-suave)",
    "&:hover": { color: "var(--color-acento-texto)" },
  }),
  menu: (base) => ({
    ...base,
    marginTop: "0.375rem",
    padding: "0.375rem",
    backgroundColor: "var(--color-superficie)",
    border: "1px solid var(--color-borde-fuerte)",
    borderRadius: "var(--radio-lg)",
    boxShadow: "var(--sombra-2)",
    overflow: "hidden",
    zIndex: "var(--z-popover)",
  }),
  menuList: (base) => ({
    ...base,
    padding: 0,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: "var(--z-popover)",
  }),
  option: (base, state) => ({
    ...base,
    padding: "0.6rem 0.75rem",
    borderRadius: "var(--radio-md)",
    fontSize: "var(--texto-control)",
    fontWeight: state.isSelected ? 700 : 500,
    cursor: "pointer",
    backgroundColor: state.isSelected
      ? "var(--color-acento)"
      : state.isFocused
        ? "rgba(var(--color-acento-rgb), 0.12)"
        : "transparent",
    color: state.isSelected
      ? "var(--color-sobre-acento)"
      : state.isFocused
        ? "var(--color-acento-texto)"
        : "var(--color-texto)",
    "&:active": {
      backgroundColor: "var(--color-acento)",
      color: "var(--color-sobre-acento)",
    },
  }),
};

export const SelectSimple = ({
  name,
  control,
  label,
  options = [],
  placeholder = "Seleccione...",
  disabled = false,
  isSearchable = false,
  isCreatable = false,
  isLoading = false,
  esValido = false,
  iconoInicio,
  error,
  hideErrorSpace = false,
  value: manualValue,
  onChange: manualOnChange,
  onBlur: manualOnBlur,
  onMenuOpen,
  onMenuClose,
  compact = false,
  className = "",
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const propsMenuFlotante = useMenuFlotante({ onMenuOpen, onMenuClose });

  const renderSelect = (val, onCh, onBl, ref) => {
    let opcionElegida = options.find((c) => String(c.value) === String(val)) || null;
    if (!opcionElegida && isCreatable && val) {
      opcionElegida = { label: val, value: val };
    }
    const hasValue = !!opcionElegida;
    const mensajeError = typeof error === "string" ? error : error?.message;
    const hasError = !!mensajeError;

    let statusClass = inputStyles.statusDefault;
    if (hasError) {
      statusClass = inputStyles.statusError;
    } else if (isFocused) {
      statusClass = inputStyles.statusFocus;
    } else if (esValido && hasValue) {
      statusClass = inputStyles.statusSuccess;
    }

    const icono = isLoading ? <Spinner tamano="sm" /> : iconoInicio;

    const containerClasses = [
      inputStyles.group,
      statusClass,
      hasValue || isFocused ? inputStyles.hasValue : "",
      icono ? inputStyles.conIcono : "",
      hideErrorSpace ? inputStyles.noErrorSpace : "",
      compact ? inputStyles.compact : "",
      className,
    ].filter(Boolean).join(" ");

    const Componente = isCreatable ? CreatableSelect : ReactSelect;

    return (
      <div className={containerClasses}>
        <div className={inputStyles.inputWrapper}>
          {icono && (
            <span className={inputStyles.iconoInicio} aria-hidden="true">
              {icono}
            </span>
          )}
          <div className={inputStyles.selectCampo}>
            <Componente
              ref={ref}
              options={options}
              styles={estilosSelect}
              isDisabled={disabled || isLoading}
              isLoading={isLoading}
              isSearchable={isSearchable || isCreatable}
              placeholder={isFocused ? placeholder : ""}
              value={opcionElegida}
              onChange={(opcion) => {
                if (onCh) onCh(opcion ? opcion.value : "");
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => {
                setIsFocused(false);
                if (onBl) onBl();
              }}
              aria-label={label}
              classNames={clasesSelect}
              formatCreateLabel={(texto) => `Crear "${texto}"`}
              {...propsMenuFlotante}
              {...props}
            />
          </div>
          <label className={inputStyles.label}>{label}</label>
        </div>
        {hasError && !hideErrorSpace && <span className={inputStyles.errorMsg}>{mensajeError}</span>}
      </div>
    );
  };

  if (control && name) {
    return (
      <Controller
        name={name}
        control={control}
        defaultValue=""
        render={({ field: { onChange, onBlur, value, ref } }) => renderSelect(value, onChange, onBlur, ref)}
      />
    );
  }

  return renderSelect(manualValue, manualOnChange, manualOnBlur, null);
};

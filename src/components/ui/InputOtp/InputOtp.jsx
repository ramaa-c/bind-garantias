import React, { useRef, useState, useEffect } from "react";
import styles from "./InputOtp.module.css";

const separarEnCeldas = (valor, length) =>
  Array.from({ length }, (_, i) => (/\d/.test(valor[i] || "") ? valor[i] : ""));

export const InputOtp = ({
  value = "",
  onChange,
  error,
  esValido = false,
  disabled = false,
  length = 6,
}) => {
  const [focusedIndex, setFocusedIndex] = useState(null);
  const [celdas, setCeldas] = useState(() => separarEnCeldas(value, length));
  const [valorPrevio, setValorPrevio] = useState(value);
  const [todoSeleccionado, setTodoSeleccionado] = useState(false);
  const inputsRef = useRef([]);

  if (value !== valorPrevio) {
    setValorPrevio(value);
    if (value !== celdas.join("")) setCeldas(separarEnCeldas(value, length));
  }

  const errorMessage =
    error?.message || (typeof error === "string" ? error : null);
  const hasError = !!error;

  useEffect(() => {
    const firstEmpty = celdas.findIndex((d) => d === "");
    const target = firstEmpty === -1 ? length - 1 : firstEmpty;
    inputsRef.current[target]?.focus();
  }, []);

  const enfocar = (index) => {
    const input = inputsRef.current[Math.max(0, Math.min(index, length - 1))];
    input?.focus();
    input?.select();
  };

  const emitir = (nuevas) => {
    const valor = nuevas.join("");
    setCeldas(nuevas);
    setValorPrevio(valor);
    onChange(valor);
  };

  const escribirDesde = (index, digitos, base = celdas) => {
    const nuevas = base.slice();
    digitos.slice(0, length - index).split("").forEach((d, i) => {
      nuevas[index + i] = d;
    });
    emitir(nuevas);
    enfocar(index + Math.min(digitos.length, length - index));
  };

  const vaciarTodo = () => {
    emitir(Array.from({ length }, () => ""));
    enfocar(0);
  };

  const handleKeyDown = (e, index) => {
    const conModificador = e.ctrlKey || e.metaKey || e.altKey;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setTodoSeleccionado(true);
      return;
    }

    if (todoSeleccionado) {
      setTodoSeleccionado(false);
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        vaciarTodo();
        return;
      }
      if (/^\d$/.test(e.key) && !conModificador) {
        e.preventDefault();
        escribirDesde(0, e.key, Array.from({ length }, () => ""));
        return;
      }
    }

    if (/^\d$/.test(e.key) && !conModificador) {
      e.preventDefault();
      escribirDesde(index, e.key);
      return;
    }

    if (e.key === "Backspace") {
      e.preventDefault();
      const nuevas = celdas.slice();
      if (celdas[index]) {
        nuevas[index] = "";
        emitir(nuevas);
      } else if (index > 0) {
        nuevas[index - 1] = "";
        emitir(nuevas);
        enfocar(index - 1);
      }
      return;
    }

    if (e.key === "Delete") {
      e.preventDefault();
      if (celdas[index]) {
        const nuevas = celdas.slice();
        nuevas[index] = "";
        emitir(nuevas);
      }
      return;
    }

    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      enfocar(index - 1);
      return;
    }
    if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      enfocar(index + 1);
    }
  };

  const handleInput = (e, index) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) return;
    escribirDesde(index, raw);
  };

  const handlePaste = (e) => {
    e.preventDefault();
    setTodoSeleccionado(false);
    const pegado = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pegado) return;
    escribirDesde(0, pegado, Array.from({ length }, () => ""));
  };

  const getStatusClass = (index) => {
    if (hasError) return styles.statusError;
    if (todoSeleccionado || focusedIndex === index) return styles.statusFocus;
    if (esValido) return styles.statusSuccess;
    if (celdas[index]) return styles.statusFilled;
    return styles.statusDefault;
  };

  return (
    <div className={styles.group}>
      <div className={styles.grid}>
        {celdas.map((digit, index) => (
          <div
            key={index}
            className={`${styles.cellWrapper} ${getStatusClass(index)}`}
          >
            <input
              ref={(el) => (inputsRef.current[index] = el)}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              disabled={disabled}
              className={styles.cell}
              onFocus={(e) => {
                setFocusedIndex(index);
                e.target.select();
              }}
              onClick={(e) => {
                setTodoSeleccionado(false);
                e.target.select();
              }}
              onBlur={() => {
                setFocusedIndex(null);
                setTodoSeleccionado(false);
              }}
              onKeyDown={(e) => handleKeyDown(e, index)}
              onInput={(e) => handleInput(e, index)}
              onPaste={handlePaste}
              onChange={() => {}}
              aria-label={`Dígito ${index + 1} de ${length}`}
              autoComplete="one-time-code"
            />
          </div>
        ))}
      </div>

      <div style={{ minHeight: "1.25rem" }}>
        {hasError && (
          <span className={styles.errorMsg} role="alert">
            {errorMessage}
          </span>
        )}
      </div>
    </div>
  );
};

export default InputOtp;

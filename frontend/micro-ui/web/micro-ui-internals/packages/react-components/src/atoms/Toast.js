import React, { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { RoundedCheck, DeleteBtn, ErrorIcon } from "./svgindex";
import ButtonSelector from "./ButtonSelector";

const Toast = (props) => {
  const {
    duration = 3000, // ✅ default 3 sec
    onClose,
    error,
    warning,
    isDleteBtn = true,
  } = props;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // ✅ Auto dismiss logic
  useEffect(() => {
    if (!onClose) return;

    const timer = setTimeout(() => {
      if (onCloseRef.current) {
        onCloseRef.current();
      }
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, !onClose]);

  const showCloseBtn = (isDleteBtn !== false && props.isDleteBtn !== false) && typeof onClose === "function";

  const type = error ? "error" : warning ? "warning" : "success";

  return (
    <div className={`toast-${type}`} style={props.style} role={type === "success" ? "status" : "alert"}>
      {type === "success" ? <RoundedCheck /> : <ErrorIcon />}
      <h2 style={props.labelstyle}>{props.label}</h2>
      {showCloseBtn && (
        <button type="button" className="toast-close" aria-label="Close" onClick={onClose}>
          <DeleteBtn fill="none" />
        </button>
      )}
      {type === "warning" && props.isWarningButtons && (
        <div className="toast-actions">
          <ButtonSelector theme="border" label="NO" onSubmit={props.onNo} />
          <ButtonSelector label="YES" onSubmit={props.onYes} />
        </div>
      )}
    </div>
  );
};

Toast.propTypes = {
  label: PropTypes.string,
  onClose: PropTypes.func,
  isDleteBtn: PropTypes.bool,
  duration: PropTypes.number, // ✅ NEW PROP
};

Toast.defaultProps = {
  label: "",
  onClose: undefined,
  isDleteBtn: true,
  duration: 3000, // ✅ default 3 sec
};

export default Toast;

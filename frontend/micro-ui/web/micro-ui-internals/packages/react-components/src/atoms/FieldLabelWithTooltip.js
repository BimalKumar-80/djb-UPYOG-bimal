import React, { useState, useRef } from "react";
import ReactDOM from "react-dom";
import CardLabel from "./CardLabel";
import { InfoBannerIcon } from "./svgindex";

const FieldLabelWithTooltip = ({ label, isMandatory = false, infoText, tooltipWidth = "220px", placement = "top", className = "", style = {} }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const [coords, setCoords] = useState(null);
  const iconRef = useRef(null);

  const updateCoords = () => {
    if (!iconRef.current || typeof window === "undefined") return;
    const rect = iconRef.current.getBoundingClientRect();
    const widthNum = parseInt(tooltipWidth, 10) || 220;
    const maxW = Math.min(widthNum, window.innerWidth - 16);
    const idealLeft = rect.left + rect.width / 2 - maxW / 2;
    const clampedLeft = Math.max(8, Math.min(idealLeft, window.innerWidth - maxW - 8));
    const showBelow = placement === "bottom" || rect.top < 80;
    setCoords({
      left: clampedLeft,
      top: showBelow ? rect.bottom + 8 : rect.top - 8,
      showBelow,
      maxW,
    });
  };

  const handleOpen = () => {
    updateCoords();
    setShowTooltip(true);
  };

  const handleToggle = () => {
    if (!showTooltip) updateCoords();
    setShowTooltip((prev) => !prev);
  };

  return (
    <CardLabel className={className} style={{ display: "flex", alignItems: "center", gap: "6px", position: "relative", ...style }}>
      <span>
        {label}
        {isMandatory && <span className="check-page-link-button" style={{ color: "red" }}> *</span>}
      </span>
      {infoText && (
        <div
          ref={iconRef}
          className="tooltip"
          style={{ display: "inline-flex", alignItems: "center", cursor: "pointer", position: "relative" }}
          onMouseEnter={handleOpen}
          onMouseLeave={() => setShowTooltip(false)}
          onClick={handleToggle}
        >
          <InfoBannerIcon fill="#708090" />
          {showTooltip &&
            coords &&
            typeof document !== "undefined" &&
            ReactDOM.createPortal(
              <div
                style={{
                  position: "fixed",
                  left: `${coords.left}px`,
                  top: `${coords.top}px`,
                  transform: coords.showBelow ? "none" : "translateY(-100%)",
                  width: `${coords.maxW}px`,
                  backgroundColor: "#333333",
                  color: "#ffffff",
                  textAlign: "center",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontWeight: 400,
                  padding: "6px 10px",
                  lineHeight: "1.4",
                  whiteSpace: "normal",
                  wordBreak: "break-word",
                  zIndex: 99999,
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.25)",
                  pointerEvents: "none",
                }}
              >
                {infoText}
              </div>,
              document.body
            )}
        </div>
      )}
    </CardLabel>
  );
};

export default FieldLabelWithTooltip;

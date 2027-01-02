import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import helplineConfig from "../pages/LandingPage/configs/ContactConfig";

const DJB_WEBSITE = "https://delhijalboard.delhi.gov.in/";
const DEVELOPER_WEBSITE = "https://nitcon.org/";
const HELPLINE = helplineConfig.primarySupport.primary.phone[0];

const Credits = ({ t }) => (
  <div className="app-footer__credits">
    <a href={DJB_WEBSITE} target="_blank" rel="noopener noreferrer">
      {t("CS_FOOTER_COPYRIGHT", "Copyright")} © {new Date().getFullYear()} Delhi Jal Board
    </a>
    <a href={DEVELOPER_WEBSITE} target="_blank" rel="noopener noreferrer">
      {t("CS_FOOTER_DEVELOPED_BY", "Designed & Developed by NITCON Ltd")}
    </a>
  </div>
);

/* "page" sits at the end of a page that scrolls; "bar" is the thin line under forms and lists */
const AppFooter = ({ variant = "bar" }) => {
  const { t } = useTranslation();

  if (variant === "bar") {
    return (
      <footer className="app-footer app-footer--bar">
        <Credits t={t} />
      </footer>
    );
  }

  return (
    <footer className="app-footer app-footer--page">
      <div className="app-footer__links">
        <a className="app-footer__helpline" href={`tel:${HELPLINE}`}>
          {t("CS_FOOTER_HELPLINE", "Helpline")} <strong>{HELPLINE}</strong>
        </a>
        <Link to="/digit-ui/citizen/contact">{t("CS_FOOTER_CONTACT_US", "Contact Us")}</Link>
        <Link to="/digit-ui/citizen/privacy-policy">{t("CS_FOOTER_PRIVACY_POLICY", "Privacy Policy")}</Link>
      </div>
      <Credits t={t} />
    </footer>
  );
};

export default AppFooter;

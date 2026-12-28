import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";

const ErrorConfig = {
  error: {
    imgUrl: `https://s3.ap-south-1.amazonaws.com/egov-qa-assets/error-image.png`,
    infoMessage: "CORE_SOMETHING_WENT_WRONG",
    buttonInfo: "ACTION_TEST_HOME",
  },
  maintenance: {
    imgUrl: `https://s3.ap-south-1.amazonaws.com/egov-qa-assets/maintainence-image.png`,
    infoMessage: "CORE_UNDER_MAINTENANCE",
    buttonInfo: "ACTION_TEST_HOME",
  },
  notfound: {
    imgUrl: `https://s3.ap-south-1.amazonaws.com/egov-qa-assets/PageNotFound.png`,
    infoMessage: "CORE_NOT_FOUND",
    buttonInfo: "ACTION_TEST_HOME",
  },
};

const ErrorComponent = (props) => {
  const { type = "error" } = Digit.Hooks.useQueryParams();
  const config = ErrorConfig[type] || ErrorConfig.error;
  const { t } = useTranslation();

  useEffect(() => {
    const kc = window.keycloak;
    const pathname = window.location.pathname;

    const isLoginPage = pathname.includes("/user/login") || pathname.includes("/citizen");

    // Wait until keycloak is ready
    if (!kc || !kc.didInitialize) return;

    // Not authenticated → trigger login
    if (!kc.authenticated && !isLoginPage) {
      sessionStorage.setItem("post_keycloak_redirect", pathname + window.location.search);

      kc.login({
        redirectUri: window.location.origin + "/digit-ui/user/login",
      });
      return;
    }

    // Try refreshing expired token
    if (kc.authenticated && kc.token && kc.isTokenExpired()) {
      kc.updateToken(30).catch(() =>
        kc.logout({
          redirectUri: window.location.origin + "/digit-ui/home",
          idTokenHint: kc.idToken,
        })
      );
    }

    // If tokens missing → logout
    if (kc.authenticated && (!kc.token || !kc.refreshToken)) {
      kc.logout({
        redirectUri: window.location.origin + "/digit-ui/home",
        idTokenHint: kc.idToken,
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="error-boundary">
      <div className="error-container">
        <img src={config.imgUrl} alt="error" />
        <h1>{t(config.infoMessage)}</h1>
        <button
          onClick={() => {
            props.goToHome();
          }}
        >
          {t(config.buttonInfo)}
        </button>
      </div>
    </div>
  );
};

export default ErrorComponent;

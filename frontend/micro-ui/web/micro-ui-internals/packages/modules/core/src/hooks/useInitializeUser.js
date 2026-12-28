import { useCallback, useEffect, useState } from "react";
import axios from "axios";

const setUserStorage = (userObject) => {
  if (!userObject) return;

  const userType = userObject.type?.toUpperCase();

  const locale =
    JSON.parse(sessionStorage.getItem("Digit.locale") || "null")?.value ||
    "en_IN";

  const prefix = userType === "CITIZEN" ? "Citizen" : "Employee";

  localStorage.setItem(`${prefix}.tenant-id`, userObject.tenantId || "");
  localStorage.setItem("tenant-id", userObject.tenantId || "");

  localStorage.setItem("citizen.userRequestObject", JSON.stringify(userObject));
  localStorage.setItem("locale", locale);
  localStorage.setItem("Employee.locale", locale);
  localStorage.setItem("user-info", JSON.stringify(userObject));
  localStorage.setItem(`${prefix}.user-info`, JSON.stringify(userObject));
};

const initializeUserSession = (userObject) => {
  const user = {
    info: userObject,
  };

  Digit.SessionStorage.set("User", user);
  Digit.UserService.setUser(user);

  setUserStorage(userObject);

  Digit.UserService.setType(
    userObject.type?.toUpperCase() === "CITIZEN"
      ? "citizen"
      : "employee"
  );

  return user;
};

const getApiErrors = (response) =>
  response?.response?.data?.Errors ||
  response?.data?.Errors ||
  response?.Errors ||
  [];

const clearUserSession = () => {
  Digit.SessionStorage.set("User", null);
  Digit.UserService.setUser(null);

  // Keep Keycloak from treating a backend-revoked token as an active session.
  window.keycloak?.clearToken?.();

  localStorage.removeItem("user-info");
  localStorage.removeItem("Employee.user-info");
  localStorage.removeItem("Citizen.user-info");
  localStorage.removeItem("citizen.userRequestObject");
  localStorage.removeItem("token");
  localStorage.removeItem("Citizen.token");
  localStorage.removeItem("Employee.token");
  localStorage.removeItem("tenant-id");
  localStorage.removeItem("Employee.tenant-id");
  localStorage.removeItem("Citizen.tenant-id");
};

const useInitializeUser = (options = {}) => {
  const { enabled = true } = options;

  const [user, setUser] = useState(() => Digit.UserService.getUser());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchUser = useCallback(async () => {
    const kc = window.keycloak;

    if (!kc?.authenticated) {
      setError({
        code: "UNAUTHENTICATED",
        message: "Keycloak user is not authenticated.",
      });
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Fetch user details.
      let userDetailsResponse;

      try {
        userDetailsResponse =
          await Digit.UserService.fetchUserDetails(kc);
      } catch (err) {
        userDetailsResponse = err;
      }

      // 2. Extract API errors.
      const detailsApiErrors = getApiErrors(userDetailsResponse);

      const isAxiosError =
        userDetailsResponse?.isAxiosError === true ||
        userDetailsResponse?.response?.status >= 400;

      if (isAxiosError || detailsApiErrors.length > 0) {
        const apiError = detailsApiErrors[0];

        const errorCode = apiError?.code;
        const errorMessage =
          apiError?.message ||
          userDetailsResponse?.message ||
          "Unable to fetch user details.";

        const isInvalidToken =
          errorCode === "INVALID_TOKEN" ||
          errorMessage.toLowerCase().includes("invalid or expired authentication token") ||
          errorMessage.toLowerCase().includes("token has been revoked");

        console.error("USER DETAILS API ERROR:", {
          status: userDetailsResponse?.response?.status,
          code: errorCode,
          message: errorMessage,
          isInvalidToken,
        });

        const errorState = {
          code: errorCode,
          message: errorMessage,
          isInvalidToken,
        };

        setError(errorState);

        // Redirect when the Keycloak token is invalid or revoked.
        if (isInvalidToken) {
          clearUserSession();
          setUser(null);

          window.location.replace("/digit-ui/user/login");
          return null;
        }

        return null;
      }

      // 3. Extract user information.
      const userInfo =
        userDetailsResponse?.user ||
        userDetailsResponse?.UserRequest ||
        userDetailsResponse;

      if (!userInfo) {
        throw new Error("Unable to fetch user information.");
      }

      // 4. Get tenant ID and UUID.
      const tenantId =
        userInfo.tenantId ||
        kc.idTokenParsed?.tenantId ||
        kc.tokenParsed?.tenantId;

      const uuid =
        userInfo.uuid ||
        kc.tokenParsed?.uuid ||
        kc.tokenParsed?.sub;

      if (!tenantId || !uuid) {
        throw new Error("User UUID or tenant ID is missing.");
      }

      // 5. Fetch complete application user profile.
      const response = await axios.post(
        "/user/_search",
        {
          tenantId,
          uuid: [uuid],
          pageSize: "100",
          RequestInfo: {
            apiId: "Rainmaker",
            authToken: kc.token,
            userInfo,
            msgId: `${Date.now()}|en_IN`,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${kc.token}`,
          },
        }
      );

      const finalUser = response?.data?.user?.[0] || userInfo;

      const resolvedType =
        finalUser?.type ||
        userInfo?.type ||
        kc.idTokenParsed?.type ||
        kc.tokenParsed?.type ||
        import.meta.env.REACT_APP_USER_TYPE;

      if (!resolvedType) {
        throw new Error("User type is missing.");
      }

      // 6. Initialize user session.
      const initializedUser = initializeUserSession({
        ...finalUser,
        type: resolvedType.toUpperCase(),
      });

      setUser(initializedUser);

      return initializedUser;
    } catch (err) {
      const apiErrors = getApiErrors(err);
      const apiError = apiErrors[0];

      console.error("User initialization failed:", err);

      setError({
        code: apiError?.code,
        message: apiError?.message || err.message,
      });

      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      fetchUser();
    }
  }, [enabled, fetchUser]);

  return {
    user,
    loading,
    error,
    fetchUser,
    isAuthenticated: !!user?.info,
  };
};

export default useInitializeUser;

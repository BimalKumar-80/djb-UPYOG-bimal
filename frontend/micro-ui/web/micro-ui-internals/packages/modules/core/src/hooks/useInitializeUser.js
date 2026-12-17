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

  localStorage.setItem(
    "citizen.userRequestObject",
    JSON.stringify(userObject)
  );

  localStorage.setItem("locale", locale);
  localStorage.setItem("Employee.locale", locale);

  localStorage.setItem("user-info", JSON.stringify(userObject));

  localStorage.setItem(
    `${prefix}.user-info`,
    JSON.stringify(userObject)
  );
};

const initializeUserSession = (userObject) => {
  const user = {
    info: userObject,
  };

  // Initialize application session.
  Digit.SessionStorage.set("User", user);
  Digit.UserService.setUser(user);

  // Restore localStorage.
  setUserStorage(userObject);

  // Set application user type.
  Digit.UserService.setType(
    userObject.type?.toUpperCase() === "CITIZEN"
      ? "citizen"
      : "employee"
  );

  return user;
};

const useInitializeUser = (options = {}) => {
  const { enabled = true } = options;

  const [user, setUser] = useState(() => Digit.UserService.getUser());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchUser = useCallback(async () => {
    const kc = window.keycloak;

    if (!kc?.authenticated) {
      setError(new Error("Keycloak user is not authenticated."));
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Fetch user details from Keycloak.
      const userDetailsResponse =
        await Digit.UserService.fetchUserDetails(kc);

      const userInfo =
        userDetailsResponse?.user ||
        userDetailsResponse?.UserRequest ||
        userDetailsResponse;

      if (!userInfo) {
        throw new Error("Unable to fetch user information.");
      }

      // 2. Get tenant ID and UUID.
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

      // 3. Fetch complete application user profile.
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

      if (!finalUser?.type) {
        throw new Error("User type is missing.");
      }

      // 4. Initialize application session and storage.
      const initializedUser = initializeUserSession(finalUser);

      setUser(initializedUser);

      return initializedUser;
    } catch (err) {
      console.error("User initialization failed:", err);

      setError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Automatically fetch user when the hook is mounted.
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
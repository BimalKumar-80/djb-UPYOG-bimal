import Urls from "../../atoms/urls";
import { PublicRequest, Request, ServiceRequest } from "../../atoms/Utils/Request";
import { Storage } from "../../atoms/Utils/Storage";

let logoutInProgress = false;
export const UserService = {
  authenticate: (details) => {
    const data = new URLSearchParams();
    Object.entries(details).forEach(([key, value]) => data.append(key, value));
    data.append("scope", "read");
    data.append("grant_type", "password");
    return ServiceRequest({
      serviceName: "authenticate",
      url: Urls.Authenticate,
      data,
      headers: {
        authorization: `Basic ${window?.globalConfigs?.getConfig("JWT_TOKEN") || "ZWdvdi11c2VyLWNsaWVudDo="}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });
  },
  getType: () => {
    return Storage.get("userType") || localStorage.getItem("Digit.userType") || "citizen";
  },
  setType: (userType) => {
    Storage.set("userType", userType);
    Storage.set("user_type", userType);
    localStorage.setItem("Digit.userType", userType);
  },
  getUser: () => {
    let user = Digit.SessionStorage.get("User");

    // 🔄 Fallback to localStorage if sessionStorage is lost or corrupted
    if (!user || !user.info) {
      const localUser = JSON.parse(localStorage.getItem("Digit.User") || "null");
      const infoOnly =
        JSON.parse(localStorage.getItem("user-info") || "null") ||
        JSON.parse(localStorage.getItem("Citizen.user-info") || "null") ||
        JSON.parse(localStorage.getItem("Employee.user-info") || "null");

      if (localUser && localUser.info) {
        user = localUser;
      } else if (infoOnly) {
        user = { info: infoOnly };
      }

      if (user && user.info) {
        Digit.SessionStorage.set("User", user);
      }
    }
    return user;
  },
  logout: async () => {
    if (logoutInProgress) return;

    logoutInProgress = true;

    const user = UserService.getUser();
    const kc = window.keycloak;

    const isCitizen = user?.info?.type?.toUpperCase() === "CITIZEN" || window.location.pathname.includes("/citizen");

    const redirectUri = window.location.origin +"/digit-ui/user/login";

    try {
      // 1. Call backend logout before clearing the token.
      if (kc?.authenticated) {
        try {
          const response = await ServiceRequest({
            serviceName: "logoutUser",
            url: Urls.UserLogout,
            data: {
              access_token: kc.token,
            },
            auth: true,
            params: {
              tenantId: isCitizen ? Digit.ULBService.getStateId() : Digit.ULBService.getCurrentTenantId(),
            },
          });

          if (response?.error) {
            console.warn("Backend logout failed:", response);
          }
        } catch (error) {
          console.warn("Backend logout failed:", error);
        }
      }
    } finally {
      // 2. Clear Digit session.
      try {
        Digit.SessionStorage.del();
      } catch (error) {
        console.warn("Failed to clear Digit session:", error);
      }

      // 3. Clear browser storage.
      window.sessionStorage.clear();
      window.localStorage.clear();

      // 4. Logout from Keycloak or redirect.
      if (kc?.authenticated) {
        try {
          await kc.logout({
            redirectUri,
            idTokenHint: kc.idToken,
          });
        } catch (error) {
          console.error("Keycloak logout failed:", error);
          window.location.replace(redirectUri);
        }
      } else {
        window.location.replace(redirectUri);
      }
    }
  },
  sendOtp: (details, stateCode) =>
    PublicRequest({
      serviceName: "sendOtp",
      url: Urls.OTP_Send,
      data: details,
      auth: false,
      params: { tenantId: stateCode },
    }),
  validateOtp: async (details) => {
    const response = await ServiceRequest({
      serviceName: "validateOtp",
      url: Urls.OTP_Validate,
      data: details,
      auth: true,
    });
    /* A refused code comes back as an Error object; without this every code would pass */
    if (response instanceof Error) throw response;
    return response;
  },
  setUser: (data) => {
    Digit.SessionStorage.set("User", data);
    localStorage.setItem("Digit.User", JSON.stringify(data));
    if (data?.info) {
      const prefix = data.info.type === "CITIZEN" ? "Citizen" : "Employee";
      localStorage.setItem("user-info", JSON.stringify(data.info));
      localStorage.setItem(`${prefix}.user-info`, JSON.stringify(data.info));
    }
  },
  setExtraRoleDetails: (data) => {
    const userDetails = UserService.getUser();
    const updatedUser = { ...userDetails, extraRoleInfo: data };
    UserService.setUser(updatedUser);
  },
  getExtraRoleDetails: () => {
    return Digit.SessionStorage.get("User")?.extraRoleInfo;
  },
  registerUser: (details, stateCode) =>
    ServiceRequest({
      serviceName: "registerUser",
      url: Urls.RegisterUser,
      data: {
        User: details,
      },
      params: { tenantId: stateCode },
    }),
  updateUser: async (details, stateCode) =>
    ServiceRequest({
      serviceName: "updateUser",
      url: Urls.UserProfileUpdate,
      auth: true,
      data: {
        user: details,
      },
      params: { tenantId: stateCode },
    }),
  updateUserById: async (details) =>
    Request({
      url: "/user/users/_update",
      method: "POST",
      auth: true,
      userService: true,
      data: {
        user: details,
      },
    }),
  //create address for user

  hasAccess: (accessTo) => {
    const user = Digit.UserService.getUser();
    if (!user || !user.info) return false;
    const { roles } = user.info;
    return roles && Array.isArray(roles) && roles.filter((role) => accessTo.includes(role.code)).length;
  },

  changePassword: (details, stateCode) =>
    ServiceRequest({
      serviceName: "changePassword",
      url: Digit.SessionStorage.get("User")?.info ? Urls.ChangePassword1 : Urls.ChangePassword,
      data: {
        ...details,
      },
      auth: true,
      params: { tenantId: stateCode },
    }),

  employeeSearch: (tenantId, filters) => {
    return Request({
      url: Urls.EmployeeSearch,
      params: { tenantId, ...filters },
      auth: true,
    });
  },
  //GET captcha for user
  userCaptchaSearch: async (tenantId, data) => {
    return Request({
      url: Urls.UserCaptcha,
      method: "GET",
    });
  },
  userSearch: async (tenantId, data, filters) => {
    return Request({
      url: Urls.UserSearch,
      params: { ...filters },
      method: "POST",
      auth: true,
      userService: true,
      data: data.pageSize ? { tenantId, ...data } : { tenantId, ...data, pageSize: "100" },
    });
  },
  // user search for user profile
  userSearchNewV2: async (tenantId, data, filters) => {
    return Request({
      url: Urls.UserSearchNewV2,
      params: { ...filters },
      method: "POST",
      auth: true,
      userService: true,
      data: data.pageSize ? { tenantId, ...data } : { tenantId, ...data, pageSize: "100" },
    });
  },
  fetchUserDetails: async (kc) => {
    if (!kc) {
      throw new Error("Keycloak instance (kc) is required");
    }

    if (!kc?.token) {
      throw new Error("Keycloak token not available");
    }

    const requestData = {
      tenantId: Digit.ULBService.getCurrentTenantId(),
      uuid: kc?.uuid,
      userName: kc?.userName,
      userInfo: {
        email: kc?.email || "",
        name: kc?.userName || "",
        tenantId: Digit.ULBService.getCurrentTenantId() || "",
      },
    };

    return Request({
      url: Urls.UserDetails,
      method: "POST",
      auth: true,
      userService: true,
      params: {
        access_token: kc.token,
      },
      data: requestData,
    });
  },
};

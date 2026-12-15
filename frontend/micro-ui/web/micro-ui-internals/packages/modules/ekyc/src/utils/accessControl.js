import { ROLE_PERMISSIONS } from "../config/accessControl";

export const getUserRoles = () => {
  const user = Digit.SessionStorage.get("User");

  return user?.info?.roles?.map((role) => role.code) || [];
};

export const getUserPermissions = () => {
  const roles = getUserRoles();
  
  return [
    ...new Set(
      roles.flatMap((role) => ROLE_PERMISSIONS[role] || [])
    ),
  ];
};

export const hasPermission = (permission) => {
  if (!permission) return false;

  return getUserPermissions().includes(permission);
};

export const hasAnyPermission = (permissions = []) => {
  if (!Array.isArray(permissions) || permissions.length === 0) {
    return false;
  }

  return permissions.some((permission) => hasPermission(permission));
};

export const hasAllPermissions = (permissions = []) => {
  if (!Array.isArray(permissions) || permissions.length === 0) {
    return false;
  }

  return permissions.every((permission) => hasPermission(permission));
};
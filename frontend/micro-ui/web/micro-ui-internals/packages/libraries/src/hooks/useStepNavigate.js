import { useCallback } from "react";
import { useLocation, useParams } from "react-router-dom";
import useCustomNavigate from "./useCustomNavigate";

/**
 * Navigate for a form of several steps that is mounted on a path ending in "/*".
 * The name of a step replaces the step that is open now; a full path is left as it is.
 */
const useStepNavigate = () => {
  const navigate = useCustomNavigate();
  const { pathname } = useLocation();
  const { "*": openStep } = useParams();
  const path = pathname.replace(/\/+$/, "");
  const formPath = openStep ? path.slice(0, path.length - openStep.replace(/\/+$/, "").length - 1) : path;

  return useCallback((to, options) => navigate(to.startsWith("/") ? to : `${formPath}/${to}`, options), [navigate, formPath]);
};

export default useStepNavigate;

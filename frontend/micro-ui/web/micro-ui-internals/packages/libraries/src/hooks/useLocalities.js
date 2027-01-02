import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { getLocalities } from "../services/molecules/getLocalities";
import { LocalityService } from "../services/elements/Localities";

const useLocalities = (tenant, boundaryType = "admin", config, t) => {
  boundaryType = boundaryType.toLocaleLowerCase();
  /* Kept the same between renders, otherwise every render gives a new list and the screens that watch it never settle */
  const select = useCallback((data) => LocalityService?.get(data).map((key) => ({ ...key, i18nkey: t(key.i18nkey) })), [t]);

  return useQuery({
    queryKey: ["BOUNDARY_DATA", tenant, boundaryType],
    queryFn: () => getLocalities[boundaryType](tenant),
    select,
    staleTime: Infinity,
    ...config,
  });
};

export default useLocalities;

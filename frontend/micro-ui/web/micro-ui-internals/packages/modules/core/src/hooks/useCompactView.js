import { useEffect, useState } from "react";

const COMPACT_QUERY = "(max-width: 780px)";

/* True on phones and on narrow windows, where the side menu opens from the header button */
const useCompactView = (mobileView = false) => {
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia(COMPACT_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(COMPACT_QUERY);
    const onChange = (event) => setIsNarrow(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return mobileView || isNarrow;
};

export default useCompactView;

import { useEffect, useRef, useState } from "react";

const ONE_YEAR = 365 * 24 * 60 * 60;

/* A cookie, because signing out and some payment pages empty the local storage */
const cookieName = (userId) => `citizen-favourites-${userId}`;

const readFavourites = (userId) => {
  const prefix = `${cookieName(userId)}=`;
  const entry = document.cookie.split("; ").find((item) => item.startsWith(prefix));
  if (!entry) return [];
  try {
    return decodeURIComponent(entry.slice(prefix.length)).split(",").filter(Boolean);
  } catch (error) {
    return [];
  }
};

const saveFavourites = (userId, favourites) => {
  const value = encodeURIComponent(favourites.join(","));
  const maxAge = favourites.length ? ONE_YEAR : 0;
  document.cookie = `${cookieName(userId)}=${value}; path=/digit-ui; max-age=${maxAge}; samesite=lax`;
};

export const favouriteButtonId = (id) => `favourite-${id}`;

/* Cards the user marked with the star, in the order they were marked. Each user of a browser has their own list */
const useFavourites = (userId) => {
  const [favourites, setFavourites] = useState([]);
  const lastToggled = useRef(null);

  useEffect(() => {
    setFavourites(userId ? readFavourites(userId) : []);
  }, [userId]);

  /* The card moves to the other section, so the keyboard focus follows it */
  useEffect(() => {
    if (!lastToggled.current) return;
    document.getElementById(favouriteButtonId(lastToggled.current))?.focus({ preventScroll: true });
    lastToggled.current = null;
  }, [favourites]);

  const toggleFavourite = (id) => {
    const next = favourites.includes(id) ? favourites.filter((item) => item !== id) : [...favourites, id];
    lastToggled.current = id;
    saveFavourites(userId, next);
    setFavourites(next);
  };

  return { favourites, toggleFavourite };
};

export default useFavourites;

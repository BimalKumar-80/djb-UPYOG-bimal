import React, { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";

const isWithin = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

/* The features of one module, shown beside its pages; on small screens they are a row above the page */
const ModuleNav = ({ label, links }) => {
  const { pathname } = useLocation();
  const listRef = useRef(null);
  const current = links.find(({ link, innerPaths = [] }) => [link, ...innerPaths].some((path) => isWithin(pathname, path)))?.link;

  /* Keeps the current feature in view when the row is wider than the screen */
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector("[aria-current]");
    if (item) list.scrollLeft = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
  }, [current]);

  return (
    <nav className="module-nav" aria-label={label}>
      <div className="module-nav__list" ref={listRef}>
        {links.map(({ link, i18nKey, description, Icon }) => (
          <Link key={link} to={link} className="module-nav__item" title={description} aria-current={link === current ? "page" : undefined}>
            <span className="module-nav__icon" aria-hidden="true">
              {Icon}
            </span>
            <span>{i18nKey}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
};

ModuleNav.propTypes = {
  label: PropTypes.string.isRequired,
  links: PropTypes.arrayOf(
    PropTypes.shape({
      link: PropTypes.string.isRequired,
      i18nKey: PropTypes.string.isRequired,
      description: PropTypes.string,
      Icon: PropTypes.node,
      innerPaths: PropTypes.arrayOf(PropTypes.string),
    }),
  ).isRequired,
};

export default ModuleNav;

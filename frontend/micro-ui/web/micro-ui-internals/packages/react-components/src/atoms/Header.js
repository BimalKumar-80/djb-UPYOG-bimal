import React from "react";

const Header = (props) => {
  return (
    <header className="h1" style={{ ...props.styles, fontSize: "26px", fontFamily: "inherit" }}>
      {props.children}
    </header>
  );
};

export default Header;

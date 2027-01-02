import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";

const range = (length) => Array.from({ length }, (_, index) => index);

const Bar = ({ size = "" }) => <span className={`placeholder-bar ${size}`} />;

const TableShape = ({ rows }) => (
  <div className="placeholder-card">
    <div className="placeholder-row placeholder-row--head">
      {range(5).map((cell) => (
        <Bar key={cell} size="short" />
      ))}
    </div>
    {range(rows).map((row) => (
      <div className="placeholder-row" key={row}>
        {range(5).map((cell) => (
          <Bar key={cell} />
        ))}
      </div>
    ))}
  </div>
);

const ListShape = ({ rows }) =>
  range(rows).map((row) => (
    <div className="placeholder-card placeholder-item" key={row}>
      <span className="placeholder-icon" />
      <div className="placeholder-lines">
        <Bar size="medium" />
        <Bar size="short" />
      </div>
    </div>
  ));

const CardsShape = ({ rows }) => (
  <div className="placeholder-grid">
    <ListShape rows={rows} />
  </div>
);

const DetailsShape = ({ rows }) => (
  <div className="placeholder-card">
    <Bar size="title" />
    <div className="placeholder-pairs">
      {range(rows * 2).map((pair) => (
        <div className="placeholder-lines" key={pair}>
          <Bar size="short" />
          <Bar size="medium" />
        </div>
      ))}
    </div>
  </div>
);

const PageShape = ({ rows }) => (
  <React.Fragment>
    <div className="placeholder-header" />
    <DetailsShape rows={2} />
    <TableShape rows={rows} />
  </React.Fragment>
);

const SHAPES = { table: TableShape, list: ListShape, cards: CardsShape, details: DetailsShape, page: PageShape };

/**
 * Grey shape of the content that is on its way. Used through <Loader type="table" />.
 */
const Skeleton = ({ type = "table", rows = 4 }) => {
  const { t } = useTranslation();
  const Shape = SHAPES[type] || TableShape;

  return (
    <div className={`placeholder placeholder--${type}`} role="status" aria-label={t("CS_COMMON_LOADING", "Loading")}>
      <Shape rows={rows} />
    </div>
  );
};

Skeleton.propTypes = {
  type: PropTypes.oneOf(Object.keys(SHAPES)),
  rows: PropTypes.number,
};

export default Skeleton;

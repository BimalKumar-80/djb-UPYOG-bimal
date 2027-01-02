import { useLayoutEffect, useRef } from "react";

const textWidth = (element) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect().width;
};

/* Keeps the first line at the given share of the second line's width, in any language.
   Only the line that is too short grows, through --first-line-scale and --second-line-scale */
const useLineRatio = (ratio) => {
  const firstRef = useRef(null);
  const secondRef = useRef(null);

  useLayoutEffect(() => {
    const first = firstRef.current;
    const second = secondRef.current;

    const fit = () => {
      first.style.removeProperty("--first-line-scale");
      second.style.removeProperty("--second-line-scale");
      const secondWidth = textWidth(second);
      if (!secondWidth) return; // not shown on small screens
      const scale = (secondWidth * ratio) / textWidth(first);
      if (scale > 1) first.style.setProperty("--first-line-scale", scale.toFixed(3));
      else second.style.setProperty("--second-line-scale", (1 / scale).toFixed(3));
    };

    fit();

    /* Again when the language or the font changes, or the second line appears; in the next frame,
       because a size must not change while the browser reports sizes */
    let frame;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer.observe(first);
    observer.observe(second);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ratio]);

  return { firstRef, secondRef };
};

export default useLineRatio;

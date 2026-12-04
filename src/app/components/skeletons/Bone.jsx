import React from 'react';
import PropTypes from 'prop-types';

/** Single shimmer block. Width/height accept number (px) or CSS string. */
const Bone = ({ width, height, radius, circle, pill, className = '', style, ...rest }) => {
  const resolved = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
    ...style,
  };
  if (radius != null) {
    resolved.borderRadius = typeof radius === 'number' ? `${radius}px` : radius;
  }
  const shape = circle ? 'rq-skel-bone--circle' : pill ? 'rq-skel-bone--pill' : '';
  return (
    <span
      className={`rq-skel-bone ${shape} ${className}`.trim()}
      style={resolved}
      aria-hidden="true"
      {...rest}
    />
  );
};

Bone.propTypes = {
  width: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  height: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  radius: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  circle: PropTypes.bool,
  pill: PropTypes.bool,
  className: PropTypes.string,
  style: PropTypes.object,
};

export default Bone;

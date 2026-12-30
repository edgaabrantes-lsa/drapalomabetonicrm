import React from "react";
export function Image({ fittingType = "fill", className, style, ...props }) {
  return <img {...props} className={className} style={{ objectFit:fittingType==="fit"?"contain":"cover", ...style }} decoding="async" />;
}

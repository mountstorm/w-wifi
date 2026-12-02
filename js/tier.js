// Download Mbps -> one of nine halo colours: green / yellow / red, each light / medium / dark.
// Within a hue, "dark" is the more extreme end (best green, worst red).
const TIERS = [[300, 'g-dark'], [150, 'g-med'], [75, 'g-light'], [50, 'y-light'], [30, 'y-med'], [15, 'y-dark'], [8, 'r-light'], [3, 'r-med']];
export const tier = (down) => (TIERS.find(([min]) => down >= min) ?? [0, 'r-dark'])[1];

// Same palette as the --g-dark … --r-light variables in style.css (canvas can't read CSS classes).
export const COLORS = { 'g-dark': '#137a3a', 'g-med': '#2eb85c', 'g-light': '#8fe0a6', 'y-light': '#ffe27a', 'y-med': '#f2c200', 'y-dark': '#c99a00', 'r-light': '#ff9a92', 'r-med': '#e5483d', 'r-dark': '#b3261e' };

// Smooth red -> yellow -> green for the soft heat field (log scale: 3 Mbps = red, 300 Mbps = green).
export const heatHue = (down) => 125 * Math.min(1, Math.max(0, Math.log10(Math.max(down, 0.1) / 3) / 2));

// Download Mbps -> one of nine halo colours: green / yellow / red, each light / medium / dark.
// Within a hue, "dark" is the more extreme end (best green, worst red).
const TIERS = [[300, 'g-dark'], [150, 'g-med'], [75, 'g-light'], [50, 'y-light'], [30, 'y-med'], [15, 'y-dark'], [8, 'r-light'], [3, 'r-med']];
export const tier = (down) => (TIERS.find(([min]) => down >= min) ?? [0, 'r-dark'])[1];

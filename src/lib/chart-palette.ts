/**
 * Categorical series colors for every multi-series chart. `--series-N` is
 * defined per color schema in globals.css as a re-ordering of that schema's
 * chart tokens, chosen so adjacent series stay distinguishable (series 1 is
 * always the schema accent, --chart-1).
 */
export const CHART_SERIES_COLORS = Array.from({ length: 9 }, (_, i) => `var(--series-${i + 1})`);

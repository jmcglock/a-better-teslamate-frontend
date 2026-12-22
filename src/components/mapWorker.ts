import { setWorkerUrl } from "maplibre-gl";

// MapLibre 6 cannot find its worker next to a bundled chunk, and without it GeoJSON layers never draw.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

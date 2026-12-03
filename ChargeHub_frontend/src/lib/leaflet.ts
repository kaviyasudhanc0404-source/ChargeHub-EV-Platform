import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./leaflet.css";
import type { LatLng } from "@/services/api";

export const INDIA_BOUNDS = L.latLngBounds([6.5, 68.1], [35.7, 97.5]);

const TOUCH_HINT_MS = 1500;

// Touch screens: one finger scrolls the page and two fingers move/zoom the map (Leaflet's pinch also pans), so a map
// inside a page never traps the scroll. Leaflet's double-tap zoom stays on. A one-finger drag on the map briefly
// shows how to use it instead.
const cooperativeTouch = (map: L.Map) => {
  const container = map.getContainer();
  const hint = L.DomUtil.create("div", "map-touch-hint", container);
  hint.textContent = "Use two fingers to move the map\nDouble-tap to zoom in";
  let timer: number | undefined;
  // Non-passive, so a two-finger move can stop the browser from scrolling the page and reach the map's pinch handler
  container.addEventListener("touchmove", (e) => {
    const twoFingers = e.touches.length > 1;
    if (twoFingers && e.cancelable) e.preventDefault();
    hint.classList.toggle("visible", !twoFingers);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => hint.classList.remove("visible"), TOUCH_HINT_MS);
  }, { passive: false });
};

// Standard OpenStreetMap street map
export const createMap = (container: HTMLElement, options: L.MapOptions = {}) => {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const map = L.map(container, { scrollWheelZoom: true, dragging: !touch, ...options });
  if (touch) cooperativeTouch(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);
  if (!options.center) map.fitBounds(INDIA_BOUNDS);
  setTimeout(() => map.invalidateSize(), 150);
  return map;
};

// Draggable pin drawn with CSS (avoids Leaflet's default marker images, which bundlers break)
export const pinIcon = (variant: "user" | "station") =>
  L.divIcon({ className: "", html: `<div class="map-pin map-pin--${variant}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11] });

export const toLatLng = (point: L.LatLng): LatLng => ({ lat: point.lat, lng: point.lng });

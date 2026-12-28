// Conica conforme di Lambert, quella degli atlanti d'Europa. Unità: chilometri.
export type Punto = [number, number];

const R = 6371;
const rad = (g: number) => (g * Math.PI) / 180;
const t = (lat: number) => Math.tan(Math.PI / 4 + rad(lat) / 2);
const [LAT1, LAT2, LAT0, LON0] = [40, 58, 49, 10];
const n = Math.log(Math.cos(rad(LAT1)) / Math.cos(rad(LAT2))) / Math.log(t(LAT2) / t(LAT1));
const F = (Math.cos(rad(LAT1)) * t(LAT1) ** n) / n;
const raggio = (lat: number) => (R * F) / t(lat) ** n;
const RAGGIO0 = raggio(LAT0);

export function proietta([lon, lat]: Punto): Punto {
  const a = n * rad(lon - LON0);
  const r = raggio(lat);
  return [r * Math.sin(a), r * Math.cos(a) - RAGGIO0];
}

export function inverso([x, y]: Punto): Punto {
  const yy = RAGGIO0 + y;
  const r = Math.hypot(x, yy);
  const lon = LON0 + (Math.atan2(x, yy) / n) * (180 / Math.PI);
  const lat = (2 * Math.atan(((R * F) / r) ** (1 / n)) - Math.PI / 2) * (180 / Math.PI);
  return [lon, lat];
}

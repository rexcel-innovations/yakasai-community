/** The middle of Yakasai, from OpenStreetMap. Only used to aim the map. */
export const YAKASAI: [number, number] = [11.9947, 8.5262];
export const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export type Point = [lat: number, lng: number];
export type Area = { name: string; kind: "BOUNDARY" | "WARD" | "SUB_AREA"; points: Point[] };
export type Place = { name: string; group: string; href: string; at: Point };
export const COLOURS = { main: "#007345", dark: "#002f1b", warm: "#a16207" };

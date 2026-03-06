/**
 * Расстановка объектов в комнате (viewBox 0 0 360 200).
 * character — позиции персонажа по времени суток [ночь, утро, день, вечер], каждое { x, y, scale }.
 */
export default {
  bed:       { x: -12, y: 116, width: 99,  height: 90 },
  panel:     { x: 96,  y: 62,  width: 82,  height: 99 },
  gasmask:   { x: 68,  y: 99,  width: 34,  height: 34 },
  table:     { x: 116, y: 146, width: 122, height: 41 },
  flashlight:{ x: 157, y: 150, width: 28,  height: 12 },
  toolkit:   { x: 270, y: 64,  width: 35,  height: 19 },
  mousetrap: { x: 164, y: 178, width: 25,  height: 16 },
  cabinet:   { x: 255, y: 72,  width: 101, height: 119 },
  firstaid:  { x: 325, y: 63,  width: 16,  height: 20 },
  character: [
    { x: 26,  y: 158, scale: 0.85 },
    { x: 80,  y: 179, scale: 1.8 },
    { x: 240, y: 192, scale: 1.8 },
    { x: 117, y: 187, scale: 1.8 },
  ],
  can: [
    { x: 275, y: 90,  width: 12, height: 14 },
    { x: 290, y: 90,  width: 12, height: 14 },
    { x: 305, y: 90,  width: 12, height: 14 },
    { x: 320, y: 90,  width: 12, height: 14 },
  ],
  bottle: [
    { x: 275, y: 112, width: 6, height: 17 },
    { x: 290, y: 112, width: 6, height: 17 },
    { x: 305, y: 112, width: 6, height: 17 },
    { x: 320, y: 112, width: 6, height: 17 },
  ],
}

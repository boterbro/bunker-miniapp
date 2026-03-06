/**
 * Расстановка объектов в комнате (viewBox 0 0 360 200).
 * Можно править вручную или экспортировать из редактора: Настройки → Редактор комнаты.
 * can и bottle — массивы из 4 позиций (макс. 4 банки супа и 4 бутылки воды в комнате).
 */
export default {
  bed:       { x: 6,   y: 50,  width: 165, height: 150 },
  panel:     { x: 118, y: 48,  width: 48,   height: 58 },
  gasmask:   { x: 88,  y: 154, width: 24,   height: 24 },
  table:     { x: 128, y: 152, width: 72,   height: 24 },
  flashlight:{ x: 142, y: 156, width: 28,   height: 12 },
  toolkit:   { x: 188, y: 158, width: 22,   height: 12 },
  mousetrap: { x: 218, y: 172, width: 16,   height: 10 },
  cabinet:   { x: 228, y: 44,  width: 92,   height: 108 },
  firstaid:  { x: 298, y: 72,  width: 16,   height: 20 },
  can: [
    { x: 236, y: 50,  width: 10, height: 12 },
    { x: 248, y: 50,  width: 10, height: 12 },
    { x: 260, y: 50,  width: 10, height: 12 },
    { x: 236, y: 66,  width: 10, height: 12 },
  ],
  bottle: [
    { x: 236, y: 76,  width: 6, height: 16 },
    { x: 246, y: 76,  width: 6, height: 16 },
    { x: 256, y: 76,  width: 6, height: 16 },
    { x: 266, y: 76,  width: 6, height: 16 },
  ],
}

Текстуры комнаты бункера (пиксель-арт) для мини-приложения.

Куда класть:
  frontend/public/room/

Имена файлов — СТРОГО в нижнем регистре, расширение .png:
  bed.png         — кровать (днём, 6:00–21:00)
  bed_sleeping.png — кровать «кто-то спит» (21:00–6:00)
  panel.png       — щиток (электрощит)
  gasmask.png     — противогаз
  table.png       — стол
  flashlight.png  — фонарик
  toolkit.png     — ремкомплект
  mousetrap.png   — мышеловка
  cabinet.png     — стеллаж целиком
  firstaid.png    — аптечка
  can.png         — одна банка (для супа)
  bottle.png      — одна бутылка (для воды)
  background_standart.png — фон комнаты по умолчанию (стены + пол)
  character_standart.png  — спрайт персонажа по умолчанию

Размеры в координатах сцены (viewBox 360×200) — SVG масштабирует под эти размеры:
  bed.png         42×38
  panel.png       48×58
  gasmask.png     ~24×24
  table.png       72×24
  flashlight.png  28×12
  toolkit.png     22×12
  mousetrap.png   16×10
  cabinet.png     92×108
  firstaid.png    16×20
  can.png         ~10×12
  bottle.png      ~6×16

Рекомендуется рисовать в 2–3× размере для чёткого пиксель-арта.

Если файла нет — объект рисуется SVG-fallback. В миниаппе (в т.ч. Telegram)
картинки подгружаются по путям /room/имя.png с того же домена, где открыт мини-апп.

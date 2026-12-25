alter table public.courses
  drop constraint courses_cover_preset_check,
  add constraint courses_cover_preset_check check (cover_preset in (
    'palm', 'falls', 'beacon', 'sailboat', 'arch', 'seaplane', 'surfboard', 'pier',
    'camp', 'cabin', 'summit', 'backpack', 'cable-car', 'bridge', 'compass', 'aurora',
    'saturn', 'earth', 'mars', 'rocket', 'satellite', 'comet', 'rover', 'galaxy'
  ));

-- A member picks one of eight ocean portraits. No value means no choice yet.

alter table public.members
  add column avatar text
  constraint members_avatar_check check (avatar in ('octopus', 'turtle', 'seal', 'puffer', 'shark', 'jelly', 'penguin', 'otter'));

grant update (avatar) on table public.members to authenticated;

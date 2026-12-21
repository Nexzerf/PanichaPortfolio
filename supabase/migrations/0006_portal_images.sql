-- Images shown on the home page's Software / Creative portals, chosen in /admin → Settings.
-- Empty means the portal shows text only.
alter table portfolio.site_settings
  add column if not exists portal_software_1 text,
  add column if not exists portal_software_2 text,
  add column if not exists portal_software_3 text,
  add column if not exists portal_creative_1 text,
  add column if not exists portal_creative_2 text,
  add column if not exists portal_creative_3 text;

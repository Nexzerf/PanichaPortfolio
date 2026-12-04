-- Rename the site from "Panicha Portfolio" to "Panicha Space".
-- Only touches the name if it was never customised, so a name set in /admin is kept.
alter table portfolio.site_settings alter column site_name set default 'Panicha Space';

update portfolio.site_settings
set site_name = 'Panicha Space'
where id = 1 and site_name = 'Panicha Portfolio';

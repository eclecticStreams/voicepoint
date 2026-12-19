-- VoicePoint Media | Migration 0005 | Default menus (editable later in the Owner Console)
insert into navigation_items (menu_id, label, category_id, sort_order)
select m.id, c.name, c.id, c.sort_order
from navigation_menus m, categories c
where m.key = 'main' and c.slug in ('nigeria','international','politics','business-economy','sports','opinion');

insert into navigation_items (menu_id, label, page_id, sort_order)
select m.id, p.title, p.id, row_number() over (order by p.title)
from navigation_menus m, pages p
where m.key = 'footer' and p.slug in ('about','editorial-policy','corrections-policy','privacy-policy','terms','cookie-policy');

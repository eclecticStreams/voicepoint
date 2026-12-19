-- VoicePoint Media | Migration 0002 | Seed permissions, roles, article types, defaults

insert into permissions (key, group_name, description) values
 ('dashboard.view','Dashboard','View dashboard'),
 ('analytics.view','Dashboard','View analytics'),
 ('activity.view','Dashboard','View activity logs'),
 ('articles.view','Articles','View articles'),
 ('articles.create','Articles','Create articles'),
 ('articles.edit_own','Articles','Edit own articles'),
 ('articles.edit_all','Articles','Edit all articles'),
 ('articles.delete_own_drafts','Articles','Delete own drafts'),
 ('articles.delete','Articles','Delete articles'),
 ('articles.submit','Articles','Submit articles'),
 ('articles.review','Articles','Review submissions'),
 ('articles.approve','Articles','Approve articles'),
 ('articles.publish','Articles','Publish articles'),
 ('articles.schedule','Articles','Schedule articles'),
 ('articles.archive','Articles','Archive articles'),
 ('articles.withdraw','Articles','Withdraw articles'),
 ('articles.corrections','Articles','Manage corrections'),
 ('media.view','Media','View media'),
 ('media.upload','Media','Upload media'),
 ('media.edit','Media','Edit media'),
 ('media.delete','Media','Delete media'),
 ('media.credits','Media','Manage media credits'),
 ('categories.view','Categories','View categories'),
 ('categories.create','Categories','Create categories'),
 ('categories.edit','Categories','Edit categories'),
 ('categories.archive','Categories','Archive categories'),
 ('categories.delete','Categories','Delete categories'),
 ('tags.manage','Categories','Manage tags'),
 ('article_types.manage','Categories','Manage article types'),
 ('homepage.view','Homepage','View homepage manager'),
 ('homepage.lead','Homepage','Manage lead story'),
 ('homepage.top','Homepage','Manage top stories'),
 ('homepage.sections','Homepage','Manage homepage sections'),
 ('homepage.publish','Homepage','Publish homepage changes'),
 ('users.view','Users','View users'),
 ('users.invite','Users','Invite users'),
 ('users.edit','Users','Edit users'),
 ('users.assign_roles','Users','Assign roles'),
 ('users.suspend','Users','Suspend users'),
 ('users.restore','Users','Restore users'),
 ('settings.view','Settings','View settings'),
 ('settings.edit_general','Settings','Edit general settings'),
 ('settings.edit_brand','Settings','Edit brand identity'),
 ('settings.edit_navigation','Settings','Edit navigation'),
 ('settings.edit_homepage','Settings','Edit homepage settings'),
 ('settings.edit_seo','Settings','Edit SEO settings'),
 ('settings.edit_social','Settings','Edit social links'),
 ('settings.edit_legal','Settings','Edit legal pages'),
 ('settings.integrations','Settings','Manage integrations'),
 ('tips.view','News tips','View tips'),
 ('tips.assign','News tips','Assign tips'),
 ('tips.status','News tips','Update tip status'),
 ('tips.notes','News tips','Add internal notes'),
 ('tips.archive','News tips','Archive tips'),
 ('roles.manage','Advanced','Manage roles'),
 ('permissions.manage','Advanced','Manage permissions'),
 ('system.manage','Advanced','Manage system configuration'),
 ('audit.view','Advanced','View audit logs'),
 ('backups.manage','Advanced','Manage backups'),
 ('security.manage','Advanced','Manage security settings');

insert into roles (name, description, is_system, is_protected) values
 ('Owner','Full control of the publication',true,true),
 ('Administrator','Manages site, users and content',true,false),
 ('Managing Editor','Oversees all editorial output',true,false),
 ('Editor','Reviews, approves and publishes articles',true,false),
 ('Reporter','Writes and submits articles',true,false),
 ('Contributor','Submits drafts for review',true,false);

-- Owner: everything
insert into role_permissions select r.id, p.key from roles r, permissions p where r.name = 'Owner';
-- Administrator: everything except security/backups/system
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Administrator' and p.key not in ('system.manage','backups.manage','security.manage');
-- Managing Editor
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Managing Editor' and (p.group_name in ('Articles','Media','Homepage','News tips')
   or p.key in ('dashboard.view','analytics.view','categories.view','categories.edit','tags.manage','article_types.manage','users.view'));
-- Editor
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Editor' and p.key in ('dashboard.view','articles.view','articles.create','articles.edit_own','articles.edit_all',
   'articles.review','articles.approve','articles.publish','articles.schedule','articles.corrections','media.view','media.upload','media.edit','categories.view','tags.manage','tips.view');
-- Reporter
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Reporter' and p.key in ('dashboard.view','articles.view','articles.create','articles.edit_own','articles.delete_own_drafts','articles.submit','media.view','media.upload','categories.view');
-- Contributor
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Contributor' and p.key in ('dashboard.view','articles.create','articles.edit_own','articles.submit','media.view','categories.view');

insert into article_types (name, slug) values
 ('News Report','news-report'),('Feature','feature'),('Interview','interview'),
 ('Investigative Report','investigative-report'),('Explainer','explainer'),('Opinion','opinion'),
 ('Editorial','editorial'),('Analysis','analysis'),('Live Update','live-update');

insert into categories (name, slug, sort_order) values
 ('Nigeria','nigeria',1),('International','international',2),('Politics','politics',3),
 ('Business and Economy','business-economy',4),('Community','community',5),('Education','education',6),
 ('Entertainment','entertainment',7),('Sports','sports',8),('Technology','technology',9),
 ('Health','health',10),('Opinion','opinion',11);

insert into site_settings (key, value) values
 ('general.site_name','"VoicePoint Media"'),
 ('general.timezone','"Africa/Lagos"'),
 ('general.country','"Nigeria"'),
 ('general.language','"en"'),
 ('brand.primary_color','"#1F3A5F"'),
 ('brand.heading_font','"Source Serif 4"'),
 ('brand.body_font','"Inter"');
-- Create the first Owner with supabase/bootstrap_owner.sql (it also creates the required profile row).

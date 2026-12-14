-- Facultatif : chapitres de départ (à lancer après schema.sql). Les leçons et séries s'ajoutent ensuite depuis la page « Gestion ».
insert into public.chapters (subject, title, position) values
  ('histoire', 'Le monde après la Seconde Guerre mondiale', 1),
  ('histoire', 'La Tunisie de l''indépendance à nos jours', 2),
  ('geographie', 'La mondialisation et ses acteurs', 3),
  ('geographie', 'L''économie tunisienne', 4),
  ('methodologie', 'Rédiger l''essai', 5);

-- Premier administrateur : inscrivez-vous sur le site, puis remplacez l'e-mail et lancez :
-- update public.profiles set role = 'admin', status = 'active' where email = 'VOTRE_EMAIL';

-- Aligne le rôle de la base sur POSTGRES_PASSWORD (voir docs/securite.md, « Changer les secrets »).
ALTER USER CURRENT_USER PASSWORD :'p';

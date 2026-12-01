GRANT INSERT, UPDATE, DELETE ON transactions, categories TO meu_bolso_app;

CREATE FUNCTION default_categories(target_user uuid) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO categories (user_id, name, type, color)
  SELECT target_user, d.name, d.type, d.color
  FROM (VALUES
    ('Salário', 'income', '#059669'),
    ('Outras receitas', 'income', '#0d9488'),
    ('Alimentação', 'expense', '#f97316'),
    ('Transporte', 'expense', '#3b82f6'),
    ('Moradia', 'expense', '#8b5cf6'),
    ('Lazer', 'expense', '#ec4899'),
    ('Saúde', 'expense', '#ef4444'),
    ('Educação', 'expense', '#eab308'),
    ('Outras despesas', 'expense', '#64748b')
  ) AS d (name, type, color)
  WHERE NOT EXISTS (
    SELECT 1 FROM categories c
    WHERE c.user_id = target_user AND c.type = d.type AND lower(c.name) = lower(d.name)
  )
$$;

CREATE FUNCTION app_users_default_categories() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM default_categories(NEW.id);
  RETURN NULL;
END
$$;

CREATE TRIGGER app_users_default_categories
AFTER INSERT ON app_users
FOR EACH ROW EXECUTE FUNCTION app_users_default_categories();

SELECT default_categories(id) FROM app_users;

REVOKE ALL ON FUNCTION default_categories(uuid), app_users_default_categories() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION default_categories(uuid), app_users_default_categories() TO meu_bolso_app;

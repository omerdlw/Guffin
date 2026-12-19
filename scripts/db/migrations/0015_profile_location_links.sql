-- A place and up to five links on a profile. Both are plain columns of the
-- public row, so whoever can see the profile can see them, and like the rest of
-- the row they change only through public.update_account.
ALTER TABLE public.accounts
  ADD COLUMN location text,
  ADD COLUMN links text[] NOT NULL DEFAULT '{}'::text[],
  ADD CONSTRAINT accounts_location_length CHECK (
    location IS NULL OR char_length(btrim(location)) BETWEEN 1 AND 60
  ),
  ADD CONSTRAINT accounts_links_check CHECK (
    cardinality(links) <= 5
    AND array_position(links, NULL) IS NULL
    AND (
      cardinality(links) = 0
      OR array_to_string(links, ' ') ~ '^https?://[^[:space:]]{1,200}( https?://[^[:space:]]{1,200})*$'
    )
  );
--> statement-breakpoint
DROP FUNCTION public.update_account(text, text, text, boolean, text, text);
--> statement-breakpoint
CREATE FUNCTION public.update_account(
  p_avatar_url text DEFAULT '__UNCHANGED__'::text,
  p_bio text DEFAULT '__UNCHANGED__'::text,
  p_display_name text DEFAULT '__UNCHANGED__'::text,
  p_is_private boolean DEFAULT NULL::boolean,
  p_username text DEFAULT '__UNCHANGED__'::text,
  p_background_url text DEFAULT '__UNCHANGED__'::text,
  p_location text DEFAULT '__UNCHANGED__'::text,
  p_links text[] DEFAULT NULL::text[]
) RETURNS SETOF public.accounts
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := private.viewer_id();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  return query
  update public.accounts a
  set
    avatar_url     = case when p_avatar_url = '__UNCHANGED__' then a.avatar_url else nullif(btrim(p_avatar_url), '') end,
    background_url = case when p_background_url = '__UNCHANGED__' then a.background_url else nullif(btrim(p_background_url), '') end,
    bio            = case when p_bio = '__UNCHANGED__' then a.bio else nullif(btrim(p_bio), '') end,
    display_name   = case when p_display_name = '__UNCHANGED__' then a.display_name else coalesce(nullif(btrim(p_display_name), ''), a.display_name) end,
    username       = case when p_username = '__UNCHANGED__' then a.username else coalesce(nullif(lower(btrim(p_username)), ''), a.username) end,
    is_private     = coalesce(p_is_private, a.is_private),
    location       = case when p_location = '__UNCHANGED__' then a.location else nullif(btrim(p_location), '') end,
    links          = coalesce(p_links, a.links)
  where a.id = v_user_id
  returning a.*;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.update_account(text, text, text, boolean, text, text, text, text[]) FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.update_account(text, text, text, boolean, text, text, text, text[]) TO authenticated;

-- Replies under film reviews, and @mentions. A reply notifies the review's
-- author; naming @someone in a review, a list comment or a reply notifies them
-- once, and only when they can read what was written. Blocks and mutes stop
-- both, as they stop every other notification.
CREATE TABLE public.review_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT review_replies_content_check CHECK (char_length(btrim(content)) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE INDEX review_replies_review_idx ON public.review_replies (review_id, created_at, id);
--> statement-breakpoint
CREATE INDEX review_replies_account_idx ON public.review_replies (account_id);
--> statement-breakpoint
ALTER TABLE public.review_replies ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT ON TABLE public.review_replies TO anon, authenticated;
--> statement-breakpoint
GRANT INSERT (review_id, account_id, content), DELETE ON TABLE public.review_replies TO authenticated;
--> statement-breakpoint
CREATE POLICY review_replies_select ON public.review_replies FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.reviews r WHERE r.id = review_replies.review_id));
--> statement-breakpoint
CREATE POLICY review_replies_unblocked ON public.review_replies AS RESTRICTIVE FOR SELECT
  USING (NOT private.blocked_with(account_id));
--> statement-breakpoint
CREATE POLICY review_replies_insert ON public.review_replies FOR INSERT TO authenticated
  WITH CHECK (
    account_id = (SELECT private.viewer_id())
    AND EXISTS (
      SELECT 1 FROM public.reviews r
      WHERE r.id = review_replies.review_id AND r.tmdb_id IS NOT NULL
    )
  );
--> statement-breakpoint
-- A reply can be taken down by whoever wrote it or by the review's author.
CREATE POLICY review_replies_delete ON public.review_replies FOR DELETE TO authenticated
  USING (
    account_id = (SELECT private.viewer_id())
    OR EXISTS (
      SELECT 1 FROM public.reviews r
      WHERE r.id = review_replies.review_id AND r.account_id = (SELECT private.viewer_id())
    )
  );
--> statement-breakpoint
-- Whether one account can read another's reviews: the same test row level
-- security applies, asked for someone other than the viewer.
CREATE FUNCTION private.sees(p_viewer_id uuid, p_owner_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT p_viewer_id = p_owner_id OR EXISTS (
    SELECT 1
    FROM public.accounts a
    WHERE a.id = p_owner_id
      AND a.is_active
      AND NOT EXISTS (
        SELECT 1 FROM public.account_blocks b
        WHERE (b.blocker_id = p_viewer_id AND b.blocked_id = p_owner_id)
           OR (b.blocker_id = p_owner_id AND b.blocked_id = p_viewer_id)
      )
      AND (
        NOT a.is_private
        OR EXISTS (
          SELECT 1 FROM public.account_follows f
          WHERE f.follower_id = p_viewer_id AND f.following_id = a.id AND f.status = 'accepted'
        )
      )
  );
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.sees(uuid, uuid) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- The active accounts named with @ in a piece of text, at most ten.
CREATE FUNCTION private.mentioned(p_content text) RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT a.id
  FROM (
    SELECT DISTINCT lower(m[1]) AS username
    FROM regexp_matches(
      coalesce(p_content, ''),
      '(?:^|[^a-z0-9_@-])@([a-z0-9][a-z0-9_-]{1,28}[a-z0-9])(?![a-z0-9_-])',
      'gi'
    ) AS m
    LIMIT 10
  ) n
  JOIN public.accounts a ON a.username = n.username AND a.is_active;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.mentioned(text) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
-- Notifies everyone newly named in a review, list comment or reply. Names
-- already in the earlier text were notified then, and p_skip_id hears about
-- it some other way: the list owner gets a comment notification, the review
-- author a reply notification.
CREATE FUNCTION private.notify_mentions(p_actor_id uuid, p_review_id uuid, p_source text, p_content text, p_previous text, p_skip_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_review public.reviews%rowtype;
  v_list public.lists%rowtype;
  v_author text;
  v_owner text;
  v_href text;
  v_title text;
  v_target uuid;
begin
  select * into v_review from public.reviews where id = p_review_id;
  if not found then
    return;
  end if;

  select coalesce(a.username, a.id::text) into v_author from public.accounts a where a.id = v_review.account_id;
  if v_review.tmdb_id is not null then
    v_title := v_review.title;
    v_href := '/movie/' || v_review.tmdb_id || '?review=' || v_author;
  else
    select * into v_list from public.lists where id = v_review.list_id;
    select coalesce(a.username, a.id::text) into v_owner from public.accounts a where a.id = v_list.account_id;
    v_title := v_list.title;
    v_href := '/account/' || v_owner || '/lists/' || v_list.slug;
  end if;

  for v_target in
    select t from private.mentioned(p_content) t
    except
    select t from private.mentioned(p_previous) t
  loop
    continue when v_target = p_skip_id;
    continue when not private.sees(v_target, v_review.account_id);
    continue when v_review.list_id is not null and not (
      private.sees(v_target, v_list.account_id)
      and (not v_list.is_private or v_target = v_list.account_id)
    );

    perform private.notify(v_target, p_actor_id, 'MENTION',
      jsonb_build_object(
        'message', 'Mentioned you',
        'subjectTitle', v_title,
        'subjectHref', v_href,
        'reviewId', v_review.id
      ),
      'mention:' || p_source || ':' || v_target, v_review.list_id, v_review.id);
  end loop;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.notify_mentions(uuid, uuid, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE FUNCTION private.reviews_mentions() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform private.notify_mentions(
    NEW.account_id, NEW.id, 'review:' || NEW.id, NEW.content,
    case when TG_OP = 'UPDATE' then OLD.content end,
    (select l.account_id from public.lists l where l.id = NEW.list_id)
  );
  return null;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.reviews_mentions() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER trg_reviews_mentions AFTER INSERT OR UPDATE OF content ON public.reviews FOR EACH ROW EXECUTE FUNCTION private.reviews_mentions();
--> statement-breakpoint
CREATE FUNCTION private.review_replies_after_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_review public.reviews%rowtype;
  v_author text;
  v_target uuid;
begin
  if TG_OP = 'DELETE' then
    select account_id into v_target from public.reviews where id = OLD.review_id;
    if found then
      perform private.unnotify(v_target, 'review-reply:' || OLD.id);
    end if;
    for v_target in select t from private.mentioned(OLD.content) t loop
      perform private.unnotify(v_target, 'mention:reply:' || OLD.id || ':' || v_target);
    end loop;
    return null;
  end if;

  select * into v_review from public.reviews where id = NEW.review_id;
  select coalesce(a.username, a.id::text) into v_author from public.accounts a where a.id = v_review.account_id;

  perform private.notify(v_review.account_id, NEW.account_id, 'REVIEW_REPLY',
    jsonb_build_object(
      'message', 'Replied to your review',
      'subjectTitle', v_review.title,
      'subjectHref', '/movie/' || v_review.tmdb_id || '?review=' || v_author,
      'reviewId', v_review.id
    ),
    'review-reply:' || NEW.id, null, v_review.id);

  perform private.notify_mentions(
    NEW.account_id, NEW.review_id, 'reply:' || NEW.id, NEW.content, null, v_review.account_id
  );
  return null;
end;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.review_replies_after_change() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER trg_review_replies_after_change AFTER INSERT OR DELETE ON public.review_replies FOR EACH ROW EXECUTE FUNCTION private.review_replies_after_change();

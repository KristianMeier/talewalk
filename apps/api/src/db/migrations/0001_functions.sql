-- Hand-written (drizzle-kit does not manage functions). Each is one statement for the caller, so
-- it is atomic with the neon-http driver, which has no interactive transactions.

-- Counts a hit and says whether it is within the limit.
CREATE OR REPLACE FUNCTION "hit_rate_limit"(p_key text, p_seconds integer, p_max integer)
RETURNS boolean LANGUAGE sql VOLATILE AS $$
  INSERT INTO "rate_limits" ("key", "window_start", "count") VALUES (p_key, now(), 1)
  ON CONFLICT ("key") DO UPDATE SET
    "count" = CASE WHEN "rate_limits"."window_start" < now() - make_interval(secs => p_seconds)
      THEN 1 ELSE "rate_limits"."count" + 1 END,
    "window_start" = CASE WHEN "rate_limits"."window_start" < now() - make_interval(secs => p_seconds)
      THEN now() ELSE "rate_limits"."window_start" END
  RETURNING "count" <= p_max;
$$;
--> statement-breakpoint
-- Reserves one AI request BEFORE the paid call: per user and kind, and for guests also per IP and
-- for all guests together, in a rolling 24 hours. NULL = a limit is reached.
CREATE OR REPLACE FUNCTION "reserve_ai_request"(
  p_user_id text, p_kind text, p_model text, p_limit integer,
  p_is_guest boolean, p_ip_key text, p_ip_limit integer, p_guest_limit integer
) RETURNS uuid LANGUAGE plpgsql VOLATILE AS $$
DECLARE new_id uuid;
BEGIN
  IF p_is_guest THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('ai_requests:guests', 0));
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('ai_requests:' || p_user_id, 0));
  INSERT INTO "ai_requests" ("user_id", "kind", "model", "status", "is_guest", "ip_key")
  SELECT p_user_id, p_kind, p_model, 'pending', p_is_guest, CASE WHEN p_is_guest THEN p_ip_key END
  WHERE (SELECT count(*) FROM "ai_requests" WHERE "user_id" = p_user_id AND "kind" = p_kind
      AND "created_at" > now() - interval '24 hours') < p_limit
    AND (NOT p_is_guest OR (
      (SELECT count(*) FROM "ai_requests" WHERE "is_guest" AND "ip_key" = p_ip_key
        AND "created_at" > now() - interval '24 hours') < p_ip_limit
      AND (SELECT count(*) FROM "ai_requests" WHERE "is_guest"
        AND "created_at" > now() - interval '24 hours') < p_guest_limit))
  RETURNING "id" INTO new_id;
  RETURN new_id;
END;
$$;
--> statement-breakpoint
-- Moves a guest's whole journey to a signed-in account. 'conflict' = both have data and the user
-- must choose; nothing is merged and nothing has changed.
CREATE OR REPLACE FUNCTION "move_guest"(p_guest text, p_user text, p_keep text)
RETURNS text LANGUAGE plpgsql VOLATILE AS $$
DECLARE has_data boolean;
BEGIN
  PERFORM 1 FROM "users" WHERE "id" IN (p_guest, p_user) ORDER BY "id" FOR UPDATE;
  IF p_guest = p_user
    OR NOT EXISTS (SELECT 1 FROM "users" WHERE "id" = p_guest AND "is_guest")
    OR NOT EXISTS (SELECT 1 FROM "users" WHERE "id" = p_user AND NOT "is_guest") THEN
    RETURN 'invalid';
  END IF;
  has_data := EXISTS (SELECT 1 FROM "habits" WHERE "user_id" = p_user)
    OR EXISTS (SELECT 1 FROM "profiles" WHERE "user_id" = p_user);
  IF has_data AND p_keep IS NULL
    AND (EXISTS (SELECT 1 FROM "habits" WHERE "user_id" = p_guest)
      OR EXISTS (SELECT 1 FROM "profiles" WHERE "user_id" = p_guest)) THEN
    RETURN 'conflict';
  END IF;
  IF has_data AND p_keep = 'guest' THEN
    DELETE FROM "chapters" WHERE "user_id" = p_user;
    DELETE FROM "checkins" WHERE "user_id" = p_user;
    DELETE FROM "habits" WHERE "user_id" = p_user;
    DELETE FROM "day_plans" WHERE "user_id" = p_user;
    DELETE FROM "seasons" WHERE "user_id" = p_user;
    DELETE FROM "game_state" WHERE "user_id" = p_user;
    DELETE FROM "badges" WHERE "user_id" = p_user;
    DELETE FROM "profiles" WHERE "user_id" = p_user;
  END IF;
  IF NOT has_data OR p_keep = 'guest' THEN
    UPDATE "profiles" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "habits" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "checkins" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "day_plans" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "seasons" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "game_state" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "badges" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "chapters" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "chapter_reports" SET "user_id" = p_user WHERE "user_id" = p_guest;
    UPDATE "ai_requests" SET "user_id" = p_user WHERE "user_id" = p_guest;
  END IF;
  DELETE FROM "users" WHERE "id" = p_guest;
  RETURN 'moved';
END;
$$;

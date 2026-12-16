-- Extra activities were removed again (docs/decisions/extras.md): move_guest as in 0001, then the table goes.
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
--> statement-breakpoint
DROP TABLE "extras" CASCADE;

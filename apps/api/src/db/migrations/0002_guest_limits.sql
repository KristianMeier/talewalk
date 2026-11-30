ALTER TABLE "ai_requests" DROP COLUMN "ip_key";--> statement-breakpoint
-- Guest limits are counted in rate_limits (HMAC keys, no user data): deleting a guest must not reset them.
CREATE OR REPLACE FUNCTION "reserve_ai_request"(
  p_user_id text, p_kind text, p_model text, p_limit integer,
  p_is_guest boolean, p_ip_key text, p_ip_limit integer, p_guest_limit integer
) RETURNS uuid LANGUAGE plpgsql VOLATILE AS $$
DECLARE new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('ai_requests:' || p_user_id, 0));
  IF (SELECT count(*) FROM "ai_requests" WHERE "user_id" = p_user_id AND "kind" = p_kind
      AND "created_at" > now() - interval '24 hours') >= p_limit THEN
    RETURN NULL;
  END IF;
  IF p_is_guest THEN
    IF NOT hit_rate_limit('ai-ip:' || p_ip_key, 86400, p_ip_limit) THEN RETURN NULL; END IF;
    IF NOT hit_rate_limit('ai-guests', 86400, p_guest_limit) THEN RETURN NULL; END IF;
  END IF;
  INSERT INTO "ai_requests" ("user_id", "kind", "model", "status", "is_guest")
  VALUES (p_user_id, p_kind, p_model, 'pending', p_is_guest) RETURNING "id" INTO new_id;
  RETURN new_id;
END;
$$;

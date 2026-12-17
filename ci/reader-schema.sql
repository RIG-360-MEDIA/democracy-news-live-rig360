-- PostgreSQL database dump
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;
-- Name: analytics; Type: SCHEMA; Schema: -; Owner: -
CREATE SCHEMA analytics;
-- Name: auth; Type: SCHEMA; Schema: -; Owner: -
CREATE SCHEMA auth;
-- Name: editorial; Type: SCHEMA; Schema: -; Owner: -
CREATE SCHEMA editorial;
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
CREATE SCHEMA IF NOT EXISTS public;
-- Name: rigwire; Type: SCHEMA; Schema: -; Owner: -
CREATE SCHEMA rigwire;
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: -
CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::UUID
$$;
-- Name: audit_decision(); Type: FUNCTION; Schema: editorial; Owner: -
CREATE FUNCTION editorial.audit_decision() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO editorial.audit(product, content_id, editor_id, action, before, after)
      VALUES (OLD.product, OLD.content_id, OLD.editor_id, 'delete', to_jsonb(OLD), NULL);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO editorial.audit(product, content_id, editor_id, action, before, after)
      VALUES (NEW.product, NEW.content_id, NEW.editor_id, 'update', to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSE
    INSERT INTO editorial.audit(product, content_id, editor_id, action, before, after)
      VALUES (NEW.product, NEW.content_id, NEW.editor_id, 'insert', NULL, to_jsonb(NEW));
    RETURN NEW;
  END IF;
END; $$;
-- Name: mirror_override_to_decisions(); Type: FUNCTION; Schema: rigwire; Owner: -
CREATE FUNCTION rigwire.mirror_override_to_decisions() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM editorial.decisions WHERE product='dnl' AND content_id = OLD.story_id::text;
    RETURN OLD;
  END IF;
  INSERT INTO editorial.decisions
    (product, content_id, action, pinned_rank, importance_delta, section_override, human_locked,
     edited_headline, edited_dek, edited_body, edited_tags, edited_image, editor_id, reason, created_at, updated_at)
  VALUES ('dnl', NEW.story_id::text, NEW.action, NEW.pinned_rank, NEW.importance_delta, NEW.section_override,
     NEW.human_locked, NEW.edited_headline, NEW.edited_dek, NEW.edited_body, NEW.edited_tags, NEW.edited_image,
     NEW.editor_id, NEW.reason, NEW.created_at, NEW.updated_at)
  ON CONFLICT (product, content_id) DO UPDATE SET
    action=EXCLUDED.action, pinned_rank=EXCLUDED.pinned_rank, importance_delta=EXCLUDED.importance_delta,
    section_override=EXCLUDED.section_override, human_locked=EXCLUDED.human_locked,
    edited_headline=EXCLUDED.edited_headline, edited_dek=EXCLUDED.edited_dek, edited_body=EXCLUDED.edited_body,
    edited_tags=EXCLUDED.edited_tags, edited_image=EXCLUDED.edited_image, editor_id=EXCLUDED.editor_id,
    reason=EXCLUDED.reason, updated_at=EXCLUDED.updated_at;
  RETURN NEW;
END; $$;
SET default_tablespace = '';
SET default_table_access_method = heap;
-- Name: merge_verdicts; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.merge_verdicts (
    story_a uuid NOT NULL,
    story_b uuid NOT NULL,
    cos numeric,
    llm_same integer,
    llm_conf numeric,
    reason text,
    created_at timestamp with time zone DEFAULT now()
);
-- Name: story_audio; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_audio (
    story_id uuid NOT NULL,
    title text,
    script text,
    lines jsonb,
    audio_url text,
    duration_s integer,
    voice text,
    fact_version text,
    status text DEFAULT 'script-ready'::text,
    updated_at timestamp with time zone DEFAULT now()
);
-- Name: story_cluster_members_v8; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_cluster_members_v8 (
    article_id uuid NOT NULL,
    story_id uuid NOT NULL,
    source_id uuid,
    is_representative boolean DEFAULT false NOT NULL,
    is_canonical boolean DEFAULT true NOT NULL,
    attach_score numeric,
    provisional boolean DEFAULT false NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    run_id bigint NOT NULL
);
-- Name: story_clusters_v8; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_clusters_v8 (
    story_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    redirected_to uuid,
    provisional boolean DEFAULT false NOT NULL,
    run_id bigint NOT NULL,
    algo_version text NOT NULL,
    first_seen_at timestamp with time zone NOT NULL,
    last_seen_at timestamp with time zone NOT NULL,
    as_of timestamp with time zone NOT NULL,
    article_count integer DEFAULT 0 NOT NULL,
    source_count integer DEFAULT 0 NOT NULL,
    independent_source_count integer,
    subject_country text,
    subject_region text,
    subject_locations jsonb,
    topic text,
    event_type text,
    primary_entities jsonb,
    languages jsonb,
    stance_distribution jsonb,
    sentiment jsonb,
    representative_quote jsonb,
    importance_score numeric,
    representative_article_id uuid,
    representative_title text,
    entity_core_cov numeric,
    is_template_family boolean,
    title_cohesion numeric,
    rescued_from_story_id uuid,
    suppression_reason text,
    suppressed_at timestamp with time zone,
    prev_representative_article_id_f1 uuid,
    prev_representative_title_f1 text,
    is_multi_event boolean
);
-- Name: story_dedup; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_dedup (
    story_id uuid NOT NULL,
    canonical_story_id uuid,
    method text,
    updated_at timestamp with time zone DEFAULT now()
);
-- Name: story_facts_v8; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_facts_v8 (
    id bigint NOT NULL,
    story_id uuid,
    fact_key text,
    unit text,
    value_min numeric,
    value_max numeric,
    value_latest numeric,
    member_count integer,
    citing_article_ids uuid[],
    single_source boolean,
    sample_claim text,
    run_id bigint
);
-- Name: story_facts_id_seq; Type: SEQUENCE; Schema: analytics; Owner: -
CREATE SEQUENCE analytics.story_facts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
-- Name: story_facts_id_seq; Type: SEQUENCE OWNED BY; Schema: analytics; Owner: -
ALTER SEQUENCE analytics.story_facts_id_seq OWNED BY analytics.story_facts_v8.id;
-- Name: story_generated_v8; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_generated_v8 (
    story_id uuid NOT NULL,
    headline text,
    deck text,
    body text,
    topic text,
    tags text[],
    strategy text,
    status text,
    tier integer DEFAULT 0,
    guard_c jsonb,
    verify jsonb,
    claim_provenance jsonb,
    fact_version text,
    word_count integer,
    run_id bigint,
    updated_at timestamp with time zone DEFAULT now(),
    member_hash text,
    tweet_embeds jsonb DEFAULT '[]'::jsonb NOT NULL,
    generated_image jsonb DEFAULT '{}'::jsonb NOT NULL
);
-- Name: story_lens; Type: TABLE; Schema: analytics; Owner: -
CREATE TABLE analytics.story_lens (
    story_id uuid NOT NULL,
    lens_key text NOT NULL,
    lens_label text NOT NULL,
    headline text,
    body text,
    framing_note text,
    fact_version text,
    ord integer DEFAULT 0,
    updated_at timestamp with time zone DEFAULT now()
);
-- Name: login_attempts; Type: TABLE; Schema: auth; Owner: -
CREATE TABLE auth.login_attempts (
    key text NOT NULL,
    window_start timestamp with time zone NOT NULL,
    count integer DEFAULT 0 NOT NULL
);
-- Name: password_reset_tokens; Type: TABLE; Schema: auth; Owner: -
CREATE TABLE auth.password_reset_tokens (
    token text NOT NULL,
    user_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
-- Name: sessions; Type: TABLE; Schema: auth; Owner: -
CREATE TABLE auth.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    ip inet,
    user_agent text
);
-- Name: users; Type: TABLE; Schema: auth; Owner: -
CREATE TABLE auth.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    email_verified_at timestamp with time zone,
    display_name text,
    role text DEFAULT 'reader'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_role_check CHECK ((role = ANY (ARRAY['reader'::text, 'editor'::text, 'admin'::text])))
);
-- Name: verification_tokens; Type: TABLE; Schema: auth; Owner: -
CREATE TABLE auth.verification_tokens (
    identifier text NOT NULL,
    token text NOT NULL,
    expires timestamp with time zone NOT NULL
);
-- Name: audit; Type: TABLE; Schema: editorial; Owner: -
CREATE TABLE editorial.audit (
    id bigint NOT NULL,
    product text NOT NULL,
    content_id text NOT NULL,
    editor_id text DEFAULT 'system'::text NOT NULL,
    action text NOT NULL,
    before jsonb,
    after jsonb,
    at timestamp with time zone DEFAULT now() NOT NULL
);
-- Name: audit_id_seq; Type: SEQUENCE; Schema: editorial; Owner: -
CREATE SEQUENCE editorial.audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
-- Name: audit_id_seq; Type: SEQUENCE OWNED BY; Schema: editorial; Owner: -
ALTER SEQUENCE editorial.audit_id_seq OWNED BY editorial.audit.id;
-- Name: decisions; Type: TABLE; Schema: editorial; Owner: -
CREATE TABLE editorial.decisions (
    id bigint NOT NULL,
    product text NOT NULL,
    content_id text NOT NULL,
    action text DEFAULT 'live'::text NOT NULL,
    pinned_rank integer,
    importance_delta numeric DEFAULT 0 NOT NULL,
    section_override text,
    human_locked boolean DEFAULT false NOT NULL,
    edited_headline text,
    edited_dek text,
    edited_body text,
    edited_tags text[],
    edited_image text,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    editor_id text DEFAULT 'system'::text NOT NULL,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT decisions_action_check CHECK ((action = ANY (ARRAY['live'::text, 'killed'::text, 'pinned'::text, 'held'::text])))
);
-- Name: decisions_id_seq; Type: SEQUENCE; Schema: editorial; Owner: -
CREATE SEQUENCE editorial.decisions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
-- Name: decisions_id_seq; Type: SEQUENCE OWNED BY; Schema: editorial; Owner: -
ALTER SEQUENCE editorial.decisions_id_seq OWNED BY editorial.decisions.id;
-- Name: articles; Type: TABLE; Schema: public; Owner: -
CREATE TABLE public.articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id uuid NOT NULL,
    url text NOT NULL,
    url_hash text NOT NULL,
    title text NOT NULL,
    lead_text_original text,
    lead_text_translated text,
    full_text_scraped text,
    language_detected character varying(10),
    published_at timestamp with time zone,
    collected_at timestamp with time zone DEFAULT now() NOT NULL,
    nlp_processed boolean DEFAULT false,
    is_duplicate boolean DEFAULT false,
    duplicate_of uuid,
    content_type text DEFAULT 'article'::text NOT NULL,
    source_tier integer,
    thumbnail_url text,
    topic_category text,
    geo_primary text,
    entities_extracted jsonb DEFAULT '[]'::jsonb,
    thread_id uuid,
    nlp_confidence text DEFAULT 'normal'::text,
    updated_at timestamp with time zone DEFAULT now(),
    claims_extracted boolean DEFAULT false NOT NULL,
    quotes_extracted boolean DEFAULT false NOT NULL,
    narrative_frame text,
    body_quality text DEFAULT 'unknown'::text,
    word_count integer,
    reading_minutes smallint,
    article_type text,
    canonical_url text,
    language_iso text,
    substrate_processed_at timestamp with time zone,
    substrate_status text DEFAULT 'pending'::text,
    summary_preview text,
    summary_snippet text,
    summary_executive text,
    primary_subject text,
    register_style text,
    register_emotion text,
    register_is_breaking boolean DEFAULT false,
    full_text_translated text,
    extraction_version smallint DEFAULT 1,
    byline text,
    author_name text,
    source_country character(2),
    article_type_orig text,
    topic_category_orig text,
    topic_fine text,
    embedded_at timestamp with time zone,
    embedding_model text,
    embedding_revision text,
    geo_secondary text[] DEFAULT '{}'::text[],
    nlp_claimed_at timestamp with time zone,
    api_ready_at timestamp with time zone
);
-- Name: sources; Type: TABLE; Schema: public; Owner: -
CREATE TABLE public.sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    domain text NOT NULL,
    rss_url text,
    source_type text NOT NULL,
    source_tier integer DEFAULT 2 NOT NULL,
    language text DEFAULT 'en'::text,
    geo_states text[] DEFAULT '{}'::text[],
    topics text[] DEFAULT '{}'::text[],
    health_score double precision DEFAULT 1.0,
    consecutive_failures integer DEFAULT 0,
    is_active boolean DEFAULT true,
    last_collected_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    country character(2) DEFAULT 'XX'::bpchar NOT NULL,
    political_lean text,
    headline_only boolean DEFAULT false NOT NULL,
    CONSTRAINT sources_health_score_check CHECK (((health_score >= (0.0)::double precision) AND (health_score <= (1.0)::double precision))),
    CONSTRAINT sources_source_tier_check CHECK (((source_tier >= 1) AND (source_tier <= 3))),
    CONSTRAINT sources_source_type_check CHECK ((source_type = ANY (ARRAY['rss'::text, 'scrape'::text, 'api'::text, 'youtube'::text, 'govt'::text, 'social'::text])))
);
-- Name: youtube_clips_v2; Type: TABLE; Schema: public; Owner: -
CREATE TABLE public.youtube_clips_v2 (
    id bigint NOT NULL,
    video_id text NOT NULL,
    video_title text NOT NULL,
    channel_id text NOT NULL,
    channel_name text NOT NULL,
    video_published_at timestamp with time zone,
    video_url text NOT NULL,
    clip_start_seconds integer NOT NULL,
    clip_end_seconds integer NOT NULL,
    embed_url text NOT NULL,
    matched_entity text NOT NULL,
    summary text NOT NULL,
    transcript_segment text NOT NULL,
    transcript_language text NOT NULL,
    transcript_source text NOT NULL,
    confidence real NOT NULL,
    importance text DEFAULT 'medium'::text NOT NULL,
    relevance_score real,
    processed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    clip_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    segment_type character varying(30),
    speaker text,
    primary_subject text,
    topic_category character varying(20),
    topic_fine character varying(20),
    entities_extracted jsonb,
    substrate_status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    extraction_version integer DEFAULT 0 NOT NULL,
    enriched_at timestamp with time zone,
    is_watchlisted boolean DEFAULT true NOT NULL,
    CONSTRAINT youtube_clips_v2_check CHECK ((clip_end_seconds > clip_start_seconds)),
    CONSTRAINT youtube_clips_v2_clip_start_seconds_check CHECK ((clip_start_seconds >= 0)),
    CONSTRAINT youtube_clips_v2_importance_check CHECK ((importance = ANY (ARRAY['high'::text, 'medium'::text, 'low'::text]))),
    CONSTRAINT youtube_clips_v2_transcript_segment_check CHECK ((length(btrim(transcript_segment)) > 0)),
    CONSTRAINT youtube_clips_v2_transcript_source_check CHECK ((transcript_source = ANY (ARRAY['manual_captions'::text, 'auto_captions'::text, 'ka_scout'::text, 'uk_scout'::text, 'centrica_tv'::text])))
);
-- Name: youtube_clips_v2_id_seq; Type: SEQUENCE; Schema: public; Owner: -
ALTER TABLE public.youtube_clips_v2 ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.youtube_clips_v2_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);
-- Name: dedup_decisions_log; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.dedup_decisions_log (
    id bigint NOT NULL,
    user_id uuid,
    article_id uuid NOT NULL,
    decision text NOT NULL,
    score numeric(4,3),
    canonical_id uuid,
    model_version text DEFAULT 'v4-trgm-0.55'::text NOT NULL,
    decided_at timestamp with time zone DEFAULT now() NOT NULL
);
-- Name: dedup_decisions_log_id_seq; Type: SEQUENCE; Schema: rigwire; Owner: -
CREATE SEQUENCE rigwire.dedup_decisions_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
-- Name: dedup_decisions_log_id_seq; Type: SEQUENCE OWNED BY; Schema: rigwire; Owner: -
ALTER SEQUENCE rigwire.dedup_decisions_log_id_seq OWNED BY rigwire.dedup_decisions_log.id;
-- Name: domain_reputation; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.domain_reputation (
    domain text NOT NULL,
    scanned integer,
    flagged integer,
    flag_rate numeric,
    updated_at timestamp with time zone DEFAULT now()
);
-- Name: editorial_audit; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.editorial_audit (
    id bigint NOT NULL,
    story_id uuid,
    editor_id text DEFAULT 'system'::text NOT NULL,
    action text NOT NULL,
    before jsonb,
    after jsonb,
    at timestamp with time zone DEFAULT now() NOT NULL
);
-- Name: editorial_audit_id_seq; Type: SEQUENCE; Schema: rigwire; Owner: -
CREATE SEQUENCE rigwire.editorial_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
-- Name: editorial_audit_id_seq; Type: SEQUENCE OWNED BY; Schema: rigwire; Owner: -
ALTER SEQUENCE rigwire.editorial_audit_id_seq OWNED BY rigwire.editorial_audit.id;
-- Name: editorial_overrides; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.editorial_overrides (
    story_id uuid NOT NULL,
    action text DEFAULT 'live'::text NOT NULL,
    pinned_rank integer,
    importance_delta numeric DEFAULT 0 NOT NULL,
    section_override text,
    human_locked boolean DEFAULT false NOT NULL,
    edited_headline text,
    edited_dek text,
    edited_body text,
    edited_tags text[],
    editor_id text DEFAULT 'system'::text NOT NULL,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    edited_image text,
    pinned_until timestamp with time zone,
    CONSTRAINT editorial_overrides_action_check CHECK ((action = ANY (ARRAY['live'::text, 'killed'::text, 'pinned'::text, 'held'::text]))),
    CONSTRAINT pinned_has_expiry CHECK (((action <> 'pinned'::text) OR (pinned_until IS NOT NULL))),
    CONSTRAINT pinned_has_rank CHECK (((action <> 'pinned'::text) OR ((pinned_rank IS NOT NULL) AND (pinned_rank >= 1))))
);
-- Name: image_checks; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.image_checks (
    thumbnail_url text NOT NULL,
    clean boolean NOT NULL,
    has_text boolean,
    detail text,
    checked_at timestamp with time zone DEFAULT now() NOT NULL
);
-- Name: manual_stories; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.manual_stories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    headline text NOT NULL,
    dek text,
    body text NOT NULL,
    topic text DEFAULT 'OTHER'::text NOT NULL,
    country text,
    image_url text,
    status text DEFAULT 'PUBLISHABLE'::text NOT NULL,
    importance numeric DEFAULT 40 NOT NULL,
    editor_id text DEFAULT 'system'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    draft_job_id text
);
-- Name: manual_stories_topic_bak_20260930; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.manual_stories_topic_bak_20260930 (
    id uuid,
    topic text
);
-- Name: onboarding_seed_articles; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.onboarding_seed_articles (
    id text NOT NULL,
    headline text NOT NULL,
    dek text NOT NULL,
    source_label text NOT NULL,
    topic_key text NOT NULL,
    length_bucket text NOT NULL,
    region_code text NOT NULL,
    time_horizon text NOT NULL,
    tone text NOT NULL,
    display_order integer NOT NULL,
    body_excerpt text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT onboarding_seed_articles_length_bucket_check CHECK ((length_bucket = ANY (ARRAY['flash'::text, 'worldwide'::text]))),
    CONSTRAINT onboarding_seed_articles_time_horizon_check CHECK ((time_horizon = ANY (ARRAY['breaking'::text, 'aftermath'::text, 'evergreen'::text]))),
    CONSTRAINT onboarding_seed_articles_tone_check CHECK ((tone = ANY (ARRAY['analytical'::text, 'human_interest'::text, 'numbers_heavy'::text, 'explainer'::text, 'literary'::text, 'profile'::text])))
);
-- Name: ranking_weights; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.ranking_weights (
    id integer DEFAULT 1 NOT NULL,
    topic_weights jsonb DEFAULT '{}'::jsonb NOT NULL,
    country_weights jsonb DEFAULT '{}'::jsonb NOT NULL,
    recency_halflife_h numeric DEFAULT 16.6355 NOT NULL,
    source_weight numeric DEFAULT 1.0 NOT NULL,
    velocity_weight numeric DEFAULT 0 NOT NULL,
    updated_by text DEFAULT 'system'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    section_layout jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT ranking_weights_id_check CHECK ((id = 1))
);
-- Name: story_authors; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.story_authors (
    story_id uuid NOT NULL,
    authors text NOT NULL,
    editor_id text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_authors_authors_check CHECK (((length(authors) >= 1) AND (length(authors) <= 200)))
);
-- Name: user_preferences; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.user_preferences (
    user_id uuid NOT NULL,
    topics text[] DEFAULT '{}'::text[] NOT NULL,
    reader_intents text[] DEFAULT '{}'::text[] NOT NULL,
    delivery_window text,
    delivery_frequency text,
    seed_picks text[] DEFAULT '{}'::text[] NOT NULL,
    seed_skipped text[] DEFAULT '{}'::text[] NOT NULL,
    primary_region text,
    secondary_regions text[] DEFAULT '{}'::text[] NOT NULL,
    voice_preference text,
    signup_intent text,
    locale text DEFAULT 'en'::text NOT NULL,
    timezone text DEFAULT 'UTC'::text NOT NULL,
    onboarded_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_preferences_complete_when_onboarded CHECK (((onboarded_at IS NULL) OR ((primary_region IS NOT NULL) AND (delivery_window IS NOT NULL) AND (delivery_frequency IS NOT NULL) AND (voice_preference IS NOT NULL) AND (signup_intent IS NOT NULL) AND (array_length(topics, 1) >= 3) AND (array_length(seed_picks, 1) = 5)))),
    CONSTRAINT user_preferences_delivery_frequency_check CHECK ((delivery_frequency = ANY (ARRAY['daily_only'::text, 'daily_plus_breaking'::text, 'breaking_only'::text, 'web_only'::text]))),
    CONSTRAINT user_preferences_delivery_window_check CHECK ((delivery_window = ANY (ARRAY['morning'::text, 'lunch'::text, 'evening'::text, 'bedtime'::text]))),
    CONSTRAINT user_preferences_reader_intents_check CHECK ((reader_intents <@ ARRAY['quick_morning'::text, 'deep_read'::text, 'breaking_only'::text, 'across_sides'::text, 'weekend_reader'::text])),
    CONSTRAINT user_preferences_signup_intent_check CHECK ((signup_intent = ANY (ARRAY['better_habit'::text, 'less_doomscroll'::text, 'follow_stories'::text, 'no_slant'::text, 'curious'::text]))),
    CONSTRAINT user_preferences_voice_preference_check CHECK ((voice_preference = ANY (ARRAY['wire'::text, 'newsroom'::text, 'magazine'::text, 'briefing'::text, 'voice'::text])))
);
ALTER TABLE ONLY rigwire.user_preferences FORCE ROW LEVEL SECURITY;
-- Name: user_reading_history; Type: TABLE; Schema: rigwire; Owner: -
CREATE TABLE rigwire.user_reading_history (
    user_id uuid NOT NULL,
    article_id uuid NOT NULL,
    mode text NOT NULL,
    shown_at timestamp with time zone DEFAULT now() NOT NULL,
    dwell_ms integer,
    completed boolean DEFAULT false NOT NULL
);
ALTER TABLE ONLY rigwire.user_reading_history FORCE ROW LEVEL SECURITY;
-- Name: story_facts_v8 id; Type: DEFAULT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_facts_v8 ALTER COLUMN id SET DEFAULT nextval('analytics.story_facts_id_seq'::regclass);
-- Name: audit id; Type: DEFAULT; Schema: editorial; Owner: -
ALTER TABLE ONLY editorial.audit ALTER COLUMN id SET DEFAULT nextval('editorial.audit_id_seq'::regclass);
-- Name: decisions id; Type: DEFAULT; Schema: editorial; Owner: -
ALTER TABLE ONLY editorial.decisions ALTER COLUMN id SET DEFAULT nextval('editorial.decisions_id_seq'::regclass);
-- Name: dedup_decisions_log id; Type: DEFAULT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.dedup_decisions_log ALTER COLUMN id SET DEFAULT nextval('rigwire.dedup_decisions_log_id_seq'::regclass);
-- Name: editorial_audit id; Type: DEFAULT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.editorial_audit ALTER COLUMN id SET DEFAULT nextval('rigwire.editorial_audit_id_seq'::regclass);
-- Name: merge_verdicts merge_verdicts_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.merge_verdicts
    ADD CONSTRAINT merge_verdicts_pkey PRIMARY KEY (story_a, story_b);
-- Name: story_audio story_audio_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_audio
    ADD CONSTRAINT story_audio_pkey PRIMARY KEY (story_id);
-- Name: story_cluster_members_v8 story_cluster_members_v8_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_cluster_members_v8
    ADD CONSTRAINT story_cluster_members_v8_pkey PRIMARY KEY (article_id);
-- Name: story_clusters_v8 story_clusters_v8_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_clusters_v8
    ADD CONSTRAINT story_clusters_v8_pkey PRIMARY KEY (story_id);
-- Name: story_dedup story_dedup_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_dedup
    ADD CONSTRAINT story_dedup_pkey PRIMARY KEY (story_id);
-- Name: story_facts_v8 story_facts_v8_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_facts_v8
    ADD CONSTRAINT story_facts_v8_pkey PRIMARY KEY (id);
-- Name: story_generated_v8 story_generated_v8_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_generated_v8
    ADD CONSTRAINT story_generated_v8_pkey PRIMARY KEY (story_id);
-- Name: story_lens story_lens_pkey; Type: CONSTRAINT; Schema: analytics; Owner: -
ALTER TABLE ONLY analytics.story_lens
    ADD CONSTRAINT story_lens_pkey PRIMARY KEY (story_id, lens_key);
-- Name: login_attempts login_attempts_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
ALTER TABLE ONLY auth.login_attempts
    ADD CONSTRAINT login_attempts_pkey PRIMARY KEY (key, window_start);
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
ALTER TABLE ONLY auth.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (token);
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);
-- Name: users users_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);
-- Name: verification_tokens verification_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
ALTER TABLE ONLY auth.verification_tokens
    ADD CONSTRAINT verification_tokens_pkey PRIMARY KEY (identifier, token);
-- Name: audit audit_pkey; Type: CONSTRAINT; Schema: editorial; Owner: -
ALTER TABLE ONLY editorial.audit
    ADD CONSTRAINT audit_pkey PRIMARY KEY (id);
-- Name: decisions decisions_pkey; Type: CONSTRAINT; Schema: editorial; Owner: -
ALTER TABLE ONLY editorial.decisions
    ADD CONSTRAINT decisions_pkey PRIMARY KEY (id);
-- Name: decisions decisions_product_content_id_key; Type: CONSTRAINT; Schema: editorial; Owner: -
ALTER TABLE ONLY editorial.decisions
    ADD CONSTRAINT decisions_product_content_id_key UNIQUE (product, content_id);
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (id);
-- Name: articles articles_url_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_url_hash_key UNIQUE (url_hash);
-- Name: sources sources_domain_key; Type: CONSTRAINT; Schema: public; Owner: -
ALTER TABLE ONLY public.sources
    ADD CONSTRAINT sources_domain_key UNIQUE (domain);
-- Name: sources sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
ALTER TABLE ONLY public.sources
    ADD CONSTRAINT sources_pkey PRIMARY KEY (id);
-- Name: youtube_clips_v2 youtube_clips_v2_pkey; Type: CONSTRAINT; Schema: public; Owner: -
ALTER TABLE ONLY public.youtube_clips_v2
    ADD CONSTRAINT youtube_clips_v2_pkey PRIMARY KEY (id);
-- Name: youtube_clips_v2 youtube_clips_v2_video_id_clip_start_seconds_matched_entity_key; Type: CONSTRAINT; Schema: public; Owner: -
ALTER TABLE ONLY public.youtube_clips_v2
    ADD CONSTRAINT youtube_clips_v2_video_id_clip_start_seconds_matched_entity_key UNIQUE (video_id, clip_start_seconds, matched_entity);
-- Name: dedup_decisions_log dedup_decisions_log_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.dedup_decisions_log
    ADD CONSTRAINT dedup_decisions_log_pkey PRIMARY KEY (id);
-- Name: domain_reputation domain_reputation_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.domain_reputation
    ADD CONSTRAINT domain_reputation_pkey PRIMARY KEY (domain);
-- Name: editorial_audit editorial_audit_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.editorial_audit
    ADD CONSTRAINT editorial_audit_pkey PRIMARY KEY (id);
-- Name: editorial_overrides editorial_overrides_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.editorial_overrides
    ADD CONSTRAINT editorial_overrides_pkey PRIMARY KEY (story_id);
-- Name: image_checks image_checks_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.image_checks
    ADD CONSTRAINT image_checks_pkey PRIMARY KEY (thumbnail_url);
-- Name: manual_stories manual_stories_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.manual_stories
    ADD CONSTRAINT manual_stories_pkey PRIMARY KEY (id);
-- Name: onboarding_seed_articles onboarding_seed_articles_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.onboarding_seed_articles
    ADD CONSTRAINT onboarding_seed_articles_pkey PRIMARY KEY (id);
-- Name: editorial_overrides one_pin_per_rank; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.editorial_overrides
    ADD CONSTRAINT one_pin_per_rank EXCLUDE USING btree (pinned_rank WITH =) WHERE ((action = 'pinned'::text)) DEFERRABLE INITIALLY DEFERRED;
-- Name: ranking_weights ranking_weights_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.ranking_weights
    ADD CONSTRAINT ranking_weights_pkey PRIMARY KEY (id);
-- Name: story_authors story_authors_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.story_authors
    ADD CONSTRAINT story_authors_pkey PRIMARY KEY (story_id);
-- Name: user_preferences user_preferences_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.user_preferences
    ADD CONSTRAINT user_preferences_pkey PRIMARY KEY (user_id);
-- Name: user_reading_history user_reading_history_pkey; Type: CONSTRAINT; Schema: rigwire; Owner: -
ALTER TABLE ONLY rigwire.user_reading_history
    ADD CONSTRAINT user_reading_history_pkey PRIMARY KEY (user_id, article_id, mode);
-- Name: ix_story_generated_status; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX ix_story_generated_status ON analytics.story_generated_v8 USING btree (status);
-- Name: ix_story_generated_updated; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX ix_story_generated_updated ON analytics.story_generated_v8 USING btree (updated_at);
-- Name: story_cluster_members_v8_source_id_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_cluster_members_v8_source_id_idx ON analytics.story_cluster_members_v8 USING btree (source_id);
-- Name: story_cluster_members_v8_story_id_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_cluster_members_v8_story_id_idx ON analytics.story_cluster_members_v8 USING btree (story_id);
-- Name: story_clusters_v8_importance_score_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_importance_score_idx ON analytics.story_clusters_v8 USING btree (importance_score DESC);
-- Name: story_clusters_v8_languages_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_languages_idx ON analytics.story_clusters_v8 USING gin (languages);
-- Name: story_clusters_v8_last_seen_at_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_last_seen_at_idx ON analytics.story_clusters_v8 USING btree (last_seen_at DESC);
-- Name: story_clusters_v8_primary_entities_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_primary_entities_idx ON analytics.story_clusters_v8 USING gin (primary_entities);
-- Name: story_clusters_v8_rescued_from_story_id_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_rescued_from_story_id_idx ON analytics.story_clusters_v8 USING btree (rescued_from_story_id) WHERE (rescued_from_story_id IS NOT NULL);
-- Name: story_clusters_v8_status_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_status_idx ON analytics.story_clusters_v8 USING btree (status);
-- Name: story_clusters_v8_subject_country_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_subject_country_idx ON analytics.story_clusters_v8 USING btree (subject_country);
-- Name: story_clusters_v8_subject_region_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_subject_region_idx ON analytics.story_clusters_v8 USING btree (subject_region);
-- Name: story_clusters_v8_topic_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_clusters_v8_topic_idx ON analytics.story_clusters_v8 USING btree (topic);
-- Name: story_facts_v8_story_id_idx; Type: INDEX; Schema: analytics; Owner: -
CREATE INDEX story_facts_v8_story_id_idx ON analytics.story_facts_v8 USING btree (story_id);
-- Name: login_attempts_window_idx; Type: INDEX; Schema: auth; Owner: -
CREATE INDEX login_attempts_window_idx ON auth.login_attempts USING btree (window_start);
-- Name: password_reset_user_idx; Type: INDEX; Schema: auth; Owner: -
CREATE INDEX password_reset_user_idx ON auth.password_reset_tokens USING btree (user_id);
-- Name: sessions_expires_idx; Type: INDEX; Schema: auth; Owner: -
CREATE INDEX sessions_expires_idx ON auth.sessions USING btree (expires_at);
-- Name: sessions_user_idx; Type: INDEX; Schema: auth; Owner: -
CREATE INDEX sessions_user_idx ON auth.sessions USING btree (user_id);
-- Name: users_email_unique_idx; Type: INDEX; Schema: auth; Owner: -
CREATE UNIQUE INDEX users_email_unique_idx ON auth.users USING btree (lower(email));
-- Name: users_role_idx; Type: INDEX; Schema: auth; Owner: -
CREATE INDEX users_role_idx ON auth.users USING btree (role);
-- Name: decisions_action_idx; Type: INDEX; Schema: editorial; Owner: -
CREATE INDEX decisions_action_idx ON editorial.decisions USING btree (product, action);
-- Name: decisions_product_idx; Type: INDEX; Schema: editorial; Owner: -
CREATE INDEX decisions_product_idx ON editorial.decisions USING btree (product);
-- Name: editorial_audit_at_idx; Type: INDEX; Schema: editorial; Owner: -
CREATE INDEX editorial_audit_at_idx ON editorial.audit USING btree (at DESC);
-- Name: editorial_audit_content_idx; Type: INDEX; Schema: editorial; Owner: -
CREATE INDEX editorial_audit_content_idx ON editorial.audit USING btree (product, content_id);
-- Name: articles_claims_pending_idx; Type: INDEX; Schema: public; Owner: -
CREATE INDEX articles_claims_pending_idx ON public.articles USING btree (collected_at DESC) WHERE (claims_extracted = false);
-- Name: articles_pipeline_active_idx; Type: INDEX; Schema: public; Owner: -
CREATE INDEX articles_pipeline_active_idx ON public.articles USING btree (substrate_status, extraction_version, collected_at DESC) WHERE (substrate_status = ANY (ARRAY['ok'::text, 'pending'::text, 'extract_failed'::text]));
-- Name: articles_source_country_idx; Type: INDEX; Schema: public; Owner: -
CREATE INDEX articles_source_country_idx ON public.articles USING btree (source_country) WHERE (source_country IS NOT NULL);
-- Name: articles_source_recent_idx; Type: INDEX; Schema: public; Owner: -
CREATE INDEX articles_source_recent_idx ON public.articles USING btree (source_id, collected_at DESC);
-- Name: idx_articles_article_type; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_article_type ON public.articles USING btree (article_type);
-- Name: idx_articles_body_quality; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_body_quality ON public.articles USING btree (body_quality);
-- Name: idx_articles_byline; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_byline ON public.articles USING btree (byline) WHERE (byline IS NOT NULL);
-- Name: idx_articles_canonical_url; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_canonical_url ON public.articles USING btree (canonical_url) WHERE (canonical_url IS NOT NULL);
-- Name: idx_articles_collected; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_collected ON public.articles USING btree (collected_at DESC);
-- Name: idx_articles_geo; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_geo ON public.articles USING btree (geo_primary) WHERE (geo_primary IS NOT NULL);
-- Name: idx_articles_nlp_pending; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_nlp_pending ON public.articles USING btree (collected_at DESC) WHERE (nlp_processed = false);
-- Name: idx_articles_substrate_pending; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_substrate_pending ON public.articles USING btree (id) WHERE (substrate_processed_at IS NULL);
-- Name: idx_articles_thread; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_articles_thread ON public.articles USING btree (thread_id) WHERE (thread_id IS NOT NULL);
-- Name: idx_sources_active; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_sources_active ON public.sources USING btree (source_type, is_active) WHERE (is_active = true);
-- Name: idx_sources_headline_only; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_sources_headline_only ON public.sources USING btree (headline_only) WHERE (headline_only = true);
-- Name: idx_youtube_clips_v2_watchlisted; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_youtube_clips_v2_watchlisted ON public.youtube_clips_v2 USING btree (is_watchlisted, created_at DESC);
-- Name: idx_yt_clips_v2_entity; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_yt_clips_v2_entity ON public.youtube_clips_v2 USING btree (matched_entity);
-- Name: idx_yt_clips_v2_published; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_yt_clips_v2_published ON public.youtube_clips_v2 USING btree (video_published_at DESC);
-- Name: idx_yt_clips_v2_video; Type: INDEX; Schema: public; Owner: -
CREATE INDEX idx_yt_clips_v2_video ON public.youtube_clips_v2 USING btree (video_id);
-- Name: ix_articles_nlp_pending; Type: INDEX; Schema: public; Owner: -
CREATE INDEX ix_articles_nlp_pending ON public.articles USING btree (collected_at DESC) WHERE (nlp_processed = false);
-- Name: youtube_clips_v2_clip_uuid_idx; Type: INDEX; Schema: public; Owner: -
CREATE UNIQUE INDEX youtube_clips_v2_clip_uuid_idx ON public.youtube_clips_v2 USING btree (clip_uuid);
-- Name: youtube_clips_v2_substrate_pending_idx; Type: INDEX; Schema: public; Owner: -
CREATE INDEX youtube_clips_v2_substrate_pending_idx ON public.youtube_clips_v2 USING btree (created_at) WHERE ((substrate_status)::text = 'pending'::text);
-- Name: youtube_clips_v2_topic_fine_idx; Type: INDEX; Schema: public; Owner: -
CREATE INDEX youtube_clips_v2_topic_fine_idx ON public.youtube_clips_v2 USING btree (topic_fine);
-- Name: dedup_log_user_time_idx; Type: INDEX; Schema: rigwire; Owner: -
CREATE INDEX dedup_log_user_time_idx ON rigwire.dedup_decisions_log USING btree (user_id, decided_at DESC);
-- Name: editorial_audit_at_idx; Type: INDEX; Schema: rigwire; Owner: -
CREATE INDEX editorial_audit_at_idx ON rigwire.editorial_audit USING btree (at DESC);
-- Name: editorial_audit_story_idx; Type: INDEX; Schema: rigwire; Owner: -
CREATE INDEX editorial_audit_story_idx ON rigwire.editorial_audit USING btree (story_id);
-- Name: manual_stories_draft_job_id_idx; Type: INDEX; Schema: rigwire; Owner: -
CREATE UNIQUE INDEX manual_stories_draft_job_id_idx ON rigwire.manual_stories USING btree (draft_job_id) WHERE (draft_job_id IS NOT NULL);
-- Name: reading_history_user_time_idx; Type: INDEX; Schema: rigwire; Owner: -
CREATE INDEX reading_history_user_time_idx ON rigwire.user_reading_history USING btree (user_id, shown_at DESC);
-- Name: decisions trg_audit_decision; Type: TRIGGER; Schema: editorial; Owner: -
CREATE TRIGGER trg_audit_decision AFTER INSERT OR DELETE OR UPDATE ON editorial.decisions FOR EACH ROW EXECUTE FUNCTION editorial.audit_decision();
-- Name: editorial_overrides trg_mirror_override; Type: TRIGGER; Schema: rigwire; Owner: -
CREATE TRIGGER trg_mirror_override AFTER INSERT OR DELETE OR UPDATE ON rigwire.editorial_overrides FOR EACH ROW EXECUTE FUNCTION rigwire.mirror_override_to_decisions();
-- Name: user_preferences; Type: ROW SECURITY; Schema: rigwire; Owner: -
ALTER TABLE rigwire.user_preferences ENABLE ROW LEVEL SECURITY;
-- Name: user_reading_history; Type: ROW SECURITY; Schema: rigwire; Owner: -
ALTER TABLE rigwire.user_reading_history ENABLE ROW LEVEL SECURITY;
-- Name: user_reading_history users_own_history; Type: POLICY; Schema: rigwire; Owner: -
CREATE POLICY users_own_history ON rigwire.user_reading_history USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
-- Name: user_preferences users_own_prefs; Type: POLICY; Schema: rigwire; Owner: -
CREATE POLICY users_own_prefs ON rigwire.user_preferences USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
-- PostgreSQL database dump complete

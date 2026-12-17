/* Mon Ami ERP configuration.
   Leave both values empty to run in browser-only mode (data stays in this browser).
   Fill them in to use the shared Supabase database with email sign-in.
   Both values are in Supabase: Project Settings > API (the "anon public" key is meant
   to be public; access is enforced by the row-level security in supabase/schema.sql). */
window.MONAMI_CONFIG = {
  supabaseUrl: "https://jqevsbngenbjvxlxkzdy.supabase.co",
  supabaseAnonKey: "sb_publishable_q6qup8QfCOpu1TXvbTZsxA_wOvhmJAs",
};

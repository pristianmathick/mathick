
/* =========================================
   MATHICK - SUPABASE CONNECTION
========================================= */

const SUPABASE_URL = "https://cyeecdxtwkuqerdjzira.supabase.co/rest/v1/";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_0HWxXqzxjV46OoI8GUe7kQ_BV5VHIMa";

// Membuat koneksi Supabase
const mathickSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// Menyediakan koneksi untuk file JavaScript lainnya
window.mathickSupabase = mathickSupabase;

console.log("Koneksi Supabase Mathick berhasil disiapkan.");

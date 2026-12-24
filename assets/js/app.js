
/* =========================================
   MATHICK - MAIN JAVASCRIPT
   Every Tick Counts in Math.
========================================= */

document.addEventListener("DOMContentLoaded", async function () {

    console.log("Mathick berhasil dimuat.");

    // Memeriksa koneksi Supabase
    const supabase = window.mathickSupabase;

    if (!supabase) {
        console.error("Koneksi Supabase belum tersedia.");
        return;
    }

    console.log("Koneksi Supabase berhasil disiapkan.");

    // Menguji tabel education_levels
    const { data: levels, error: levelError } =
        await supabase
            .from("education_levels")
            .select("*");

    if (levelError) {
        console.error("Gagal membaca education_levels:", levelError.message);
    } else {
        console.log("Jenjang pendidikan:", levels.length, "data");
        console.table(levels);
    }

    // Menguji tabel domains
    const { data: domains, error: domainError } =
        await supabase
            .from("domains")
            .select("*");

    if (domainError) {
        console.error("Gagal membaca domains:", domainError.message);
    } else {
        console.log("Bidang matematika:", domains.length, "data");
        console.table(domains);
    }

    console.log("Pengujian database Mathick selesai.");

});

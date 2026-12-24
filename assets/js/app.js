
/* =========================================
   MATHICK - MAIN JAVASCRIPT
   Every Tick Counts in Math.
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    // 1. Memperbarui tahun copyright secara otomatis
    const copyright = document.querySelector(".copyright");

    if (copyright) {
        const currentYear = new Date().getFullYear();

        copyright.innerHTML = copyright.innerHTML.replace(
            /©\s*\d{4}/,
            "© " + currentYear
        );
    }

    // 2. Memastikan JavaScript Mathick berjalan
    console.log("Mathick berhasil dimuat.");

});

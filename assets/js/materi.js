
document.addEventListener("DOMContentLoaded", async function () {

    const supabase = window.mathickSupabase;
    const params = new URLSearchParams(window.location.search);

    const materialId = params.get("material");
    const levelId = params.get("level");
    const subtopicId = params.get("subtopic");

    const $ = id => document.getElementById(id);

    const statusBox = $("materialStatus");
    const contentBox = $("materialContent");
    const backLink = $("backLink");

    // =====================================
    // PESAN STATUS
    // =====================================

    function showStatus(message, isError = false) {

        statusBox.hidden = false;
        statusBox.textContent = message;

        statusBox.style.color = isError
            ? "#b91c1c"
            : "#64748b";

        contentBox.hidden = true;
    }

    // =====================================
    // NAVIGASI KEMBALI
    // =====================================

    async function setupBackLink() {

        if (!levelId) {
            backLink.href = "jelajahi.html?menu=materi";
            backLink.textContent = "← Kembali ke Daftar Materi";
            return;
        }

        try {

            const { data, error } = await supabase
                .from("education_levels")
                .select("slug, name")
                .eq("id", levelId)
                .maybeSingle();

            if (error) throw error;

            if (data && data.slug) {
                backLink.href = data.slug + ".html";
                backLink.textContent =
                    "← Kembali ke Matematika " + data.name;
            } else {
                backLink.href = "jelajahi.html?menu=materi";
            }

        } catch (error) {

            console.warn("Tidak dapat memuat navigasi jenjang:", error);

            backLink.href = "jelajahi.html?menu=materi";
        }
    }

    // =====================================
    // MEMUAT INFORMASI KATEGORI
    // =====================================

    async function loadBreadcrumb() {

        const breadcrumb = $("materialBreadcrumb");
        breadcrumb.replaceChildren();

        if (!subtopicId) return;

        const { data: subtopic, error: subtopicError } = await supabase
            .from("subtopics")
            .select("id, name, topic_id")
            .eq("id", subtopicId)
            .maybeSingle();

        if (subtopicError) throw subtopicError;
        if (!subtopic) return;

        const { data: topic, error: topicError } = await supabase
            .from("topics")
            .select("id, name, domain_id")
            .eq("id", subtopic.topic_id)
            .maybeSingle();

        if (topicError) throw topicError;

        let domain = null;

        if (topic && topic.domain_id) {

            const { data, error } = await supabase
                .from("domains")
                .select("name")
                .eq("id", topic.domain_id)
                .maybeSingle();

            if (error) throw error;

            domain = data;
        }

        const labels = [];

        if (domain) labels.push(domain.name);
        if (topic) labels.push(topic.name);
        labels.push(subtopic.name);

        labels.forEach(function (label) {

            const span = document.createElement("span");
            span.textContent = label;

            breadcrumb.appendChild(span);
        });
    }

    // =====================================
    // MEMUAT MATERI
    // =====================================

    async function loadMaterial() {

        if (!supabase) {
            showStatus(
                "Koneksi Supabase tidak ditemukan. Periksa assets/js/supabase.js.",
                true
            );
            return;
        }

        if (!materialId) {
            showStatus(
                "Materi tidak ditemukan karena alamat halaman belum memuat ID materi.",
                true
            );
            return;
        }

        try {

            await setupBackLink();

            const { data: material, error } = await supabase
                .from("materials")
                .select("id, title, slug, summary, content, is_published, created_at")
                .eq("id", materialId)
                .eq("is_published", true)
                .maybeSingle();

            if (error) throw error;

            if (!material) {
                showStatus(
                    "Materi tidak ditemukan atau belum diterbitkan.",
                    true
                );
                return;
            }

            $("materialTitle").textContent =
                material.title || "Materi Pembelajaran";

            $("materialSummary").textContent =
                material.summary || "";

            $("materialSummary").hidden =
                !material.summary;

            if (material.created_at) {

                const date = new Date(material.created_at);

                $("materialDate").textContent =
                    "Diterbitkan pada " +
                    date.toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                    });
            } else {
                $("materialDate").textContent = "";
            }

            // Sanitasi HTML sebelum ditampilkan.
            const cleanContent = window.DOMPurify
                ? DOMPurify.sanitize(material.content || "", {
                    USE_PROFILES: { html: true }
                })
                : "";

            $("materialBody").innerHTML = cleanContent;

            await loadBreadcrumb();

            statusBox.hidden = true;
            contentBox.hidden = false;

            document.title =
                (material.title || "Materi Pembelajaran") +
                " — Mathick";

            // Render rumus matematika.
            if (window.MathJax && window.MathJax.typesetPromise) {

                await MathJax.typesetPromise([
                    $("materialBody")
                ]);
            }

        } catch (error) {

            console.error("Gagal memuat materi:", error);

            showStatus(
                "Terjadi kesalahan saat memuat materi: " +
                error.message,
                true
            );
        }
    }

    // =====================================
    // CETAK / SIMPAN PDF
    // =====================================

    $("printMaterial").addEventListener("click", function () {
        window.print();
    });

    // =====================================
    // JALANKAN
    // =====================================

    await loadMaterial();

});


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

    const breadcrumb = $("materialBreadcrumb");
    const titleElement = $("materialTitle");
    const summaryElement = $("materialSummary");
    const dateElement = $("materialDate");
    const bodyElement = $("materialBody");
    const printButton = $("printMaterial");

    /* =====================================
       1. PESAN STATUS
    ===================================== */

    function showStatus(message, isError = false) {

        statusBox.hidden = false;
        statusBox.textContent = message;

        statusBox.style.color = isError
            ? "#b91c1c"
            : "#64748b";

        contentBox.hidden = true;
    }

    function showContent() {
        statusBox.hidden = true;
        contentBox.hidden = false;
    }

    /* =====================================
       2. NAVIGASI KEMBALI
    ===================================== */

    async function setupBackLink() {

        // Detail materi yang dibuka dari daftar subtopik.
        if (materialId && levelId && subtopicId) {

            backLink.href =
                "materi.html?level=" +
                encodeURIComponent(levelId) +
                "&subtopic=" +
                encodeURIComponent(subtopicId);

            backLink.textContent = "← Kembali ke Daftar Materi";

            return;
        }

        // Daftar materi atau detail yang memiliki informasi jenjang.
        if (levelId) {

            try {

                const { data, error } = await supabase
                    .from("education_levels")
                    .select("slug, name")
                    .eq("id", levelId)
                    .maybeSingle();

                if (error) throw error;

                if (data && data.slug) {

                    if (materialId) {
                        backLink.href =
                            "materi.html?material=" +
                            encodeURIComponent(materialId) +
                            "&level=" +
                            encodeURIComponent(levelId);
                    } else {
                        backLink.href = data.slug + ".html";
                    }

                    backLink.textContent =
                        "← Kembali ke Matematika " + data.name;

                } else {

                    backLink.href = "jelajahi.html?menu=materi";
                    backLink.textContent = "← Kembali ke Daftar Materi";
                }

            } catch (error) {

                console.warn(
                    "Tidak dapat memuat navigasi jenjang:",
                    error
                );

                backLink.href = "jelajahi.html?menu=materi";
                backLink.textContent = "← Kembali ke Daftar Materi";
            }

            return;
        }

        // Materi yang dibuka melalui Jelajahi Mathick.
        backLink.href = "jelajahi.html?menu=materi";
        backLink.textContent = "← Kembali ke Daftar Materi";
    }

    /* =====================================
       3. BREADCRUMB KATEGORI
    ===================================== */

    async function loadBreadcrumb() {

        breadcrumb.replaceChildren();

        if (!subtopicId) return;

        const { data: subtopic, error: subtopicError } =
            await supabase
                .from("subtopics")
                .select("id, name, topic_id")
                .eq("id", subtopicId)
                .maybeSingle();

        if (subtopicError) throw subtopicError;
        if (!subtopic) return;

        const { data: topic, error: topicError } =
            await supabase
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

    /* =====================================
       4. JUDUL DAN RINGKASAN
    ===================================== */

    function setPageHeading(title, summary = "") {

        titleElement.textContent = title;

        summaryElement.textContent = summary;
        summaryElement.hidden = !summary;

        dateElement.textContent = "";
    }

    /* =====================================
       5. MENGAMBIL MATERI BERDASARKAN
          JENJANG DAN SUBTOPIK
    ===================================== */

    async function getMaterialsForSubtopic() {

        if (!levelId || !subtopicId) {

            throw new Error(
                "Informasi jenjang atau subtopik belum tersedia pada alamat halaman."
            );
        }

        // Mengambil materi yang terhubung dengan subtopik.
        const {
            data: subtopicRelations,
            error: subtopicError
        } = await supabase
            .from("material_subtopics")
            .select("material_id")
            .eq("subtopic_id", subtopicId);

        if (subtopicError) throw subtopicError;

        const subtopicMaterialIds = [
            ...new Set(
                (subtopicRelations || [])
                    .map(item => item.material_id)
                    .filter(Boolean)
            )
        ];

        if (subtopicMaterialIds.length === 0) {
            return [];
        }

        // Memastikan materi juga terhubung dengan jenjang.
        const {
            data: levelRelations,
            error: levelError
        } = await supabase
            .from("material_levels")
            .select("material_id")
            .eq("education_level_id", levelId)
            .in("material_id", subtopicMaterialIds);

        if (levelError) throw levelError;

        const allowedMaterialIds = [
            ...new Set(
                (levelRelations || [])
                    .map(item => item.material_id)
                    .filter(Boolean)
            )
        ];

        if (allowedMaterialIds.length === 0) {
            return [];
        }

        // Hanya mengambil materi yang sudah diterbitkan.
        const {
            data: materials,
            error: materialError
        } = await supabase
            .from("materials")
            .select(
                "id, title, slug, summary, is_published, created_at"
            )
            .in("id", allowedMaterialIds)
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (materialError) throw materialError;

        return materials || [];
    }

    /* =====================================
       6. MENAMPILKAN KARTU MATERI
    ===================================== */

    function renderMaterialList(materials) {

        bodyElement.replaceChildren();

        if (materials.length === 0) {

            const message = document.createElement("p");

            message.className = "material-empty-message";

            message.textContent =
                "Belum ada materi pembelajaran yang diterbitkan pada subtopik ini.";

            bodyElement.appendChild(message);

            return;
        }

        const list = document.createElement("div");

        list.className = "material-list";

        materials.forEach(function (material) {

            // Seluruh kartu merupakan satu tautan.
            const card = document.createElement("a");

            card.className = "material-list-card";

            const detailUrl = new URL(
                "materi.html",
                window.location.href
            );

            detailUrl.searchParams.set("material", material.id);
            detailUrl.searchParams.set("level", levelId);
            detailUrl.searchParams.set("subtopic", subtopicId);

            card.href = detailUrl.toString();

            const heading = document.createElement("h2");

            heading.textContent =
                material.title || "Materi Pembelajaran";

            const summary = document.createElement("p");

            summary.textContent =
                material.summary || "Buka materi untuk mulai belajar.";

            const linkText = document.createElement("span");

            linkText.className = "material-list-link";
            linkText.textContent = "Baca Materi →";

            card.append(
                heading,
                summary,
                linkText
            );

            list.appendChild(card);
        });

        bodyElement.appendChild(list);
    }

    /* =====================================
       7. MEMUAT DAFTAR MATERI
    ===================================== */

    async function loadMaterialList() {

        try {

            await setupBackLink();
            await loadBreadcrumb();

            const {
                data: subtopic,
                error
            } = await supabase
                .from("subtopics")
                .select("id, name")
                .eq("id", subtopicId)
                .maybeSingle();

            if (error) throw error;

            if (!subtopic) {

                showStatus(
                    "Subtopik tidak ditemukan.",
                    true
                );

                return;
            }

            setPageHeading(
                subtopic.name,
                "Berikut materi pembelajaran yang tersedia pada subtopik ini."
            );

            const materials = await getMaterialsForSubtopic();

            renderMaterialList(materials);

            // Tombol unduh hanya ditampilkan pada halaman isi materi.
            printButton.hidden = true;

            document.title =
                subtopic.name +
                " — Materi Pembelajaran — Mathick";

            showContent();

        } catch (error) {

            console.error(
                "Gagal memuat daftar materi:",
                error
            );

            showStatus(
                "Terjadi kesalahan saat memuat daftar materi: " +
                error.message,
                true
            );
        }
    }

    /* =====================================
       8. MEMUAT DETAIL MATERI
    ===================================== */

    async function loadMaterial() {

        try {

            await setupBackLink();

            const {
                data: material,
                error
            } = await supabase
                .from("materials")
                .select(
                    "id, title, slug, summary, content, is_published, created_at"
                )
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

            setPageHeading(
                material.title || "Materi Pembelajaran",
                material.summary || ""
            );

            // Tanggal penerbitan.
            if (material.created_at) {

                const date = new Date(material.created_at);

                dateElement.textContent =
                    "Diterbitkan pada " +
                    date.toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                    });
            }

            // Pengamanan konten HTML.
            if (!window.DOMPurify) {

                throw new Error(
                    "Pustaka pengaman konten belum tersedia."
                );
            }

            const cleanContent = window.DOMPurify.sanitize(
                material.content || "",
                {
                    USE_PROFILES: {
                        html: true
                    },
                    ADD_ATTR: [
                        "target",
                        "rel",
                        "style"
                    ]
                }
            );

            bodyElement.innerHTML = cleanContent;

            await loadBreadcrumb();

            // Tombol unduh tampil di kanan atas.
            printButton.hidden = false;

            document.title =
                (material.title || "Materi Pembelajaran") +
                " — Mathick";

            showContent();

            // Memproses rumus matematika.
            if (
                window.MathJax &&
                typeof window.MathJax.typesetPromise === "function"
            ) {

                await window.MathJax.typesetPromise([
                    bodyElement
                ]);
            }

        } catch (error) {

            console.error(
                "Gagal memuat materi:",
                error
            );

            showStatus(
                "Terjadi kesalahan saat memuat materi: " +
                error.message,
                true
            );
        }
    }

    /* =====================================
       9. UNDUH / CETAK MATERI
    ===================================== */

    printButton.addEventListener("click", function () {
        window.print();
    });

    /* =====================================
       10. MULAI APLIKASI
    ===================================== */

    async function init() {

        if (!supabase) {

            showStatus(
                "Koneksi Supabase tidak ditemukan. Periksa assets/js/supabase.js.",
                true
            );

            return;
        }

        // Jika ada ID materi, tampilkan detail.
        if (materialId) {

            await loadMaterial();

            return;
        }

        // Jika ada ID jenjang dan subtopik,
        // tampilkan daftar materi.
        if (levelId && subtopicId) {

            await loadMaterialList();

            return;
        }

        showStatus(
            "Materi tidak dapat ditampilkan karena alamat halaman belum memuat ID materi atau informasi subtopik.",
            true
        );
    }

    await init();

});


document.addEventListener("DOMContentLoaded", async function () {

    const supabase = window.mathickSupabase;

    const params = new URLSearchParams(window.location.search);
    let activeMenu = params.get("menu") || "materi";

    const $ = id => document.getElementById(id);

    const levelFilter = $("levelFilter");
    const domainFilter = $("domainFilter");
    const topicFilter = $("topicFilter");
    const subtopicFilter = $("subtopicFilter");
    const searchInput = $("searchInput");

    const contentList = $("contentList");
    const resultMessage = $("resultMessage");
    const resultCount = $("resultCount");

    const materiTab = $("materiTab");
    const worksheetTab = $("worksheetTab");

    const explorePanel = document.querySelector(".explore-panel");
    const comingSoon = $("comingSoon");

    let levels = [];
    let domains = [];
    let topics = [];
    let subtopics = [];

    // Menyimpan seluruh konten hasil pemuatan,
    // sebelum diterapkan filter pencarian.
    let allContents = [];

    const menuTitles = {
        materi: {
            title: "Jelajahi Materi Pembelajaran",
            description: "Temukan materi matematika berdasarkan jenjang dan topik yang ingin dipelajari.",
            result: "Materi Pembelajaran"
        },

        "lembar-kerja": {
            title: "Jelajahi Lembar Kerja",
            description: "Temukan Lembar Kerja matematika untuk mendukung kegiatan belajar dan latihan.",
            result: "Lembar Kerja"
        }
    };

    // =====================================
    // PESAN DAN UTILITAS
    // =====================================

    function showMessage(message, isError = false) {
        resultMessage.textContent = message;
        resultMessage.style.color = isError ? "#b91c1c" : "#64748b";
    }

    function setCount(number) {
        resultCount.textContent = number + " konten";
    }

    function createOption(select, value, label) {
        const option = document.createElement("option");

        option.value = value;
        option.textContent = label;

        select.appendChild(option);
    }

    function resetSelect(select, label) {
        select.replaceChildren();
        createOption(select, "", label);
    }

    function escapeText(value) {
        return String(value || "").trim();
    }

    function setActiveMenu(menu) {

        activeMenu = menu;

        materiTab.classList.toggle("active", menu === "materi");
        worksheetTab.classList.toggle("active", menu === "lembar-kerja");

        materiTab.setAttribute(
            "aria-selected",
            String(menu === "materi")
        );

        worksheetTab.setAttribute(
            "aria-selected",
            String(menu === "lembar-kerja")
        );

        $("pageTitle").textContent = menuTitles[menu].title;
        $("pageDescription").textContent = menuTitles[menu].description;
        $("resultTitle").textContent = menuTitles[menu].result;

        const newUrl = new URL(window.location.href);

        newUrl.searchParams.set("menu", menu);

        window.history.replaceState({}, "", newUrl);
    }

    // =====================================
    // MEMUAT KATEGORI
    // =====================================

    async function loadCategories() {

        const requests = await Promise.all([

            supabase
                .from("education_levels")
                .select("id, name, slug, sort_order")
                .order("sort_order", { ascending: true }),

            supabase
                .from("domains")
                .select("id, name, sort_order")
                .order("sort_order", { ascending: true }),

            supabase
                .from("topics")
                .select("id, name, domain_id, sort_order")
                .order("sort_order", { ascending: true }),

            supabase
                .from("subtopics")
                .select("id, name, topic_id, sort_order")
                .order("sort_order", { ascending: true })

        ]);

        const tableNames = [
            "education_levels",
            "domains",
            "topics",
            "subtopics"
        ];

        requests.forEach(function (result, index) {

            if (result.error) {
                throw new Error(
                    "Gagal memuat " +
                    tableNames[index] +
                    ": " +
                    result.error.message
                );
            }

        });

        levels = requests[0].data || [];
        domains = requests[1].data || [];
        topics = requests[2].data || [];
        subtopics = requests[3].data || [];

        // Mengisi pilihan jenjang.
        levels.forEach(function (level) {
            createOption(
                levelFilter,
                level.id,
                level.name
            );
        });

        // Mengisi pilihan bidang matematika.
        domains.forEach(function (domain) {
            createOption(
                domainFilter,
                domain.id,
                domain.name
            );
        });

    }

    // =====================================
    // MEMUAT TOPIK BERDASARKAN JENJANG
    // =====================================

    async function getAllowedTopicIds() {

        if (!levelFilter.value) {
            return null;
        }

        const { data, error } = await supabase
            .from("topic_levels")
            .select("topic_id")
            .eq("education_level_id", levelFilter.value);

        if (error) {
            throw new Error(
                "Gagal memuat topik berdasarkan jenjang: " +
                error.message
            );
        }

        return [
            ...new Set(
                (data || [])
                    .map(item => item.topic_id)
                    .filter(Boolean)
            )
        ];

    }

    // =====================================
    // MENAMPILKAN PILIHAN TOPIK
    // =====================================

    async function renderTopics() {

        resetSelect(topicFilter, "Semua Topik");
        resetSelect(subtopicFilter, "Semua Subtopik");

        subtopicFilter.disabled = true;

        const selectedDomain = domainFilter.value;

        const allowedTopicIds = await getAllowedTopicIds();

        const filteredTopics = topics.filter(function (topic) {

            const matchesDomain =
                !selectedDomain ||
                topic.domain_id === selectedDomain;

            const matchesLevel =
                allowedTopicIds === null ||
                allowedTopicIds.includes(topic.id);

            return matchesDomain && matchesLevel;

        });

        filteredTopics.forEach(function (topic) {

            createOption(
                topicFilter,
                topic.id,
                topic.name
            );

        });

        topicFilter.disabled = filteredTopics.length === 0;

    }

    // =====================================
    // MENAMPILKAN PILIHAN SUBTOPIK
    // =====================================

    function renderSubtopics() {

        resetSelect(subtopicFilter, "Semua Subtopik");

        const selectedTopic = topicFilter.value;

        const filteredSubtopics = subtopics.filter(function (item) {
            return item.topic_id === selectedTopic;
        });

        filteredSubtopics.forEach(function (item) {

            createOption(
                subtopicFilter,
                item.id,
                item.name
            );

        });

        subtopicFilter.disabled = filteredSubtopics.length === 0;

    }

    // =====================================
    // MENENTUKAN SUBTOPIK BERDASARKAN FILTER
    // =====================================

    function getFilteredSubtopicIds() {

        const selectedDomain = domainFilter.value;
        const selectedTopic = topicFilter.value;
        const selectedSubtopic = subtopicFilter.value;

        // Jika subtopik dipilih, gunakan subtopik tersebut.
        if (selectedSubtopic) {

            return subtopics
                .filter(item => item.id === selectedSubtopic)
                .map(item => item.id);

        }

        // Jika topik dipilih, ambil semua subtopik
        // yang berada di dalam topik tersebut.
        if (selectedTopic) {

            return subtopics
                .filter(item => item.topic_id === selectedTopic)
                .map(item => item.id);

        }

        // Jika bidang dipilih, ambil semua subtopik
        // dari seluruh topik pada bidang tersebut.
        if (selectedDomain) {

            const domainTopicIds = topics
                .filter(item => item.domain_id === selectedDomain)
                .map(item => item.id);

            return subtopics
                .filter(item => domainTopicIds.includes(item.topic_id))
                .map(item => item.id);

        }

        // Tidak ada filter kategori.
        return null;

    }

    // =====================================
    // MENGAMBIL ID KONTEN BERDASARKAN RELASI
    // =====================================

    async function getContentIds() {

        const isMaterial = activeMenu === "materi";

        const relationTable = isMaterial
            ? "material_subtopics"
            : "worksheet_subtopics";

        const relationIdColumn = isMaterial
            ? "material_id"
            : "worksheet_id";

        const levelTable = isMaterial
            ? "material_levels"
            : "worksheet_levels";

        const levelIdColumn = isMaterial
            ? "material_id"
            : "worksheet_id";

        let allowedContentIds = null;

        // ---------------------------------
        // FILTER JENJANG
        // ---------------------------------

        if (levelFilter.value) {

            const { data, error } = await supabase
                .from(levelTable)
                .select(levelIdColumn)
                .eq("education_level_id", levelFilter.value);

            if (error) {
                throw new Error(
                    "Gagal memuat hubungan konten dengan jenjang: " +
                    error.message
                );
            }

            allowedContentIds = [
                ...new Set(
                    (data || [])
                        .map(item => item[levelIdColumn])
                        .filter(Boolean)
                )
            ];

        }

        // ---------------------------------
        // FILTER BIDANG, TOPIK, SUBTOPIK
        // ---------------------------------

        const filteredSubtopicIds = getFilteredSubtopicIds();

        if (filteredSubtopicIds !== null) {

            if (filteredSubtopicIds.length === 0) {
                return [];
            }

            const { data, error } = await supabase
                .from(relationTable)
                .select(relationIdColumn)
                .in("subtopic_id", filteredSubtopicIds);

            if (error) {
                throw new Error(
                    "Gagal memuat hubungan konten dengan subtopik: " +
                    error.message
                );
            }

            const categoryContentIds = [
                ...new Set(
                    (data || [])
                        .map(item => item[relationIdColumn])
                        .filter(Boolean)
                )
            ];

            // Jika filter jenjang juga dipilih,
            // ambil irisan kedua kelompok ID.
            allowedContentIds = allowedContentIds === null
                ? categoryContentIds
                : allowedContentIds.filter(
                    id => categoryContentIds.includes(id)
                );

        }

        return allowedContentIds;

    }

    // =====================================
    // MEMUAT MATERI PEMBELAJARAN
    // =====================================

    async function loadMaterials() {

        const materialIds = await getContentIds();

        let query = supabase
            .from("materials")
            .select(
                "id, title, slug, summary, cover_image_path, created_at"
            )
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (materialIds !== null) {

            if (materialIds.length === 0) {
                return [];
            }

            query = query.in("id", materialIds);

        }

        const { data, error } = await query;

        if (error) {
            throw new Error(
                "Gagal memuat materi pembelajaran: " +
                error.message
            );
        }

        return data || [];

    }

    // =====================================
    // MEMUAT LEMBAR KERJA
    // =====================================

    async function loadWorksheets() {

        const worksheetIds = await getContentIds();

        let query = supabase
            .from("worksheets")
            .select(
                "id, title, slug, description, instructions, content_type, resource_url, cover_image_path, created_at"
            )
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (worksheetIds !== null) {

            if (worksheetIds.length === 0) {
                return [];
            }

            query = query.in("id", worksheetIds);

        }

        const { data, error } = await query;

        if (error) {
            throw new Error(
                "Gagal memuat Lembar Kerja: " +
                error.message
            );
        }

        return data || [];

    }

    // =====================================
    // MEMBUAT KARTU KONTEN
    // =====================================

    function createContentCard(item) {

        const card = document.createElement("article");
        card.className = "content-card";

        // Judul.
        const title = document.createElement("h3");

        title.textContent =
            escapeText(item.title) || "Tanpa Judul";

        // Deskripsi.
        const description = document.createElement("p");

        description.textContent = activeMenu === "materi"
            ? escapeText(item.summary) ||
                "Materi pembelajaran matematika."
            : escapeText(item.description) ||
                "Lembar Kerja matematika.";

        // Informasi tambahan.
        const meta = document.createElement("div");
        meta.className = "content-meta";

        if (levelFilter.value) {

            const selectedLevel = levels.find(
                level => level.id === levelFilter.value
            );

            if (selectedLevel) {

                const tag = document.createElement("span");

                tag.textContent = selectedLevel.name;

                meta.appendChild(tag);

            }

        }

        if (activeMenu === "lembar-kerja") {

            const typeTag = document.createElement("span");

            typeTag.textContent =
                item.content_type === "interactive"
                    ? "Interaktif"
                    : "PDF";

            meta.appendChild(typeTag);

        }

        // Tautan.
        const link = document.createElement("a");

        link.className = "content-link";

        if (activeMenu === "materi") {

            const detailUrl = new URL(
                "materi.html",
                window.location.href
            );

            detailUrl.searchParams.set("material", item.id);

            if (levelFilter.value) {
                detailUrl.searchParams.set(
                    "level",
                    levelFilter.value
                );
            }

            if (subtopicFilter.value) {
                detailUrl.searchParams.set(
                    "subtopic",
                    subtopicFilter.value
                );
            }

            link.href = detailUrl.toString();
            link.textContent = "Baca Materi →";

        } else {

            link.href = item.resource_url || "#";

            link.textContent =
                item.content_type === "interactive"
                    ? "Buka Lembar Kerja →"
                    : "Buka Dokumen PDF →";

            if (item.resource_url) {

                link.target = "_blank";
                link.rel = "noopener noreferrer";

            } else {

                link.setAttribute("aria-disabled", "true");
                link.style.opacity = "0.5";
                link.textContent = "Sumber belum tersedia";

            }

        }

        card.append(
            title,
            description,
            meta,
            link
        );

        return card;

    }

    // =====================================
    // FILTER PENCARIAN
    // =====================================

    function applySearch(items) {

        const keyword = searchInput.value
            .trim()
            .toLowerCase();

        if (!keyword) {
            return items;
        }

        return items.filter(function (item) {

            const title = String(
                item.title || ""
            ).toLowerCase();

            const description = String(
                item.summary || item.description || ""
            ).toLowerCase();

            return title.includes(keyword) ||
                description.includes(keyword);

        });

    }

    // =====================================
    // MENAMPILKAN HASIL KONTEN
    // =====================================

    function renderContents() {

        const visibleItems = applySearch(allContents);

        contentList.replaceChildren();

        setCount(visibleItems.length);

        if (visibleItems.length === 0) {

            showMessage(
                searchInput.value.trim()
                    ? "Tidak ada konten yang cocok dengan kata pencarian."
                    : "Belum ada konten yang sesuai dengan penyaring tersebut."
            );

            return;

        }

        showMessage(
            "Menampilkan " + visibleItems.length + " konten."
        );

        visibleItems.forEach(function (item) {

            contentList.appendChild(
                createContentCard(item)
            );

        });

    }

    // =====================================
    // MEMUAT KONTEN
    // =====================================

    async function loadContents() {

        if (!supabase) {

            showMessage(
                "Koneksi Supabase tidak ditemukan. Periksa assets/js/supabase.js.",
                true
            );

            return;

        }

        showMessage("Memuat konten...");
        setCount(0);

        contentList.replaceChildren();

        allContents = [];

        try {

            const data = activeMenu === "materi"
                ? await loadMaterials()
                : await loadWorksheets();

            // Simpan seluruh data terlebih dahulu.
            // Pencarian diterapkan saat proses render.
            allContents = data;

            renderContents();

        } catch (error) {

            console.error(
                "Gagal memuat konten Mathick:",
                error
            );

            showMessage(
                "Gagal memuat konten: " + error.message,
                true
            );

        }

    }

    // =====================================
    // RESET FILTER
    // =====================================

    async function resetFilters() {

        levelFilter.value = "";
        domainFilter.value = "";
        topicFilter.value = "";
        subtopicFilter.value = "";
        searchInput.value = "";

        await renderTopics();

        await loadContents();

    }

    // =====================================
    // EVENT TAB MENU
    // =====================================

    materiTab.addEventListener("click", async function () {

        setActiveMenu("materi");

        searchInput.value = "";

        await loadContents();

    });

    worksheetTab.addEventListener("click", async function () {

        setActiveMenu("lembar-kerja");

        searchInput.value = "";

        await loadContents();

    });

    // =====================================
    // EVENT FILTER JENJANG
    // =====================================

    levelFilter.addEventListener("change", async function () {

        // Pilihan topik dan subtopik direset
        // karena daftar topik bergantung pada jenjang.
        topicFilter.value = "";
        subtopicFilter.value = "";

        searchInput.value = "";

        try {

            await renderTopics();
            await loadContents();

        } catch (error) {

            console.error(error);
            showMessage(error.message, true);

        }

    });

    // =====================================
    // EVENT FILTER BIDANG MATEMATIKA
    // =====================================

    domainFilter.addEventListener("change", async function () {

        topicFilter.value = "";
        subtopicFilter.value = "";

        searchInput.value = "";

        try {

            await renderTopics();
            await loadContents();

        } catch (error) {

            console.error(error);
            showMessage(error.message, true);

        }

    });

    // =====================================
    // EVENT FILTER TOPIK
    // =====================================

    topicFilter.addEventListener("change", async function () {

        subtopicFilter.value = "";

        searchInput.value = "";

        renderSubtopics();

        await loadContents();

    });

    // =====================================
    // EVENT FILTER SUBTOPIK
    // =====================================

    subtopicFilter.addEventListener("change", async function () {

        searchInput.value = "";

        await loadContents();

    });

    // =====================================
    // EVENT PENCARIAN
    // =====================================

    searchInput.addEventListener("input", function () {

        // Tidak perlu mengambil ulang data dari Supabase.
        // Pencarian dilakukan terhadap seluruh data yang sudah dimuat.
        renderContents();

    });

    // =====================================
    // EVENT RESET
    // =====================================

    $("resetFilter").addEventListener(
        "click",
        resetFilters
    );

    // =====================================
    // MENU LAIN YANG BELUM DIKEMBANGKAN
    // =====================================

    const supportedMenus = [
        "materi",
        "lembar-kerja"
    ];

    if (!supportedMenus.includes(activeMenu)) {

        explorePanel.hidden = true;
        comingSoon.hidden = false;

        $("comingSoonTitle").textContent =
            "Bagian ini sedang dipersiapkan";

        $("comingSoonDescription").textContent =
            "Menu ini akan dikembangkan pada tahap berikutnya di Mathick.";

        return;

    }

    // =====================================
    // INISIALISASI HALAMAN
    // =====================================

    try {

        if (!supabase) {
            throw new Error(
                "Koneksi Supabase tidak ditemukan. Periksa assets/js/supabase.js."
            );
        }

        // Atur tab aktif tanpa memuat konten dahulu.
        setActiveMenu(activeMenu);

        // Muat seluruh kategori.
        await loadCategories();

        // Atur pilihan topik berdasarkan jenjang awal.
        await renderTopics();

        // Muat konten satu kali setelah kategori siap.
        await loadContents();

    } catch (error) {

        console.error(
            "Gagal menginisialisasi halaman Jelajahi Mathick:",
            error
        );

        showMessage(
            "Gagal menyiapkan halaman: " + error.message,
            true
        );

    }

});

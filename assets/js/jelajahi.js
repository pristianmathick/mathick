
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

    let allowedTopicIds = null;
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

        materiTab.setAttribute("aria-selected", String(menu === "materi"));
        worksheetTab.setAttribute("aria-selected", String(menu === "lembar-kerja"));

        $("pageTitle").textContent = menuTitles[menu].title;
        $("pageDescription").textContent = menuTitles[menu].description;
        $("resultTitle").textContent = menuTitles[menu].result;

        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set("menu", menu);
        window.history.replaceState({}, "", newUrl);

        loadContents();
    }

    // =====================================
    // MEMUAT KATEGORI
    // =====================================

    async function loadCategories() {

        const requests = await Promise.all([

            supabase.from("education_levels")
                .select("id, name, slug, sort_order")
                .order("sort_order", { ascending: true }),

            supabase.from("domains")
                .select("id, name, sort_order")
                .order("sort_order", { ascending: true }),

            supabase.from("topics")
                .select("id, name, domain_id, sort_order")
                .order("sort_order", { ascending: true }),

            supabase.from("subtopics")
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
                    "Gagal memuat " + tableNames[index] +
                    ": " + result.error.message
                );
            }
        });

        levels = requests[0].data || [];
        domains = requests[1].data || [];
        topics = requests[2].data || [];
        subtopics = requests[3].data || [];

        levels.forEach(level => {
            createOption(levelFilter, level.id, level.name);
        });

        domains.forEach(domain => {
            createOption(domainFilter, domain.id, domain.name);
        });

    }

    // =====================================
    // FILTER TOPIK DAN SUBTOPIK
    // =====================================

    async function updateAllowedTopics() {

        allowedTopicIds = null;

        if (levelFilter.value) {

            const { data, error } = await supabase
                .from("topic_levels")
                .select("topic_id")
                .eq("education_level_id", levelFilter.value);

            if (error) throw error;

            allowedTopicIds = (data || []).map(item => item.topic_id);

        }

        renderTopics();
    }

    function renderTopics() {

        resetSelect(topicFilter, "Semua Topik");
        resetSelect(subtopicFilter, "Semua Subtopik");

        const selectedDomain = domainFilter.value;

        let filteredTopics = topics.filter(function (topic) {

            const matchesDomain =
                !selectedDomain || topic.domain_id === selectedDomain;

            const matchesLevel =
                allowedTopicIds === null ||
                allowedTopicIds.includes(topic.id);

            return matchesDomain && matchesLevel;

        });

        filteredTopics.forEach(topic => {
            createOption(topicFilter, topic.id, topic.name);
        });

        topicFilter.disabled = filteredTopics.length === 0;
        subtopicFilter.disabled = true;
    }

    function renderSubtopics() {

        resetSelect(subtopicFilter, "Semua Subtopik");

        const selectedTopic = topicFilter.value;

        const filteredSubtopics = subtopics.filter(
            item => item.topic_id === selectedTopic
        );

        filteredSubtopics.forEach(item => {
            createOption(subtopicFilter, item.id, item.name);
        });

        subtopicFilter.disabled = filteredSubtopics.length === 0;
    }

    // =====================================
    // MENGAMBIL ID RELASI
    // =====================================

    async function getRelatedIds(table, idColumn, levelColumn) {

        let query = supabase
            .from(table)
            .select(idColumn);

        if (levelFilter.value && levelColumn) {

            const { data: levelRows, error: levelError } = await supabase
                .from(levelColumn.table)
                .select(levelColumn.column)
                .eq("education_level_id", levelFilter.value);

            if (levelError) throw levelError;

            const levelIds = (levelRows || []).map(
                item => item[levelColumn.column]
            );

            if (levelIds.length === 0) return [];

            query = query.in(idColumn, levelIds);
        }

        if (subtopicFilter.value) {

            const { data, error } = await supabase
                .from(table)
                .select(idColumn)
                .eq("subtopic_id", subtopicFilter.value);

            if (error) throw error;

            const subtopicIds = (data || []).map(
                item => item[idColumn]
            );

            if (levelFilter.value && levelColumn) {

                const { data: levelRows, error: levelError } = await supabase
                    .from(levelColumn.table)
                    .select(levelColumn.column)
                    .eq("education_level_id", levelFilter.value);

                if (levelError) throw levelError;

                const levelIds = (levelRows || []).map(
                    item => item[levelColumn.column]
                );

                return subtopicIds.filter(id => levelIds.includes(id));
            }

            return subtopicIds;
        }

        const { data, error } = await query;

        if (error) throw error;

        return (data || []).map(item => item[idColumn]);
    }

    // =====================================
    // MEMUAT MATERI
    // =====================================

    async function loadMaterials() {

        let materialIds = null;

        if (levelFilter.value) {

            const { data, error } = await supabase
                .from("material_levels")
                .select("material_id")
                .eq("education_level_id", levelFilter.value);

            if (error) throw error;

            materialIds = (data || []).map(item => item.material_id);
        }

        if (subtopicFilter.value) {

            const { data, error } = await supabase
                .from("material_subtopics")
                .select("material_id")
                .eq("subtopic_id", subtopicFilter.value);

            if (error) throw error;

            const subtopicIds = (data || []).map(item => item.material_id);

            materialIds = materialIds === null
                ? subtopicIds
                : materialIds.filter(id => subtopicIds.includes(id));
        }

        let query = supabase
            .from("materials")
            .select("id, title, slug, summary, cover_image_path, created_at")
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (materialIds !== null) {

            if (materialIds.length === 0) return [];

            query = query.in("id", materialIds);
        }

        const { data, error } = await query;

        if (error) throw error;

        return data || [];
    }

    // =====================================
    // MEMUAT LEMBAR KERJA
    // =====================================

    async function loadWorksheets() {

        let worksheetIds = null;

        if (levelFilter.value) {

            const { data, error } = await supabase
                .from("worksheet_levels")
                .select("worksheet_id")
                .eq("education_level_id", levelFilter.value);

            if (error) throw error;

            worksheetIds = (data || []).map(item => item.worksheet_id);
        }

        if (subtopicFilter.value) {

            const { data, error } = await supabase
                .from("worksheet_subtopics")
                .select("worksheet_id")
                .eq("subtopic_id", subtopicFilter.value);

            if (error) throw error;

            const subtopicIds = (data || []).map(item => item.worksheet_id);

            worksheetIds = worksheetIds === null
                ? subtopicIds
                : worksheetIds.filter(id => subtopicIds.includes(id));
        }

        let query = supabase
            .from("worksheets")
            .select("id, title, slug, description, instructions, content_type, resource_url, cover_image_path, created_at")
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (worksheetIds !== null) {

            if (worksheetIds.length === 0) return [];

            query = query.in("id", worksheetIds);
        }

        const { data, error } = await query;

        if (error) throw error;

        return data || [];
    }

    // =====================================
    // MENAMPILKAN KARTU KONTEN
    // =====================================

    function createContentCard(item) {

        const card = document.createElement("article");
        card.className = "content-card";

        const title = document.createElement("h3");
        title.textContent = escapeText(item.title) || "Tanpa Judul";

        const description = document.createElement("p");

        description.textContent = activeMenu === "materi"
            ? escapeText(item.summary) || "Materi pembelajaran matematika."
            : escapeText(item.description) || "Lembar Kerja matematika.";

        const meta = document.createElement("div");
        meta.className = "content-meta";

        if (levelFilter.value) {
            const selectedLevel = levels.find(
                item => item.id === levelFilter.value
            );

            if (selectedLevel) {
                const tag = document.createElement("span");
                tag.textContent = selectedLevel.name;
                meta.appendChild(tag);
            }
        }

        if (activeMenu === "lembar-kerja") {
            const typeTag = document.createElement("span");
            typeTag.textContent = item.content_type === "interactive"
                ? "Interaktif"
                : "PDF";
            meta.appendChild(typeTag);
        }

        const link = document.createElement("a");
        link.className = "content-link";

        if (activeMenu === "materi") {
            const detailUrl = new URL("materi.html", window.location.href);
            detailUrl.searchParams.set("material", item.id);

            if (levelFilter.value) {
                detailUrl.searchParams.set("level", levelFilter.value);
            }

            if (subtopicFilter.value) {
                detailUrl.searchParams.set("subtopic", subtopicFilter.value);
            }

            link.href = detailUrl.toString();
            link.textContent = "Baca Materi →";

        } else {

            link.href = item.resource_url || "#";
            link.textContent = item.content_type === "interactive"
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

        card.append(title, description, meta, link);

        return card;
    }

    // =====================================
    // FILTER PENCARIAN
    // =====================================

    function applySearch(items) {

        const keyword = searchInput.value.trim().toLowerCase();

        if (!keyword) return items;

        return items.filter(item => {

            const title = String(item.title || "").toLowerCase();

            const description = String(
                item.summary || item.description || ""
            ).toLowerCase();

            return title.includes(keyword) ||
                description.includes(keyword);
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

        try {

            const data = activeMenu === "materi"
                ? await loadMaterials()
                : await loadWorksheets();

            allContents = applySearch(data);

            setCount(allContents.length);

            if (allContents.length === 0) {
                showMessage(
                    "Belum ada konten yang sesuai dengan penyaring tersebut."
                );
                return;
            }

            showMessage(
                "Menampilkan " + allContents.length + " konten."
            );

            allContents.forEach(item => {
                contentList.appendChild(createContentCard(item));
            });

        } catch (error) {

            console.error("Gagal memuat konten Mathick:", error);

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

        allowedTopicIds = null;

        renderTopics();

        await loadContents();
    }

    // =====================================
    // EVENT
    // =====================================

    materiTab.addEventListener("click", function () {
        setActiveMenu("materi");
    });

    worksheetTab.addEventListener("click", function () {
        setActiveMenu("lembar-kerja");
    });

    levelFilter.addEventListener("change", async function () {

        try {
            await updateAllowedTopics();
            await loadContents();
        } catch (error) {
            showMessage(error.message, true);
        }
    });

    domainFilter.addEventListener("change", async function () {
        renderTopics();
        await loadContents();
    });

    topicFilter.addEventListener("change", function () {
        renderSubtopics();
        loadContents();
    });

    subtopicFilter.addEventListener("change", loadContents);

    searchInput.addEventListener("input", function () {
        const filtered = applySearch(
            activeMenu === "materi"
                ? allContents
                : allContents
        );

        contentList.replaceChildren();

        const visibleItems = filtered;

        setCount(visibleItems.length);

        if (visibleItems.length === 0) {
            showMessage("Tidak ada konten yang cocok dengan kata pencarian.");
            return;
        }

        showMessage("Menampilkan " + visibleItems.length + " konten.");

        visibleItems.forEach(item => {
            contentList.appendChild(createContentCard(item));
        });
    });

    $("resetFilter").addEventListener("click", resetFilters);

    // =====================================
    // MENU LAIN YANG BELUM DIKEMBANGKAN
    // =====================================

    const supportedMenus = ["materi", "lembar-kerja"];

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
    // INISIALISASI
    // =====================================

    try {

        setActiveMenu(activeMenu);

        await loadCategories();
        await updateAllowedTopics();
        await loadContents();

    } catch (error) {

        console.error(error);

        showMessage(
            "Gagal menyiapkan halaman: " + error.message,
            true
        );
    }

});

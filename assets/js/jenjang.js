document.addEventListener("DOMContentLoaded", async function () {

    const supabase = window.mathickSupabase;
    const $ = id => document.getElementById(id);

    const domainSection = $("domainSection");
    const topicSection = $("topicSection");

    const domainList = $("domainList");
    const topicList = $("topicList");

    const navigation = $("navigation");
    const backButton = $("backButton");

    let educationLevel = null;
    let currentView = "domain";

    let selectedDomain = null;
    let selectedTopic = null;

    let subtopicSection = null;

    // =====================================
    // MENGENALI JENJANG DARI NAMA HALAMAN
    // =====================================

    function getCurrentLevelSlug() {

        const filename = window.location.pathname
            .split("/")
            .pop()
            .toLowerCase();

        const slug = filename.replace(/\.html$/, "");

        const allowedSlugs = [
            "sd",
            "smp",
            "sma",
            "umum"
        ];

        return allowedSlugs.includes(slug)
            ? slug
            : null;
    }

    // =====================================
    // MEMBUAT ELEMEN HTML
    // =====================================

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    // =====================================
    // MENAMPILKAN PESAN
    // =====================================

    function showMessage(container, message, isError = false) {

        const element = createElement(
            "div",
            isError
                ? "status-message error"
                : "status-message",
            message
        );

        container.replaceChildren(element);
    }

    // =====================================
    // MEMBUAT KARTU YANG DAPAT DIKLIK
    // =====================================

    function createClickableCard(
        className,
        titleText,
        descriptionText,
        actionText,
        callback
    ) {

        const article = createElement(
            "article",
            className
        );

        article.tabIndex = 0;
        article.setAttribute("role", "button");

        const title = createElement(
            "h3",
            "",
            titleText
        );

        const description = createElement(
            "p",
            "",
            descriptionText ||
            "Pelajari materi ini secara bertahap."
        );

        const action = createElement(
            "span",
            "card-arrow",
            actionText
        );

        article.append(
            title,
            description,
            action
        );

        article.addEventListener(
            "click",
            callback
        );

        article.addEventListener(
            "keydown",
            function (event) {

                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {

                    event.preventDefault();

                    callback();
                }
            }
        );

        return article;
    }

    // =====================================
    // MENYIAPKAN BAGIAN SUBTOPIK
    // =====================================

    function createAdditionalSections() {

        const container = topicSection.parentElement;

        subtopicSection = createElement("section");

        subtopicSection.hidden = true;

        subtopicSection.id = "subtopicSection";

        container.appendChild(subtopicSection);
    }

    // =====================================
    // MENAMBAHKAN JUDUL BAGIAN
    // =====================================

    function createSectionHeading(
        section,
        eyebrow,
        title,
        description
    ) {

        const heading = createElement(
            "div",
            "section-heading"
        );

        if (eyebrow) {

            heading.appendChild(
                createElement(
                    "p",
                    "eyebrow",
                    eyebrow
                )
            );
        }

        heading.appendChild(
            createElement(
                "h2",
                "",
                title
            )
        );

        heading.appendChild(
            createElement(
                "p",
                "",
                description
            )
        );

        section.replaceChildren(heading);

        return heading;
    }

    // =====================================
    // MENGATUR TAMPILAN DAN TOMBOL KEMBALI
    // =====================================

    function showView(view) {

        currentView = view;

        domainSection.hidden = view !== "domain";
        topicSection.hidden = view !== "topic";
        subtopicSection.hidden = view !== "subtopic";

        navigation.hidden = view === "domain";

        const backLabels = {
            topic: "← Kembali ke Bidang Matematika",
            subtopic: "← Kembali ke Topik"
        };

        if (backLabels[view]) {

            backButton.textContent = backLabels[view];
        }

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    // =====================================
    // MEMUAT DATA JENJANG
    // =====================================

    async function loadEducationLevel() {

        const slug = getCurrentLevelSlug();

        if (!slug) {

            throw new Error(
                "Halaman jenjang tidak dikenali. Pastikan nama file adalah sd.html, smp.html, sma.html, atau umum.html."
            );
        }

        const { data, error } = await supabase
            .from("education_levels")
            .select("id, name, slug")
            .eq("slug", slug)
            .maybeSingle();

        if (error) {

            console.error(error);

            throw new Error(
                "Data jenjang gagal dimuat dari Supabase."
            );
        }

        if (!data) {

            throw new Error(
                "Data jenjang " +
                slug.toUpperCase() +
                " belum ditemukan di Supabase."
            );
        }

        educationLevel = data;
    }

    // =====================================
    // MEMUAT BIDANG MATEMATIKA
    // =====================================

    async function loadDomains() {

        showMessage(
            domainList,
            "Memuat bidang matematika..."
        );

        // Mengambil topik yang ditetapkan
        // untuk jenjang pada halaman ini.

        const {
            data: topicRelations,
            error: relationError
        } = await supabase
            .from("topic_levels")
            .select("topic_id")
            .eq(
                "education_level_id",
                educationLevel.id
            );

        if (relationError) {

            console.error(
                "Gagal memuat relasi topik dan jenjang:",
                relationError
            );

            showMessage(
                domainList,
                "Data bidang berdasarkan jenjang gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        const topicIds = [
            ...new Set(
                (topicRelations || [])
                    .map(item => item.topic_id)
                    .filter(Boolean)
            )
        ];

        if (topicIds.length === 0) {

            renderDomains([]);

            return;
        }

        // Mencari bidang yang memiliki topik
        // pada jenjang yang sedang dibuka.

        const {
            data: topicData,
            error: topicError
        } = await supabase
            .from("topics")
            .select("domain_id")
            .in("id", topicIds);

        if (topicError) {

            console.error(
                "Gagal memuat bidang dari daftar topik:",
                topicError
            );

            showMessage(
                domainList,
                "Daftar bidang matematika gagal disaring berdasarkan jenjang.",
                true
            );

            return;
        }

        const domainIds = [
            ...new Set(
                (topicData || [])
                    .map(item => item.domain_id)
                    .filter(Boolean)
            )
        ];

        if (domainIds.length === 0) {

            renderDomains([]);

            return;
        }

        const {
            data: domains,
            error: domainError
        } = await supabase
            .from("domains")
            .select(
                "id, name, description, sort_order"
            )
            .in("id", domainIds)
            .order(
                "sort_order",
                { ascending: true }
            )
            .order(
                "name",
                { ascending: true }
            );

        if (domainError) {

            console.error(
                "Gagal memuat bidang matematika:",
                domainError
            );

            showMessage(
                domainList,
                "Bidang matematika gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        renderDomains(domains || []);
    }

    // =====================================
    // MENAMPILKAN BIDANG MATEMATIKA
    // =====================================

    function renderDomains(domains) {

        domainList.replaceChildren();

        if (domains.length === 0) {

            showMessage(
                domainList,
                "Belum ada bidang matematika yang tersedia."
            );

            return;
        }

        domains.forEach(function (domain) {

            const card = createClickableCard(
                "domain-card",
                domain.name,
                domain.description ||
                "Jelajahi topik dalam bidang ini.",
                "Lihat Topik →",
                function () {

                    selectedDomain = domain;

                    loadTopics(domain);
                }
            );

            domainList.appendChild(card);
        });
    }

    // =====================================
    // MEMUAT TOPIK BERDASARKAN BIDANG
    // DAN JENJANG
    // =====================================

    async function loadTopics(domain) {

        selectedDomain = domain;

        showView("topic");

        $("selectedDomainName").textContent =
            domain.name;

        showMessage(
            topicList,
            "Memuat topik pembelajaran..."
        );

        const {
            data: topicRelations,
            error: relationError
        } = await supabase
            .from("topic_levels")
            .select("topic_id")
            .eq(
                "education_level_id",
                educationLevel.id
            );

        if (relationError) {

            console.error(relationError);

            showMessage(
                topicList,
                "Data topik berdasarkan jenjang gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        const topicIds = [
            ...new Set(
                (topicRelations || [])
                    .map(item => item.topic_id)
                    .filter(Boolean)
            )
        ];

        if (topicIds.length === 0) {

            showMessage(
                topicList,
                "Belum ada topik pembelajaran yang ditetapkan untuk jenjang " +
                educationLevel.name +
                "."
            );

            return;
        }

        const {
            data,
            error
        } = await supabase
            .from("topics")
            .select(
                "id, domain_id, name, slug, description, sort_order"
            )
            .eq("domain_id", domain.id)
            .in("id", topicIds)
            .order(
                "sort_order",
                { ascending: true }
            )
            .order(
                "name",
                { ascending: true }
            );

        if (error) {

            console.error(error);

            showMessage(
                topicList,
                "Topik gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        renderTopics(data || []);
    }

    // =====================================
    // MENAMPILKAN TOPIK
    // =====================================

    function renderTopics(topics) {

        topicList.replaceChildren();

        if (topics.length === 0) {

            showMessage(
                topicList,
                "Belum ada topik untuk bidang " +
                selectedDomain.name +
                " pada jenjang " +
                educationLevel.name +
                "."
            );

            return;
        }

        topics.forEach(function (topic) {

            const card = createClickableCard(
                "topic-card",
                topic.name,
                topic.description ||
                "Pelajari topik ini secara bertahap.",
                "Lihat Subtopik →",
                function () {

                    selectedTopic = topic;

                    loadSubtopics(topic);
                }
            );

            topicList.appendChild(card);
        });
    }

    // =====================================
    // MEMUAT SUBTOPIK BERDASARKAN TOPIK
    // =====================================

    async function loadSubtopics(topic) {

        selectedTopic = topic;

        showView("subtopic");

        createSectionHeading(
            subtopicSection,
            "TOPIK PEMBELAJARAN",
            topic.name,
            "Pilih subtopik yang ingin dipelajari."
        );

        const subtopicList = createElement(
            "div",
            "topic-list"
        );

        subtopicSection.appendChild(subtopicList);

        showMessage(
            subtopicList,
            "Memuat subtopik..."
        );

        const {
            data,
            error
        } = await supabase
            .from("subtopics")
            .select(
                "id, topic_id, name, slug, description, sort_order"
            )
            .eq("topic_id", topic.id)
            .order(
                "sort_order",
                { ascending: true }
            )
            .order(
                "name",
                { ascending: true }
            );

        if (error) {

            console.error(error);

            showMessage(
                subtopicList,
                "Subtopik gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        renderSubtopics(
            data || [],
            subtopicList
        );
    }

    // =====================================
    // MENAMPILKAN SUBTOPIK
    // =====================================

    function renderSubtopics(subtopics, container) {

        container.replaceChildren();

        if (subtopics.length === 0) {

            showMessage(
                container,
                "Belum ada subtopik untuk topik ini."
            );

            return;
        }

        subtopics.forEach(function (subtopic) {

            const card = createClickableCard(
                "subtopic-card",
                subtopic.name,
                subtopic.description ||
                "Pelajari materi dalam subtopik ini.",
                "Lihat Materi →",
                function () {

                    // Halaman jenjang tidak lagi menampilkan
                    // daftar dan isi materi secara langsung.
                    // Semua materi dibuka melalui materi.html.

                    const url = new URL(
                        "materi.html",
                        window.location.href
                    );

                    url.searchParams.set(
                        "level",
                        educationLevel.id
                    );

                    url.searchParams.set(
                        "subtopic",
                        subtopic.id
                    );

                    window.location.href = url.toString();
                }
            );

            container.appendChild(card);
        });
    }

    // =====================================
    // TOMBOL KEMBALI
    // =====================================

    backButton.addEventListener(
        "click",
        function () {

            if (currentView === "subtopic") {

                loadTopics(selectedDomain);

            } else if (currentView === "topic") {

                showView("domain");
            }
        }
    );

    // =====================================
    // TAMBAHAN TAMPILAN KARTU
    // =====================================

    function addCardStyles() {

        const style = document.createElement("style");

        style.textContent = `

            .subtopic-card,
            .topic-card,
            .domain-card {
                cursor: pointer;
                transition:
                    transform .2s ease,
                    box-shadow .2s ease;
            }

            .subtopic-card:hover,
            .topic-card:hover,
            .domain-card:hover {
                transform: translateY(-3px);
                box-shadow:
                    0 8px 24px rgba(7, 52, 119, .12);
            }

            .subtopic-card:focus-visible,
            .topic-card:focus-visible,
            .domain-card:focus-visible {
                outline: 3px solid #C95A00;
                outline-offset: 3px;
            }

        `;

        document.head.appendChild(style);
    }

    // =====================================
    // MULAI APLIKASI
    // =====================================

    async function init() {

        if (!supabase) {

            showMessage(
                domainList,
                "Koneksi ke Supabase belum tersedia. Periksa konfigurasi Mathick.",
                true
            );

            return;
        }

        try {

            addCardStyles();

            createAdditionalSections();

            showMessage(
                domainList,
                "Memeriksa jenjang pembelajaran..."
            );

            await loadEducationLevel();

            await loadDomains();

        } catch (error) {

            console.error(error);

            showMessage(
                domainList,
                error.message ||
                "Mathick gagal dimuat. Silakan coba kembali.",
                true
            );
        }
    }

    await init();

});

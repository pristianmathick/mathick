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
    let selectedSubtopic = null;

    let materialSection;
    let subtopicSection;
    let materialDetailSection;

    // =====================================
    // MEMUAT PUSTAKA EKSTERNAL
    // =====================================

    function loadScript(src, globalCheck) {
        return new Promise(function (resolve, reject) {
            // Jika pustaka sudah tersedia, tidak perlu dimuat ulang.
            if (typeof globalCheck === "function" && globalCheck()) {
                resolve();
                return;
            }

            const existing = Array.from(document.scripts)
                .find(script => script.src === src);

            if (existing) {
                if (existing.dataset.loaded === "true") {
                    resolve();
                    return;
                }

                // Jika script sudah selesai dimuat tetapi penanda
                // data-loaded belum tersedia, periksa kembali global.
                if (typeof globalCheck === "function" && globalCheck()) {
                    existing.dataset.loaded = "true";
                    resolve();
                    return;
                }

                existing.addEventListener("load", function () {
                    existing.dataset.loaded = "true";
                    resolve();
                }, { once: true });

                existing.addEventListener("error", function () {
                    reject(
                        new Error("Pustaka gagal dimuat: " + src)
                    );
                }, { once: true });

                return;
            }

            const script = document.createElement("script");

            script.src = src;
            script.async = true;
            script.dataset.loading = "true";

            script.onload = function () {
                script.dataset.loaded = "true";
                script.dataset.loading = "false";
                resolve();
            };

            script.onerror = function () {
                script.dataset.loading = "false";

                reject(
                    new Error("Pustaka gagal dimuat: " + src)
                );
            };

            document.head.appendChild(script);
        });
    }

    // =====================================
    // KONFIGURASI DAN PEMUATAN MATHJAX
    // =====================================

    async function loadContentLibraries() {
        // 1. Memuat DOMPurify untuk keamanan konten HTML.
        await loadScript(
            "https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js",
            () => Boolean(window.DOMPurify)
        );

        if (!window.DOMPurify) {
            throw new Error(
                "Pustaka pengaman konten tidak tersedia."
            );
        }

        // 2. Menyiapkan konfigurasi MathJax SEBELUM pustaka dimuat.
        // MathJax menggunakan konfigurasi ini saat pertama kali dijalankan.
        if (!window.MathJax || !window.MathJax.startup ||
            !window.MathJax.startup.document) {

            const previousConfig = window.MathJax || {};

            window.MathJax = {
                ...previousConfig,

                tex: {
                    ...(previousConfig.tex || {}),

                    // Rumus di dalam paragraf.
                    inlineMath: [
                        ["\\(", "\\)"]
                    ],

                    // Rumus pada baris tersendiri.
                    displayMath: [
                        ["\\[", "\\]"]
                    ],

                    processEscapes: true
                },

                options: {
                    ...(previousConfig.options || {}),

                    skipHtmlTags: [
                        "script",
                        "noscript",
                        "style",
                        "textarea",
                        "pre",
                        "code"
                    ]
                },

                startup: {
                    ...(previousConfig.startup || {}),
                    typeset: false
                }
            };
        }

        // 3. Memuat MathJax.
        await loadScript(
            "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js",
            () => Boolean(
                window.MathJax &&
                window.MathJax.startup &&
                window.MathJax.startup.document
            )
        );

        // 4. Memastikan MathJax benar-benar selesai melakukan startup.
        if (
            !window.MathJax ||
            !window.MathJax.startup ||
            !window.MathJax.typesetPromise
        ) {
            throw new Error(
                "MathJax tidak berhasil diinisialisasi."
            );
        }

        try {
            await window.MathJax.startup.promise;
        } catch (error) {
            console.error("MathJax startup gagal:", error);

            throw new Error(
                "MathJax gagal disiapkan untuk menampilkan rumus."
            );
        }

        console.log("DOMPurify dan MathJax berhasil dimuat.");
    }

    // =====================================
    // MEMPROSES RUMUS MATEMATIKA
    // =====================================

    async function renderMath(content) {
        if (!content) return;

        if (
            !window.MathJax ||
            typeof window.MathJax.typesetPromise !== "function"
        ) {
            console.error("MathJax belum siap digunakan.");
            return;
        }

        try {
            // Membersihkan catatan pemrosesan sebelumnya
            // jika elemen pernah diproses oleh MathJax.
            if (typeof window.MathJax.typesetClear === "function") {
                window.MathJax.typesetClear([content]);
            }

            // Menunggu MathJax memproses seluruh rumus
            // di dalam elemen materi.
            await window.MathJax.typesetPromise([content]);

        } catch (error) {
            console.error(
                "Rumus matematika gagal dirender:",
                error
            );
        }
    }

    // =====================================
    // MENGENALI JENJANG DARI NAMA HALAMAN
    // =====================================

    function getCurrentLevelSlug() {
        const filename = window.location.pathname
            .split("/")
            .pop()
            .toLowerCase();

        const slug = filename.replace(/\.html$/, "");
        const allowedSlugs = ["sd", "smp", "sma", "umum"];

        return allowedSlugs.includes(slug) ? slug : null;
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
            isError ? "status-message error" : "status-message",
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
        const article = createElement("article", className);

        article.tabIndex = 0;
        article.setAttribute("role", "button");

        const title = createElement("h3", "", titleText);

        const description = createElement(
            "p",
            "",
            descriptionText || "Pelajari materi ini secara bertahap."
        );

        const action = createElement("span", "card-arrow", actionText);

        article.append(title, description, action);

        article.addEventListener("click", callback);

        article.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                callback();
            }
        });

        return article;
    }

    // =====================================
    // MENYIAPKAN BAGIAN HALAMAN TAMBAHAN
    // =====================================

    function createAdditionalSections() {
        const container = topicSection.parentElement;

        subtopicSection = createElement("section");
        subtopicSection.hidden = true;
        subtopicSection.id = "subtopicSection";

        materialSection = createElement("section");
        materialSection.hidden = true;
        materialSection.id = "materialSection";

        materialDetailSection = createElement("section");
        materialDetailSection.hidden = true;
        materialDetailSection.id = "materialDetailSection";

        container.append(
            subtopicSection,
            materialSection,
            materialDetailSection
        );
    }

    // =====================================
    // MENAMBAHKAN JUDUL BAGIAN
    // =====================================

    function createSectionHeading(section, eyebrow, title, description) {
        const heading = createElement("div", "section-heading");

        if (eyebrow) {
            heading.appendChild(
                createElement("p", "eyebrow", eyebrow)
            );
        }

        heading.appendChild(createElement("h2", "", title));
        heading.appendChild(createElement("p", "", description));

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
        materialSection.hidden = view !== "material";
        materialDetailSection.hidden = view !== "detail";

        navigation.hidden = view === "domain";

        const backLabels = {
            topic: "← Kembali ke Bidang Matematika",
            subtopic: "← Kembali ke Topik",
            material: "← Kembali ke Subtopik",
            detail: "← Kembali ke Materi"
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
                "Data jenjang " + slug.toUpperCase() +
                " belum ditemukan di Supabase."
            );
        }

        educationLevel = data;
    }

    // =====================================
    // MEMUAT BIDANG MATEMATIKA
    // =====================================

    async function loadDomains() {
        showMessage(domainList, "Memuat bidang matematika...");

        // Ambil topik yang ditetapkan untuk jenjang pada halaman ini.
        const { data: topicRelations, error: relationError } =
            await supabase
                .from("topic_levels")
                .select("topic_id")
                .eq("education_level_id", educationLevel.id);

        if (relationError) {
            console.error("Gagal memuat relasi topik dan jenjang:", relationError);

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

        // Cari bidang yang memiliki setidaknya satu topik pada jenjang ini.
        const { data: topicData, error: topicError } = await supabase
            .from("topics")
            .select("domain_id")
            .in("id", topicIds);

        if (topicError) {
            console.error("Gagal memuat bidang dari daftar topik:", topicError);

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

        const { data: domains, error: domainError } = await supabase
            .from("domains")
            .select("id, name, slug, description, sort_order")
            .in("id", domainIds)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (domainError) {
            console.error("Gagal memuat bidang matematika:", domainError);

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
                domain.description || "Jelajahi topik dalam bidang ini.",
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
    // MEMUAT TOPIK BERDASARKAN BIDANG DAN JENJANG
    // =====================================

    async function loadTopics(domain) {
        selectedDomain = domain;

        showView("topic");
        $("selectedDomainName").textContent = domain.name;

        showMessage(topicList, "Memuat topik pembelajaran...");

        const { data: topicRelations, error: relationError } =
            await supabase
                .from("topic_levels")
                .select("topic_id")
                .eq("education_level_id", educationLevel.id);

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
                educationLevel.name + "."
            );

            return;
        }

        const { data, error } = await supabase
            .from("topics")
            .select("id, domain_id, name, slug, description, sort_order")
            .eq("domain_id", domain.id)
            .in("id", topicIds)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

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
                educationLevel.name + "."
            );

            return;
        }

        topics.forEach(function (topic) {
            const card = createClickableCard(
                "topic-card",
                topic.name,
                topic.description || "Pelajari topik ini secara bertahap.",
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

        const subtopicList = createElement("div", "topic-list");
        subtopicSection.appendChild(subtopicList);

        showMessage(subtopicList, "Memuat subtopik...");

        const { data, error } = await supabase
            .from("subtopics")
            .select("id, topic_id, name, slug, description, sort_order")
            .eq("topic_id", topic.id)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) {
            console.error(error);

            showMessage(
                subtopicList,
                "Subtopik gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        renderSubtopics(data || [], subtopicList);
    }

    // =====================================
    // MENAMPILKAN SUBTOPIK
    // =====================================

    function renderSubtopics(subtopics, container) {
        container.replaceChildren();

        if (subtopics.length === 0) {
            showMessage(container, "Belum ada subtopik untuk topik ini.");
            return;
        }

        subtopics.forEach(function (subtopic) {
            const card = createClickableCard(
                "subtopic-card",
                subtopic.name,
                subtopic.description || "Pelajari materi dalam subtopik ini.",
                "Lihat Materi →",
                function () {
                    selectedSubtopic = subtopic;
                    loadMaterials(subtopic);
                }
            );

            container.appendChild(card);
        });
    }

    // =====================================
    // MENDAPATKAN ALAMAT GAMBAR
    // =====================================

    function getCoverImageUrl(path) {
        if (!path) return null;

        const value = path.trim();

        if (/^https?:\/\//i.test(value)) {
            return value;
        }

        const { data } = supabase.storage
            .from("mathick-public")
            .getPublicUrl(value);

        return data?.publicUrl || null;
    }

    // =====================================
    // MEMBUAT GAMBAR SAMPUL
    // =====================================

    function createCoverImage(path, title) {
        const url = getCoverImageUrl(path);

        if (!url) return null;

        const image = createElement("img", "material-cover");

        image.src = url;
        image.alt = "Sampul " + title;
        image.loading = "lazy";

        image.addEventListener("error", function () {
            image.remove();
        });

        return image;
    }

    // =====================================
    // MEMUAT MATERI BERDASARKAN SUBTOPIK DAN JENJANG
    // =====================================

    async function loadMaterials(subtopic) {
        selectedSubtopic = subtopic;

        showView("material");

        createSectionHeading(
            materialSection,
            "SUBTOPIK PEMBELAJARAN",
            subtopic.name,
            "Berikut materi pembelajaran yang tersedia untuk jenjang " +
            educationLevel.name + "."
        );

        const materialList = createElement("div", "topic-list");
        materialSection.appendChild(materialList);

        showMessage(materialList, "Memuat materi pembelajaran...");

        const { data: relations, error: relationError } = await supabase
            .from("material_subtopics")
            .select("material_id")
            .eq("subtopic_id", subtopic.id);

        if (relationError) {
            console.error(relationError);

            showMessage(
                materialList,
                "Hubungan materi dengan subtopik gagal dimuat.",
                true
            );

            return;
        }

        const materialIds = [
            ...new Set(
                (relations || [])
                    .map(item => item.material_id)
                    .filter(Boolean)
            )
        ];

        if (materialIds.length === 0) {
            showMessage(
                materialList,
                "Belum ada materi pembelajaran pada subtopik ini."
            );

            return;
        }

        const { data: levelRelations, error: levelError } = await supabase
            .from("material_levels")
            .select("material_id")
            .eq("education_level_id", educationLevel.id)
            .in("material_id", materialIds);

        if (levelError) {
            console.error(levelError);

            showMessage(
                materialList,
                "Data jenjang materi gagal dimuat.",
                true
            );

            return;
        }

        const allowedMaterialIds = [
            ...new Set(
                (levelRelations || [])
                    .map(item => item.material_id)
                    .filter(Boolean)
            )
        ];

        if (allowedMaterialIds.length === 0) {
            showMessage(
                materialList,
                "Belum ada materi yang tersedia untuk jenjang " +
                educationLevel.name + "."
            );

            return;
        }

        const { data: materials, error: materialError } = await supabase
            .from("materials")
            .select(
                "id, title, slug, summary, content, cover_image_path, is_published, created_at"
            )
            .in("id", allowedMaterialIds)
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (materialError) {
            console.error(materialError);

            showMessage(
                materialList,
                "Materi pembelajaran gagal dimuat.",
                true
            );

            return;
        }

        renderMaterials(materials || [], materialList);
    }

    // =====================================
    // MENAMPILKAN DAFTAR MATERI
    // =====================================

    function renderMaterials(materials, container) {
        container.replaceChildren();

        if (materials.length === 0) {
            showMessage(
                container,
                "Belum ada materi yang dipublikasikan untuk subtopik ini."
            );

            return;
        }

        materials.forEach(function (material) {
            const card = createClickableCard(
                "material-card",
                material.title,
                material.summary || "Buka materi untuk mulai belajar.",
                "Baca Materi →",
                function () {
                    showMaterialDetail(material);
                }
            );

            const cover = createCoverImage(
                material.cover_image_path,
                material.title
            );

            if (cover) {
                card.insertBefore(cover, card.firstChild);
            }

            container.appendChild(card);
        });
    }

    // =====================================
    // MENAMPILKAN ISI MATERI
    // =====================================

    async function showMaterialDetail(material) {
        showView("detail");

        materialDetailSection.replaceChildren();

        const wrapper = createElement("article", "material-detail");
        const heading = createElement("div", "section-heading");

        heading.appendChild(
            createElement("p", "eyebrow", "MATERI PEMBELAJARAN")
        );

        heading.appendChild(
            createElement("h2", "", material.title)
        );

        if (material.summary) {
            heading.appendChild(
                createElement("p", "", material.summary)
            );
        }

        wrapper.appendChild(heading);

        // Tombol untuk mencetak atau menyimpan materi sebagai PDF.
        const downloadButton = createElement(
            "button",
            "material-download-button",
            "Unduh Materi (PDF)"
        );
        downloadButton.type = "button";
        downloadButton.addEventListener("click", function () {
            window.print();
        });
        wrapper.appendChild(downloadButton);

        const cover = createCoverImage(
            material.cover_image_path,
            material.title
        );

        if (cover) {
            wrapper.appendChild(cover);
        }

        const content = createElement("div", "material-content");

        if (material.content) {
            // HTML dari editor Halaman Admin disaring terlebih dahulu
            // sebelum ditampilkan pada Halaman Utama.
            content.innerHTML = window.DOMPurify.sanitize(
                material.content,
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
        } else {
            content.textContent = "Konten materi ini belum tersedia.";
        }

        wrapper.appendChild(content);
        materialDetailSection.appendChild(wrapper);

        // Memastikan MathJax selesai memproses rumus
        // setelah konten materi masuk ke Halaman Utama.
        await renderMath(content);
    }

    // =====================================
    // TOMBOL KEMBALI
    // =====================================

    backButton.addEventListener("click", function () {
        if (currentView === "detail") {
            showView("material");
        } else if (currentView === "material") {
            loadSubtopics(selectedTopic);
        } else if (currentView === "subtopic") {
            loadTopics(selectedDomain);
        } else if (currentView === "topic") {
            showView("domain");
        }
    });

    // =====================================
    // TAMBAHAN TAMPILAN UNTUK MATERI
    // =====================================

    function addMaterialStyles() {
        const style = document.createElement("style");

        style.textContent = `
            .subtopic-card,
            .material-card {
                cursor: pointer;
                transition: transform .2s ease, box-shadow .2s ease;
            }

            .subtopic-card:hover,
            .material-card:hover {
                transform: translateY(-3px);
                box-shadow: 0 8px 24px rgba(7, 52, 119, .12);
            }

            .subtopic-card:focus-visible,
            .material-card:focus-visible,
            .topic-card:focus-visible,
            .domain-card:focus-visible {
                outline: 3px solid #C95A00;
                outline-offset: 3px;
            }

            .material-cover {
                display: block;
                width: 100%;
                max-height: 280px;
                object-fit: cover;
                border-radius: 12px;
                margin-bottom: 16px;
            }

            .material-detail {
                max-width: 850px;
                margin: 0 auto;
                background: #ffffff;
                padding: 25px;
                border-radius: 12px;
            }

            .material-download-button {
                display: inline-block;
                margin: 8px 0 18px;
                padding: 11px 18px;
                border: 0;
                border-radius: 8px;
                background: #073477;
                color: #ffffff;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
            }

            .material-download-button:hover {
                background: #05285C;
            }

            @media print {
                .site-header,
                .site-footer,
                .navigation,
                .material-download-button {
                    display: none !important;
                }

                body,
                main,
                .material-detail {
                    background: #ffffff !important;
                    color: #000000 !important;
                    box-shadow: none !important;
                    max-width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                }

                .material-content {
                    color: #000000 !important;
                }

                .material-content img {
                    max-width: 100% !important;
                }
            }

            .material-detail .material-cover {
                max-height: 420px;
                margin: 24px 0;
            }

            .material-content {
                color: #26364A;
                font-size: 16px;
                line-height: 1.9;
                overflow-wrap: anywhere;
                margin-top: 24px;
            }

            .material-content h1,
            .material-content h2,
            .material-content h3,
            .material-content h4 {
                color: #10243A;
                line-height: 1.4;
                margin: 1.4em 0 .6em;
            }

            .material-content p {
                margin: 0 0 1em;
            }

            .material-content ul,
            .material-content ol {
                padding-left: 28px;
                margin: 0 0 1em;
            }

            .material-content li {
                margin-bottom: .35em;
            }

            .material-content blockquote {
                border-left: 4px solid #64748b;
                margin: 20px 0;
                padding: 12px 18px;
                background: #f1f5f9;
                color: #475569;
            }

            .material-content img {
                max-width: 100%;
                height: auto;
                border-radius: 8px;
                display: block;
                margin: 18px auto;
            }

            .material-content figure {
                max-width: 100%;
                margin: 20px auto;
            }

            .material-content figcaption {
                text-align: center;
                font-size: 13px;
                color: #64748b;
                margin-top: 8px;
            }

            .material-content table {
                width: 100%;
                border-collapse: collapse;
                margin: 20px 0;
                overflow-x: auto;
                display: block;
            }

            .material-content th,
            .material-content td {
                border: 1px solid #cbd5e1;
                padding: 10px 12px;
                text-align: left;
            }

            .material-content th {
                background: #f1f5f9;
                font-weight: bold;
            }

            .material-content a {
                color: #0759a5;
                text-decoration: underline;
            }

            .material-content hr {
                border: 0;
                border-top: 1px solid #e2e8f0;
                margin: 24px 0;
            }

            .material-content .mathick-display {
                overflow-x: auto;
                padding: 8px 0;
            }

            .material-content mjx-container {
                max-width: 100%;
                overflow-x: auto;
                overflow-y: hidden;
            }

            @media (max-width: 600px) {
                .material-content {
                    font-size: 15px;
                    line-height: 1.8;
                }

                .material-detail {
                    padding: 18px;
                }

                .material-cover {
                    max-height: 220px;
                }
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
            addMaterialStyles();
            createAdditionalSections();

            showMessage(
                domainList,
                "Memeriksa jenjang pembelajaran..."
            );

            // Pustaka harus siap sebelum materi ditampilkan.
            await loadContentLibraries();

            await loadEducationLevel();
            await loadDomains();

        } catch (error) {
            console.error(error);

            showMessage(
                domainList,
                error.message || "Mathick gagal dimuat. Silakan coba kembali.",
                true
            );
        }
    }

    await init();
});

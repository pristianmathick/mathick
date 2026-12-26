
document.addEventListener("DOMContentLoaded", async function () {

    const supabase = window.mathickSupabase;

    const $ = id => document.getElementById(id);

    const domainSection = $("domainSection");
    const topicSection = $("topicSection");
    const domainList = $("domainList");
    const topicList = $("topicList");
    const navigation = $("navigation");
    const backButton = $("backButton");

    let domains = [];

    // MEMBUAT BAGIAN SUBTOPIK SECARA OTOMATIS
    const subtopicSection = document.createElement("section");
    subtopicSection.id = "subtopicSection";
    subtopicSection.hidden = true;

    const subtopicHeading = document.createElement("div");
    subtopicHeading.className = "section-heading";

    const subtopicEyebrow = document.createElement("p");
    subtopicEyebrow.className = "eyebrow";
    subtopicEyebrow.textContent = "TOPIK PEMBELAJARAN";

    const selectedTopicName = document.createElement("h2");
    selectedTopicName.id = "selectedTopicName";

    const subtopicDescription = document.createElement("p");
    subtopicDescription.textContent =
        "Pilih subtopik yang ingin dipelajari.";

    subtopicHeading.append(
        subtopicEyebrow,
        selectedTopicName,
        subtopicDescription
    );

    const subtopicList = document.createElement("div");
    subtopicList.id = "subtopicList";
    subtopicList.className = "topic-list";

    subtopicSection.append(subtopicHeading, subtopicList);

    topicSection.insertAdjacentElement(
        "afterend",
        subtopicSection
    );

    // MENAMPILKAN PESAN
    function showMessage(container, message, isError = false) {

        const element = document.createElement("div");

        element.className = isError
            ? "status-message error"
            : "status-message";

        element.textContent = message;

        container.replaceChildren(element);
    }

    // MEMBUAT KARTU
    function createCard(name, description, clickable = false) {

        const article = document.createElement("article");
        article.className = "topic-card";

        const title = document.createElement("h3");
        title.textContent = name;

        const detail = document.createElement("p");
        detail.textContent = description;

        article.append(title, detail);

        if (clickable) {

            article.style.cursor = "pointer";
            article.setAttribute("role", "button");
            article.setAttribute("tabindex", "0");

        }

        return article;
    }

    // MEMUAT BIDANG MATEMATIKA
    async function loadDomains() {

        if (!supabase) {

            showMessage(
                domainList,
                "Koneksi ke Supabase belum tersedia. Periksa konfigurasi koneksi Mathick.",
                true
            );

            return;
        }

        showMessage(domainList, "Memuat bidang matematika...");

        const { data, error } = await supabase
            .from("domains")
            .select("id, name, slug, description, sort_order")
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) {

            console.error("Gagal memuat bidang:", error);

            showMessage(
                domainList,
                "Bidang matematika gagal dimuat. Silakan coba beberapa saat lagi.",
                true
            );

            return;
        }

        domains = data || [];

        renderDomains();
    }

    // MENAMPILKAN BIDANG MATEMATIKA
    function renderDomains() {

        domainList.replaceChildren();

        if (domains.length === 0) {

            showMessage(
                domainList,
                "Belum ada bidang matematika yang tersedia."
            );

            return;
        }

        domains.forEach(function (domain) {

            const button = document.createElement("button");
            button.type = "button";
            button.className = "domain-card";

            const title = document.createElement("h3");
            title.textContent = domain.name;

            const description = document.createElement("p");

            description.textContent =
                domain.description ||
                "Jelajahi topik dalam bidang ini.";

            const arrow = document.createElement("span");
            arrow.className = "card-arrow";
            arrow.textContent = "Lihat Topik →";

            button.append(title, description, arrow);

            button.addEventListener("click", function () {

                loadTopics(domain);

            });

            domainList.appendChild(button);

        });
    }

    // MEMUAT TOPIK BERDASARKAN BIDANG
    async function loadTopics(domain) {

        domainSection.hidden = true;
        topicSection.hidden = false;
        subtopicSection.hidden = true;

        navigation.hidden = false;

        backButton.textContent =
            "← Kembali ke Bidang Matematika";

        $("selectedDomainName").textContent = domain.name;

        showMessage(topicList, "Memuat topik pembelajaran...");

        const { data, error } = await supabase
            .from("topics")
            .select("id, domain_id, name, slug, description, sort_order")
            .eq("domain_id", domain.id)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) {

            console.error("Gagal memuat topik:", error);

            showMessage(
                topicList,
                "Topik gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        renderTopics(data || []);
    }

    // MENAMPILKAN TOPIK
    function renderTopics(topics) {

        topicList.replaceChildren();

        if (topics.length === 0) {

            showMessage(
                topicList,
                "Belum ada topik untuk bidang matematika ini."
            );

            return;
        }

        topics.forEach(function (topic) {

            const article = createCard(
                topic.name,
                topic.description ||
                "Pelajari topik ini secara bertahap.",
                true
            );

            article.setAttribute(
                "aria-label",
                "Buka subtopik " + topic.name
            );

            article.addEventListener("click", function () {

                loadSubtopics(topic);

            });

            article.addEventListener("keydown", function (event) {

                if (event.key === "Enter" || event.key === " ") {

                    event.preventDefault();
                    loadSubtopics(topic);

                }

            });

            topicList.appendChild(article);

        });
    }

    // MEMUAT SUBTOPIK BERDASARKAN TOPIK
    async function loadSubtopics(topic) {

        topicSection.hidden = true;
        subtopicSection.hidden = false;

        backButton.textContent =
            "← Kembali ke Topik";

        selectedTopicName.textContent = topic.name;

        showMessage(
            subtopicList,
            "Memuat subtopik pembelajaran..."
        );

        const { data, error } = await supabase
            .from("subtopics")
            .select("id, topic_id, name, slug, description, sort_order")
            .eq("topic_id", topic.id)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) {

            console.error("Gagal memuat subtopik:", error);

            showMessage(
                subtopicList,
                "Subtopik gagal dimuat. Silakan coba kembali.",
                true
            );

            return;
        }

        renderSubtopics(data || []);
    }

    // MENAMPILKAN SUBTOPIK
    function renderSubtopics(subtopics) {

        subtopicList.replaceChildren();

        if (subtopics.length === 0) {

            showMessage(
                subtopicList,
                "Belum ada subtopik untuk topik ini."
            );

            return;
        }

        subtopics.forEach(function (subtopic) {

            const article = createCard(
                subtopic.name,
                subtopic.description ||
                "Pelajari subtopik ini secara bertahap."
            );

            subtopicList.appendChild(article);

        });
    }

    // NAVIGASI KEMBALI
    backButton.addEventListener("click", function () {

        // Jika sedang berada di halaman subtopik
        if (!subtopicSection.hidden) {

            subtopicSection.hidden = true;
            topicSection.hidden = false;

            backButton.textContent =
                "← Kembali ke Bidang Matematika";

            return;
        }

        // Jika sedang berada di halaman topik
        if (!topicSection.hidden) {

            topicSection.hidden = true;
            subtopicSection.hidden = true;

            domainSection.hidden = false;
            navigation.hidden = true;

        }

    });

    // MEMULAI APLIKASI
    await loadDomains();

});

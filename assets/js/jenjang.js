
document.addEventListener("DOMContentLoaded", async function () {

    const supabase = window.mathickSupabase;

    const $ = id => document.getElementById(id);

    const domainSection = $("domainSection");
    const topicSection = $("topicSection");
    const domainList = $("domainList");
    const topicList = $("topicList");
    const navigation = $("navigation");

    let domains = [];

    function showMessage(container, message, isError = false) {
        const element = document.createElement("div");

        element.className = isError
            ? "status-message error"
            : "status-message";

        element.textContent = message;

        container.replaceChildren(element);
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
            console.error(error);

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
                domain.description || "Jelajahi topik dalam bidang ini.";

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
        navigation.hidden = false;

        $("selectedDomainName").textContent = domain.name;

        showMessage(topicList, "Memuat topik pembelajaran...");

        const { data, error } = await supabase
            .from("topics")
            .select("id, domain_id, name, slug, description, sort_order")
            .eq("domain_id", domain.id)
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

            const article = document.createElement("article");
            article.className = "topic-card";

            const title = document.createElement("h3");
            title.textContent = topic.name;

            const description = document.createElement("p");
            description.textContent =
                topic.description || "Pelajari topik ini secara bertahap.";

            article.append(title, description);

            topicList.appendChild(article);
        });
    }

    // KEMBALI KE DAFTAR BIDANG
    $("backButton").addEventListener("click", function () {

        topicSection.hidden = true;
        domainSection.hidden = false;
        navigation.hidden = true;

    });

    // MULAI APLIKASI
    await loadDomains();

});

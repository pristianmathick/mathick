(function (global) {
    function escapeCsv(value) {
        const str = String(value ?? "");
        return '"' + str.replace(/"/g, '""') + '"';
    }

    function triggerDownload(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function getDateStamp() {
        return new Date().toISOString().slice(0, 10);
    }

    function downloadCsv(filename, headers, rows) {
        const headerLine = headers.map(escapeCsv).join(",");
        const bodyLines = rows.map(row => row.map(escapeCsv).join(","));
        triggerDownload(
            filename,
            "\uFEFF" + [headerLine, ...bodyLines].join("\n"),
            "text/csv;charset=utf-8;"
        );
    }

    function downloadJson(filename, payload) {
        triggerDownload(
            filename,
            JSON.stringify(payload, null, 2),
            "application/json;charset=utf-8;"
        );
    }

    /**
     * Membuka jendela cetak bersih khusus materi/LKPD (bisa Save as PDF).
     */
    function openPrintableSheet({ title, subtitle = "", meta = "", htmlBody = "" }) {
        const win = global.open("", "_blank", "noopener,noreferrer");
        if (!win) {
            global.print();
            return;
        }

        const safeTitle = String(title ?? "Dokumen Mathick");
        const safeSubtitle = String(subtitle ?? "");
        const safeMeta = String(meta ?? "");

        win.document.open();
        win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>${safeTitle.replace(/</g, "&lt;")}</title>
    <style>
        body { font-family: Arial, sans-serif; color: #10243A; margin: 32px; line-height: 1.6; }
        h1 { font-size: 22px; margin-bottom: 6px; }
        .sub { color: #475569; font-size: 14px; margin-bottom: 8px; }
        .meta { color: #64748b; font-size: 12px; border-bottom: 1px solid #cbd5e1; padding-bottom: 14px; margin-bottom: 20px; }
        .content img { max-width: 100%; height: auto; }
        @media print { body { margin: 16px; } }
    </style>
</head>
<body>
    <h1>${safeTitle.replace(/</g, "&lt;")}</h1>
    ${safeSubtitle ? `<p class="sub">${safeSubtitle.replace(/</g, "&lt;")}</p>` : ""}
    ${safeMeta ? `<div class="meta">${safeMeta.replace(/</g, "&lt;")}</div>` : ""}
    <div class="content">${htmlBody}</div>
    <script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`);
        win.document.close();
    }

    /**
     * Merender 1 tombol Unduh dengan ikon panah ke bawah & menu pilihan format.
     */
    function mountDownloadMenu(container, items = []) {
        if (!container) return;

        container.replaceChildren();
        container.classList.add("mathick-download-wrap");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mathick-download-btn";
        btn.setAttribute("aria-expanded", "false");
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>
            </svg>
            <span>Unduh</span>
        `;

        const menu = document.createElement("div");
        menu.className = "mathick-download-menu";
        menu.hidden = true;

        items.forEach(item => {
            const option = document.createElement("button");
            option.type = "button";
            option.className = "mathick-download-item";
            option.textContent = item.label;
            option.addEventListener("click", () => {
                menu.hidden = true;
                btn.setAttribute("aria-expanded", "false");
                if (typeof item.onClick === "function") {
                    item.onClick();
                }
            });
            menu.appendChild(option);
        });

        btn.addEventListener("click", event => {
            event.stopPropagation();
            const willOpen = menu.hidden;
            document.querySelectorAll(".mathick-download-menu").forEach(el => {
                el.hidden = true;
            });
            document.querySelectorAll(".mathick-download-btn").forEach(el => {
                el.setAttribute("aria-expanded", "false");
            });
            menu.hidden = !willOpen;
            btn.setAttribute("aria-expanded", String(willOpen));
        });

        document.addEventListener("click", () => {
            menu.hidden = true;
            btn.setAttribute("aria-expanded", "false");
        });

        container.append(btn, menu);
    }

    global.MathickExport = {
        getDateStamp,
        downloadCsv,
        downloadJson,
        openPrintableSheet,
        mountDownloadMenu,
        printPage: () => global.print()
    };
})(window);

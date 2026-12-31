/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: lazy-libs.js - Non-Blocking On-Demand Loader for Heavy Libraries & Feature Modules
 * ==============================================================================
 * Removes ~2.9 MB of synchronous blocking scripts/stylesheets:
 *  - External CDN libs: SheetJS, html2pdf, JSZip, PDF.js, FullCalendar, Frappe Gantt, Leaflet, PptxGenJS
 *  - Heavy on-demand feature modules (~470 KB): executive-pptx.js, pdf-report.js, drawing-parser.js,
 *    work-report.js, photo-zip-downloader.js
 * Transparent proxy stubs ensure every button/handler works seamlessly on first click + offline PWA warmup.
 */

(function () {
    'use strict';

    const LIB_URLS = {
        XLSX: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
        html2pdf: 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
        JSZip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
        pdfjsLib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        pdfjsWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
        leafletCss: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
        leafletJs: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
        ganttCss: 'https://cdnjs.cloudflare.com/ajax/libs/frappe-gantt/0.6.1/frappe-gantt.css',
        ganttJs: 'https://cdnjs.cloudflare.com/ajax/libs/frappe-gantt/0.6.1/frappe-gantt.min.js',
        fullCalendarCss: 'https://cdn.jsdelivr.net/npm/fullcalendar@5.11.3/main.min.css',
        fullCalendarJs: 'https://cdn.jsdelivr.net/npm/fullcalendar@5.11.3/main.min.js',
        pptxGenJs: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
        pptxGenJsFallback: 'https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
        PSCTM_DEFAULT_DATA: 'psctm-default-data.js?v=3',
        EXEC_PPTX_MODULE: 'executive-pptx.js?v=2',
        PDF_REPORT_MODULE: 'pdf-report.js?v=11',
        DRAWING_PARSER_MODULE: 'drawing-parser.js?v=7',
        WORK_REPORT_MODULE: 'work-report.js?v=9',
        PHOTO_ZIP_MODULE: 'photo-zip-downloader.js?v=5'
    };

    const pendingPromises = {};
    const pendingStylePromises = {};

    function loadExternalStylesheet(key, url) {
        if (pendingStylePromises[key]) return pendingStylePromises[key];
        const existing = document.querySelector(`link[data-lazy-style="${key}"], link[href="${url}"]`);
        if (existing) {
            pendingStylePromises[key] = Promise.resolve(true);
            return pendingStylePromises[key];
        }
        pendingStylePromises[key] = new Promise((resolve) => {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = url;
            link.dataset.lazyStyle = key;
            link.onload = () => resolve(true);
            link.onerror = () => {
                delete pendingStylePromises[key];
                resolve(false);
            };
            // Insert before custom stylesheets so app theme overrides continue winning CSS cascade
            const firstCustomCss = document.querySelector('link[href^="style.css"]');
            if (firstCustomCss && firstCustomCss.parentNode) {
                firstCustomCss.parentNode.insertBefore(link, firstCustomCss);
            } else {
                document.head.appendChild(link);
            }
        });
        return pendingStylePromises[key];
    }

    function loadExternalScript(key, globalCheckFn, url) {
        try {
            if (globalCheckFn()) return Promise.resolve(true);
        } catch (_) { }

        if (pendingPromises[key]) return pendingPromises[key];

        pendingPromises[key] = new Promise((resolve, reject) => {
            const existing = document.querySelector(`script[data-lazy-lib="${key}"]`);
            if (existing) {
                existing.addEventListener('load', () => resolve(true), { once: true });
                existing.addEventListener('error', () => {
                    delete pendingPromises[key];
                    reject(new Error(`ไม่สามารถโหลดโมดูล ${key} ได้ กรุณาตรวจสอบอินเทอร์เน็ต`));
                }, { once: true });
                return;
            }

            const script = document.createElement('script');
            script.src = url;
            script.async = true;
            script.dataset.lazyLib = key;
            script.onload = () => resolve(true);
            script.onerror = () => {
                script.remove();
                delete pendingPromises[key];
                reject(new Error(`ไม่สามารถโหลดโมดูล ${key} ได้ กรุณาตรวจสอบอินเทอร์เน็ต`));
            };
            document.head.appendChild(script);
        });

        return pendingPromises[key];
    }

    window.ensureXLSX = function () {
        return loadExternalScript('XLSX', () => typeof window.XLSX !== 'undefined', LIB_URLS.XLSX);
    };

    window.ensureHtml2Pdf = function () {
        return loadExternalScript('html2pdf', () => typeof window.html2pdf !== 'undefined', LIB_URLS.html2pdf);
    };

    window.ensureJSZip = function () {
        return loadExternalScript('JSZip', () => typeof window.JSZip !== 'undefined', LIB_URLS.JSZip);
    };

    window.ensureLeaflet = async function () {
        await loadExternalStylesheet('leafletCss', LIB_URLS.leafletCss);
        return loadExternalScript('Leaflet', () => typeof window.L !== 'undefined' && typeof window.L.map === 'function', LIB_URLS.leafletJs);
    };

    window.ensureGantt = async function () {
        await loadExternalStylesheet('ganttCss', LIB_URLS.ganttCss);
        return loadExternalScript('FrappeGantt', () => typeof window.Gantt !== 'undefined', LIB_URLS.ganttJs);
    };

    window.ensureFullCalendar = async function () {
        await loadExternalStylesheet('fullCalendarCss', LIB_URLS.fullCalendarCss);
        return loadExternalScript('FullCalendar', () => typeof window.FullCalendar !== 'undefined', LIB_URLS.fullCalendarJs);
    };

    window.ensurePptxGen = async function () {
        const isLoaded = () => typeof window.PptxGenJS !== 'undefined';
        try {
            return await loadExternalScript('PptxGenJS', isLoaded, LIB_URLS.pptxGenJs);
        } catch (_) {
            return await loadExternalScript('PptxGenJS_Fallback', isLoaded, LIB_URLS.pptxGenJsFallback);
        }
    };

    window.ensurePdfJs = async function () {
        const candidates = [
            { lib: LIB_URLS.pdfjsLib, worker: LIB_URLS.pdfjsWorker },
            {
                lib: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
                worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'
            },
            {
                lib: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js',
                worker: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js'
            }
        ];
        let lastErr = null;
        for (let i = 0; i < candidates.length; i++) {
            try {
                await loadExternalScript('pdfjsLib', () => typeof window.pdfjsLib !== 'undefined', candidates[i].lib);
                if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = candidates[i].worker;
                }
                return true;
            } catch (err) {
                lastErr = err;
            }
        }
        throw lastErr || new Error('ไม่สามารถโหลดไลบรารี PDF.js ได้');
    };

    // Lazy fallback loader for ~197 KB default dashboard dataset (loaded ONLY if Supabase/local has no data)
    window.ensurePsctmDefaultData = function () {
        return loadExternalScript(
            'PSCTM_DEFAULT_DATA',
            () => typeof window.DEFAULT_DASHBOARD_DATA !== 'undefined' && !!window.DEFAULT_DASHBOARD_DATA,
            LIB_URLS.PSCTM_DEFAULT_DATA
        );
    };

    /* =========================================================================
     * Heavy Local Feature Module Lazy Loaders & Transparent Proxy Stubs
     * ========================================================================= */
    function markLazyStub(fn) {
        fn._pctsLazyStub = true;
        return fn;
    }

    function createLazyGlobalProxy(fnName, ensureModuleFn) {
        if (typeof window[fnName] === 'function' && !window[fnName]._pctsLazyStub) return;
        window[fnName] = markLazyStub(async function (...args) {
            await ensureModuleFn();
            if (typeof window[fnName] === 'function' && !window[fnName]._pctsLazyStub) {
                return window[fnName].apply(window, args);
            }
        });
    }

    // 1. Executive PowerPoint (.pptx) Studio (~177 KB)
    window.ensureExecutivePptxModule = function () {
        return loadExternalScript(
            'EXEC_PPTX_MODULE',
            () => Boolean(window.PCTSExecutivePPTX && !window.PCTSExecutivePPTX._pctsLazyStub),
            LIB_URLS.EXEC_PPTX_MODULE
        );
    };
    if (!window.PCTSExecutivePPTX) {
        window.PCTSExecutivePPTX = {
            _pctsLazyStub: true,
            openModal: async function (...args) {
                await window.ensureExecutivePptxModule();
                if (window.PCTSExecutivePPTX && !window.PCTSExecutivePPTX._pctsLazyStub) {
                    return window.PCTSExecutivePPTX.openModal(...args);
                }
            },
            closeModal: function () { },
            generate: async function (...args) {
                await window.ensureExecutivePptxModule();
                if (window.PCTSExecutivePPTX && !window.PCTSExecutivePPTX._pctsLazyStub) {
                    return window.PCTSExecutivePPTX.generate(...args);
                }
            }
        };
    }

    // 2. Project PDF / Print Report Engine (~106 KB)
    window.ensurePdfReportModule = function () {
        return loadExternalScript(
            'PDF_REPORT_MODULE',
            () => typeof window.openPrintModal === 'function' && !window.openPrintModal._pctsLazyStub,
            LIB_URLS.PDF_REPORT_MODULE
        );
    };
    ['openPrintModal', 'closePrintModal', 'toggleAllPrintSections', 'printSelectedSections', 'downloadSelectedReportPDF'].forEach((fn) => {
        createLazyGlobalProxy(fn, window.ensurePdfReportModule);
    });
    // Preserve synchronous window.open() user gesture so Safari/Chrome popup blockers never block print windows
    if (typeof window.openPctsPrintDocument !== 'function') {
        window.openPctsPrintDocument = markLazyStub(async function (fullDocHtml, titleText, preOpenedWin = null) {
            let winRef = preOpenedWin;
            if (!winRef) {
                try { winRef = window.open('', '_blank'); } catch (_) { winRef = null; }
            }
            await window.ensurePdfReportModule();
            if (typeof window.openPctsPrintDocument === 'function' && !window.openPctsPrintDocument._pctsLazyStub) {
                return window.openPctsPrintDocument(fullDocHtml, titleText, winRef);
            }
        });
    }

    // 3. AI Transmission Line Drawing Parser (~96 KB)
    window.ensureDrawingParserModule = function () {
        return loadExternalScript(
            'DRAWING_PARSER_MODULE',
            () => typeof window.openDrawingUploadModal === 'function' && !window.openDrawingUploadModal._pctsLazyStub,
            LIB_URLS.DRAWING_PARSER_MODULE
        );
    };
    ['openDrawingUploadModal', 'closeDrawingUploadModal', 'handleDrawingFileSelect', 'startDrawingAiAnalysis', 'cancelDrawingAnalysis'].forEach((fn) => {
        createLazyGlobalProxy(fn, window.ensureDrawingParserModule);
    });

    // 4. Work Operations Report Generator (~76 KB; depends on pdf-report.js helpers)
    window.ensureWorkReportModule = async function () {
        await window.ensurePdfReportModule();
        return loadExternalScript(
            'WORK_REPORT_MODULE',
            () => typeof window.openWorkReportModal === 'function' && !window.openWorkReportModal._pctsLazyStub,
            LIB_URLS.WORK_REPORT_MODULE
        );
    };
    [
        'openWorkReportModal', 'closeWorkReportModal', 'onWorkReportProjectChange',
        'setWorkReportDatePreset', 'generateWorkReportPreview', 'toggleWorkReportSelectAll',
        'printWorkReport', 'downloadWorkReportPDF'
    ].forEach((fn) => {
        createLazyGlobalProxy(fn, window.ensureWorkReportModule);
    });

    // 5. Batch Site Photos ZIP Downloader (~16 KB)
    window.ensurePhotoZipModule = function () {
        return loadExternalScript(
            'PHOTO_ZIP_MODULE',
            () => typeof window.openPhotoZipModal === 'function' && !window.openPhotoZipModal._pctsLazyStub,
            LIB_URLS.PHOTO_ZIP_MODULE
        );
    };
    ['openPhotoZipModal', 'closePhotoZipModal', 'onZipScopeChange', 'executePhotoZipDownload', 'downloadPunchListZip'].forEach((fn) => {
        createLazyGlobalProxy(fn, window.ensurePhotoZipModule);
    });

    // Warm up secondary libraries quietly during idle time after initial render is complete
    // so field engineers going offline later still have them ready in cache without hurting startup speed.
    window.addEventListener('load', () => {
        const warmup = () => {
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (conn && (conn.saveData || /2g/i.test(conn.effectiveType || ''))) return;
            setTimeout(() => window.ensureLeaflet().catch(() => { }), 1800);
            setTimeout(() => window.ensureGantt().catch(() => { }), 3200);
            setTimeout(() => window.ensureXLSX().catch(() => { }), 4800);
            setTimeout(() => window.ensurePdfReportModule().catch(() => { }), 6500);
        };
        if (typeof window.requestIdleCallback === 'function') {
            setTimeout(() => window.requestIdleCallback(warmup, { timeout: 5000 }), 3500);
        } else {
            setTimeout(warmup, 5000);
        }
    });
})();

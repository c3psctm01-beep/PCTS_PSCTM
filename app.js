// Global XSS-safe HTML & URL escaping helpers
window.escapeHtml = window.escapeHtml || function (str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};
window.sanitizeUrl = window.sanitizeUrl || function (url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (/^(https?:\/\/|data:image\/|\.?\/|[a-zA-Z0-9_\-]+[/\.])/i.test(trimmed)) {
        return trimmed.replace(/["'<>]/g, '');
    }
    return '';
};
const escHtml = window.escapeHtml;

// Default Data
const defaultProjects = [
    {
        id: 1,
        name: "สถานีไฟฟ้าสมุทรสาคร 18 (ชั่วคราว)",
        workType: "สถานีไฟฟ้าชั่วคราว",
        type: "ดำเนินการเอง",
        contractor: "กฟภ.",
        supervisor: "นายสมชาย ใจดี",
        committee: "นายประสิทธิ์ วงศ์สุวรรณ, นายวิชาญ มั่งคั่ง, นางสาวศิริพร บุญรักษา",
        committee1: "นายประสิทธิ์ วงศ์สุวรรณ",
        committee2: "นายวิชาญ มั่งคั่ง",
        committee3: "นางสาวศิริพร บุญรักษา",
        latitude: 13.547530,
        longitude: 100.274410,
        duration: "7 เดือน",
        startDate: "2026-06-01",
        endDate: "2026-12-31",
        status: "อยู่ระหว่างก่อสร้าง",
        eot: [
            { id: 1, days: 30, reason: "ขอขยายระยะเวลาสัญญาตามมติ กฟภ. เนื่องจากส่งมอบพื้นที่ล่าช้า", docNo: "กฟภ.(กสน.) 104/2569", approvedDate: "2026-08-15" }
        ],
        punchList: [
            {
                id: 1,
                title: "ตู้ควบคุม Marshalling Kiosk หม้อแปลง T1 สีถลอกบริเวณขอบประตู",
                location: "ลานหม้อแปลง T1 (115/22 kV)",
                category: "electrical",
                priority: "normal",
                description: "พบรอยขูดขีดและสีถลอกที่ขอบประตูด้านล่าง อาจเกิดสนิมได้ ให้ขัดสนิมและพ่นสีเก็บงานตามสเปก กฟภ.",
                contractor: "กฟภ. / ช่างสี",
                dueDate: "2026-10-30",
                status: "pending",
                createdDate: "2026-10-10",
                beforePhoto: "assets/manual/ch4_signatures.png",
                afterPhoto: "",
                resolvedDate: null
            },
            {
                id: 2,
                title: "ตรวจสอบการขันกวดทอร์กน็อตระบบกราวด์กริด (Grounding Grid)",
                location: "ลานไก 115 kV",
                category: "civil",
                priority: "high",
                description: "ขันแน่นตามมาตรฐานและแต้มสีมาร์กตำแหน่งทุกจุดทดสอบเรียบร้อย",
                contractor: "กฟภ.",
                dueDate: "2026-10-15",
                status: "closed",
                createdDate: "2026-10-01",
                beforePhoto: "assets/manual/ch3_scurve.png",
                afterPhoto: "assets/manual/ch2_gis_map.png",
                resolvedDate: "2026-10-12"
            }
        ],
        beforeAfter: [
            {
                id: 1,
                title: "ลานหม้อแปลงไฟฟ้ากำลัง 115/22 kV (Transformer Yard)",
                desc: "เปรียบเทียบจากพื้นที่ดินปรับระดับเดิม สู่ฐานรากคอนกรีตและการติดตั้งหม้อแปลงไฟฟ้ากำลังครบถ้วน",
                beforeUrl: "assets/manual/ch1_dashboard.png",
                beforeDate: "มิ.ย. 2568",
                afterUrl: "assets/manual/ch2_gis_map.png",
                afterDate: "ปัจจุบัน"
            }
        ],
        tasks: [
            { id: 101, name: "รื้อถอนสถานีไฟฟ้าสมุทรสาคร 16 (ชั่วคราว)", startDate: "2026-06-01", endDate: "2026-06-15", weight: 10, actual: 100 },
            { id: 102, name: "ปรับปรุงที่ดิน", startDate: "2026-06-16", endDate: "2026-06-30", weight: 5, actual: 100 },
            { id: 103, name: "ขนย้ายติดตั้งฐานราก", startDate: "2026-07-01", endDate: "2026-07-15", weight: 5, actual: 10 },
            { id: 104, name: "ขนย้ายอุปกรณ์ป้องกัน 115 kV และหม้อแปลงไฟฟ้ากำลัง", startDate: "2026-07-16", endDate: "2026-07-31", weight: 5, actual: 0 },
            { id: 105, name: "ติดตั้งอุปกรณ์ป้องกัน 115 kV และหม้อแปลงไฟฟ้ากำลัง", startDate: "2026-08-01", endDate: "2026-08-15", weight: 5, actual: 0 },
            { id: 106, name: "ปักเสาภายในสถานีไฟฟ้า", startDate: "2026-08-16", endDate: "2026-08-31", weight: 5, actual: 0 },
            { id: 107, name: "ติดตั้งระบบกราวด์กริด", startDate: "2026-09-01", endDate: "2026-09-15", weight: 5, actual: 0 },
            { id: 108, name: "ลงหินเบอร์ 2", startDate: "2026-09-16", endDate: "2026-09-30", weight: 5, actual: 0 },
            { id: 109, name: "ติดตั้ง Ladder", startDate: "2026-10-01", endDate: "2026-10-15", weight: 5, actual: 0 },
            { id: 110, name: "ลากสายและติดตั้งสาย Control cable", startDate: "2026-10-16", endDate: "2026-10-31", weight: 10, actual: 0 },
            { id: 111, name: "ลากสายและติดตั้งสาย Power cable", startDate: "2026-11-01", endDate: "2026-11-15", weight: 10, actual: 0 },
            { id: 112, name: "CSCS", startDate: "2026-11-16", endDate: "2026-11-30", weight: 10, actual: 0 },
            { id: 113, name: "Individual Test", startDate: "2026-12-01", endDate: "2026-12-07", weight: 5, actual: 0 },
            { id: 114, name: "Commisioning Test", startDate: "2026-12-08", endDate: "2026-12-14", weight: 5, actual: 0 },
            { id: 115, name: "Settind Relay / End to End Test", startDate: "2026-12-15", endDate: "2026-12-21", weight: 5, actual: 0 },
            { id: 116, name: "AC Withstand Test", startDate: "2026-12-22", endDate: "2026-12-31", weight: 5, actual: 0 }
        ],
        gallery: [
            {
                url: "mascot.jpg",
                date: "2026-06-10",
                desc: "งานรื้อถอนโครงสร้างเหล็กและฐานรากสถานีเดิมแล้วเสร็จ 80%",
                taskId: 101,
                taskName: "รื้อถอนสถานีไฟฟ้าสมุทรสาคร 16 (ชั่วคราว)"
            },
            {
                url: "mascot.jpg",
                date: "2026-06-14",
                desc: "ตรวจสอบพื้นที่รื้อถอนเรียบร้อย พร้อมส่งมอบงานรื้อถอน 100%",
                taskId: 101,
                taskName: "รื้อถอนสถานีไฟฟ้าสมุทรสาคร 16 (ชั่วคราว)"
            },
            {
                url: "mascot.jpg",
                date: "2026-06-25",
                desc: "งานบดอัดและปรับระดับดินบริเวณลานหม้อแปลงไฟฟ้า",
                taskId: 102,
                taskName: "ปรับปรุงที่ดิน"
            },
            {
                url: "mascot.jpg",
                date: "2026-07-05",
                desc: "งานขนย้ายชิ้นส่วนฐานรากสำเร็จรูปเข้าพื้นที่โครงการ",
                taskId: 103,
                taskName: "ขนย้ายติดตั้งฐานราก"
            }
        ],
        disbursement: {
            budget: 45000000,
            paidPrevYear: 12000000,
            paidCurrentYear: 8500000,
            totalPaid: 20500000,
            commitment: 14200000,
            remaining: 10300000,
            currentViewMonth: "ก.ค. 2569",
            plan: [
                { month: 'ต.ค.', year: '2568', amount: 500000 },
                { month: 'พ.ย.', year: '2568', amount: 800000 },
                { month: 'ธ.ค.', year: '2568', amount: 1000000 },
                { month: 'ม.ค.', year: '2569', amount: 800000 },
                { month: 'ก.พ.', year: '2569', amount: 1200000 },
                { month: 'มี.ค.', year: '2569', amount: 1200000 },
                { month: 'เม.ย.', year: '2569', amount: 900000 },
                { month: 'พ.ค.', year: '2569', amount: 1000000 },
                { month: 'มิ.ย.', year: '2569', amount: 1100000 },
                { month: 'ก.ค.', year: '2569', amount: 1000000 },
                { month: 'ส.ค.', year: '2569', amount: 1500000 },
                { month: 'ก.ย.', year: '2569', amount: 1000000 }
            ],
            actual: [500000, 800000, 1000000, 750000, 1150000, 1200000, 850000, 950000, 1050000, 8500000, 0, 0],
            monthlyData: {
                "ก.ค. 2569": {
                    budget: 45000000,
                    paidPrevYear: 12000000,
                    paidCurrentYear: 8500000,
                    totalPaid: 20500000,
                    commitment: 14200000,
                    remaining: 10300000
                }
            },
            items: [
                {
                    name: "งานจัดซื้อที่ดินและปรับปรุงพื้นที่",
                    wbs: "I-260101-01",
                    budget: 15000000,
                    totalPaid: 12000000,
                    commitment: 2500000,
                    pr: 0,
                    po: 2500000,
                    gr: 0,
                    ir: 0,
                    remaining: 500000,
                    status: "CLSD"
                },
                {
                    name: "งานก่อสร้างสถานีไฟฟ้าและฐานรากอุปกรณ์",
                    wbs: "I-260101-02",
                    budget: 18000000,
                    totalPaid: 6500000,
                    commitment: 8200000,
                    pr: 1200000,
                    po: 5000000,
                    gr: 1500000,
                    ir: 500000,
                    remaining: 3300000,
                    status: "REL"
                },
                {
                    name: "งานจัดหาและติดตั้งหม้อแปลงและอุปกรณ์ไฟฟ้า 115 kV",
                    wbs: "I-260101-03",
                    budget: 12000000,
                    totalPaid: 2000000,
                    commitment: 3500000,
                    pr: 500000,
                    po: 2000000,
                    gr: 800000,
                    ir: 200000,
                    remaining: 6500000,
                    status: "PREL"
                }
            ]
        }
    },
    {
        id: 2,
        name: "สถานีไฟฟ้ากาญจนบุรี 5 (ชั่วคราว)",
        workType: "สถานีไฟฟ้าชั่วคราว",
        type: "จ้างเหมา",
        contractor: "บริษัท รับเหมาไฟฟ้า จำกัด",
        supervisor: "นายสมชาย ใจดี",
        committee: "นายสมศักดิ์ ภักดี, นายกิตติศักดิ์ เจริญพร, นายนิกร สว่างวงศ์",
        committee1: "นายสมศักดิ์ ภักดี",
        committee2: "นายกิตติศักดิ์ เจริญพร",
        committee3: "นายนิกร สว่างวงศ์",
        latitude: 14.022780,
        longitude: 99.532810,
        duration: "7 เดือน",
        status: "อยู่ระหว่างก่อสร้าง",
        tasks: [
            { id: 201, name: "รื้อถอนสถานีไฟฟ้าสมุทรสาคร 10 (ชั่วคราว)", startDate: "2026-06-01", endDate: "2026-06-15", weight: 10, actual: 80 },
            { id: 202, name: "ปรับปรุงที่ดิน", startDate: "2026-06-16", endDate: "2026-06-30", weight: 5, actual: 10 },
            { id: 203, name: "ขนย้ายติดตั้งฐานราก", startDate: "2026-07-01", endDate: "2026-07-15", weight: 5, actual: 0 },
            { id: 204, name: "ขนย้ายอุปกรณ์ป้องกัน 115 kV และหม้อแปลงไฟฟ้ากำลัง", startDate: "2026-07-16", endDate: "2026-07-31", weight: 5, actual: 0 },
            { id: 205, name: "ติดตั้งอุปกรณ์ป้องกัน 115 kV และหม้อแปลงไฟฟ้ากำลัง", startDate: "2026-08-01", endDate: "2026-08-15", weight: 5, actual: 0 },
            { id: 206, name: "ปักเสาภายในสถานีไฟฟ้า", startDate: "2026-08-16", endDate: "2026-08-31", weight: 5, actual: 0 },
            { id: 207, name: "ติดตั้งระบบกราวด์กริด", startDate: "2026-09-01", endDate: "2026-09-15", weight: 5, actual: 0 },
            { id: 208, name: "ลงหินเบอร์ 2", startDate: "2026-09-16", endDate: "2026-09-30", weight: 5, actual: 0 },
            { id: 209, name: "ติดตั้ง Ladder", startDate: "2026-10-01", endDate: "2026-10-15", weight: 5, actual: 0 },
            { id: 210, name: "ลากสายและติดตั้งสาย Control cable", startDate: "2026-10-16", endDate: "2026-10-31", weight: 10, actual: 0 },
            { id: 211, name: "ลากสายและติดตั้งสาย Power cable", startDate: "2026-11-01", endDate: "2026-11-15", weight: 10, actual: 0 },
            { id: 212, name: "CSCS", startDate: "2026-11-16", endDate: "2026-11-30", weight: 10, actual: 0 },
            { id: 213, name: "Individual Test", startDate: "2026-12-01", endDate: "2026-12-07", weight: 5, actual: 0 },
            { id: 214, name: "Commisioning Test", startDate: "2026-12-08", endDate: "2026-12-14", weight: 5, actual: 0 },
            { id: 215, name: "Settind Relay / End to End Test", startDate: "2026-12-15", endDate: "2026-12-21", weight: 5, actual: 0 },
            { id: 216, name: "AC Withstand Test", startDate: "2026-12-22", endDate: "2026-12-31", weight: 5, actual: 0 }
        ],
        gallery: []
    }
];
window.defaultProjects = defaultProjects;
// --- SUPABASE CONFIG ---
const SUPABASE_URL = 'https://maefwoecoortrvgbpmyp.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hZWZ3b2Vjb29ydHJ2Z2JwbXlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY2MjAwMTUsImV4cCI6MjEwMjE5NjAxNX0.oPDRRSfAo93CE4vHBErcxbBItJuN2OzWQrT3Yj6zmJo';
// Capture initial recovery URL signals BEFORE Supabase SDK strips hash/query params
window._pctsInitialRecoveryState = (() => {
    try {
        const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
        const searchParams = new URLSearchParams(window.location.search || '');
        const hashType = (hashParams.get('type') || '').toLowerCase();
        const queryRecovery = searchParams.get('pcts_recovery') === '1' || (searchParams.get('type') || '').toLowerCase() === 'recovery';
        const pkceCode = searchParams.get('code') || '';
        const errCode = hashParams.get('error_code') || searchParams.get('error_code') || hashParams.get('error') || searchParams.get('error') || '';
        const errDesc = hashParams.get('error_description') || searchParams.get('error_description') || '';
        return {
            isRecovery: hashType === 'recovery' || queryRecovery,
            pkceCode,
            errCode,
            errDesc
        };
    } catch (_) {
        return { isRecovery: false, pkceCode: '', errCode: '', errDesc: '' };
    }
})();
const db = (window.db && typeof window.db.from === 'function')
    ? window.db
    : window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
window.db = db;

// --- Work Type Definition & Helpers ---
window.PROJECT_WORK_TYPES = [
    'งานสถานีไฟฟ้าถาวร',
    'สถานีไฟฟ้าชั่วคราว',
    'งานก่อสร้างระบบสายส่ง 115 kV',
    'งานติดตั้งอุปกรณ์ป้องกัน 115 kV'
];

window.inferProjectWorkType = function (p) {
    if (!p) return 'งานสถานีไฟฟ้าถาวร';
    if (p.workType && window.PROJECT_WORK_TYPES.includes(p.workType)) return p.workType;
    const name = (p.name || '').toLowerCase();
    if (name.includes('สายส่ง') || name.includes('transmission') || name.includes('tap line') || name.includes('cut&turn') || name.includes('cut & turn')) {
        return 'งานก่อสร้างระบบสายส่ง 115 kV';
    }
    if (name.includes('ชั่วคราว') || name.includes('(ชั่วคราว)')) {
        return 'สถานีไฟฟ้าชั่วคราว';
    }
    if (name.includes('อุปกรณ์ป้องกัน') || name.includes('lbs') || name.includes('relay') || name.includes('ป้องกัน')) {
        return 'งานติดตั้งอุปกรณ์ป้องกัน 115 kV';
    }
    return 'งานสถานีไฟฟ้าถาวร';
};

window.isTransmissionLineProject = function (p) {
    if (!p) return false;
    const wt = String(p.workType || (typeof window.inferProjectWorkType === 'function' ? window.inferProjectWorkType(p) : '') || '').trim();
    return wt === 'งานก่อสร้างระบบสายส่ง 115 kV' || wt === 'ก่อสร้างระบบสายส่ง 115 kV';
};

window.getWorkTypeBadgeInfo = function (workType) {
    const wt = (workType || '').trim();
    switch (wt) {
        case 'งานสถานีไฟฟ้าถาวร':
            return {
                label: 'งานสถานีไฟฟ้าถาวร',
                badgeClass: 'worktype-substation-perm',
                icon: 'fa-solid fa-bolt-lightning',
                bg: 'rgba(116, 44, 129, 0.1)',
                color: '#742C81',
                border: 'rgba(116, 44, 129, 0.25)'
            };
        case 'สถานีไฟฟ้าชั่วคราว':
            return {
                label: 'สถานีไฟฟ้าชั่วคราว',
                badgeClass: 'worktype-substation-temp',
                icon: 'fa-solid fa-clock-rotate-left',
                bg: 'rgba(217, 119, 6, 0.12)',
                color: '#b45309',
                border: 'rgba(217, 119, 6, 0.25)'
            };
        case 'งานก่อสร้างระบบสายส่ง 115 kV':
            return {
                label: 'งานก่อสร้างระบบสายส่ง 115 kV',
                badgeClass: 'worktype-transmission-115',
                icon: 'fa-solid fa-tower-broadcast',
                bg: 'rgba(37, 99, 235, 0.1)',
                color: '#1d4ed8',
                border: 'rgba(37, 99, 235, 0.25)'
            };
        case 'งานติดตั้งอุปกรณ์ป้องกัน 115 kV':
            return {
                label: 'งานติดตั้งอุปกรณ์ป้องกัน 115 kV',
                badgeClass: 'worktype-protection-115',
                icon: 'fa-solid fa-shield-halved',
                bg: 'rgba(16, 185, 129, 0.12)',
                color: '#047857',
                border: 'rgba(16, 185, 129, 0.25)'
            };
        default:
            return {
                label: wt || 'งานสถานีไฟฟ้าถาวร',
                badgeClass: 'worktype-substation-perm',
                icon: 'fa-solid fa-layer-group',
                bg: 'rgba(100, 116, 139, 0.1)',
                color: '#475569',
                border: 'rgba(100, 116, 139, 0.25)'
            };
    }
};

// Helper: Escape HTML characters for reports and displays
window.escapeHtmlForReport = function (str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

// Helper: Clean all internal system metadata tags from project details
window.cleanProjectDetails = function (text) {
    if (!text || typeof text !== 'string') return '';
    return text
        // Specific metadata tags embedded in details column
        .replace(/\[WORKTYPE:[\s\S]*?\]/gi, '')
        .replace(/\[TYPE:[\s\S]*?\]/gi, '')
        .replace(/\[SUP:[\s\S]*?\]/gi, '')
        .replace(/\[COM1:[\s\S]*?\]/gi, '')
        .replace(/\[COM2:[\s\S]*?\]/gi, '')
        .replace(/\[COM3:[\s\S]*?\]/gi, '')
        .replace(/\[COM:[\s\S]*?\]/gi, '')
        .replace(/\[LAT:[\s\S]*?\]/gi, '')
        .replace(/\[LNG:[\s\S]*?\]/gi, '')
        .replace(/\[ENDLAT:[\s\S]*?\]/gi, '')
        .replace(/\[ENDLNG:[\s\S]*?\]/gi, '')
        .replace(/\[ROUTE:[\s\S]*?\]/gi, '')
        .replace(/\[YEAR:[\s\S]*?\]/gi, '')
        .replace(/\[PROG:[\s\S]*?\]/gi, '')
        .replace(/\[WBS:[\s\S]*?\]/gi, '')
        .replace(/\[KM:[\s\S]*?\]/gi, '')
        .replace(/\[DSYNC:[\s\S]*?\]/gi, '')
        .replace(/\[EOT:[\s\S]*?\]/gi, '')
        .replace(/\[PUNCH:[\s\S]*?\]/gi, '')
        .replace(/\[BA:[\s\S]*?\]/gi, '')
        .replace(/\[TOWERS:[\s\S]*?\]/gi, '')
        // Generic fallback to strip any remaining [TAG:...] patterns
        .replace(/\[[A-Za-z0-9_-]+:[\s\S]*?\]/g, '')
        .trim();
};

// Helper: Capture non-enumerable sync snapshot on a project to prevent multi-user lost updates
window.captureProjectSyncSnapshot = function (p) {
    if (!p || typeof p !== 'object') return;
    try {
        const snap = {
            updatedAt: p.updatedAt || null,
            tasks: JSON.stringify(p.tasks || []),
            gallery: JSON.stringify(p.gallery || []),
            eot: JSON.stringify(p.eot || []),
            punchList: JSON.stringify(p.punchList || []),
            beforeAfter: JSON.stringify(p.beforeAfter || []),
            towers: JSON.stringify(p.towers || []),
            lineRoute: JSON.stringify(p.lineRoute || null),
            disbursement: JSON.stringify(p.disbursement || null),
            galleryKeys: new Set((p.gallery || []).map(g => g?.clientEntryId ? `cid:${g.clientEntryId}` : `${g?.url || ''}|${g?.date || ''}|${g?.desc || ''}`)),
            punchIds: new Set((p.punchList || []).map(x => String(x?.id ?? ''))),
            baIds: new Set((p.beforeAfter || []).map(x => String(x?.id ?? ''))),
            eotIds: new Set((p.eot || []).map(x => String(x?.id ?? ''))),
            taskMap: new Map((p.tasks || []).filter(t => t && t.id !== undefined && t.id !== null).map(t => [String(t.id), JSON.stringify(t)])),
            towerMap: new Map((p.towers || []).filter(tw => tw && (tw.id || tw.towerNo)).map(tw => [String(tw.id || tw.towerNo).trim().toUpperCase(), JSON.stringify(tw)]))
        };
        Object.defineProperty(p, '_syncSnapshot', {
            value: snap,
            writable: true,
            configurable: true,
            enumerable: false
        });
    } catch (_) { }
};

// ==============================================================================
// PCTS v8.48 Operational Stability Engine:
//  1) Query Timeout + Automatic Network Retry Wrapper
//  2) Offline Outbox Queue (IndexedDB) so unsynced field edits survive reloads
//  3) Per-Item Three-Way Merge Helper (WBS Tasks & 115 kV Pole Matrix Towers)
//  4) Background Base64-to-Storage Auto-Migrator (prevents DB JSONB bloat)
//  5) 1-Click Full System Cloud Backup (.json) for Admin
// ==============================================================================
window.withPctsTimeout = function (promise, ms = 12000, label = 'การเชื่อมต่อฐานข้อมูล') {
    let timer = null;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} ใช้เวลานานเกินกำหนด (${Math.round(ms / 1000)} วินาที)`)), ms);
    });
    return Promise.race([Promise.resolve(promise), timeoutPromise]).finally(() => {
        if (timer) clearTimeout(timer);
    });
};

window.isTransientNetworkError = function (err) {
    const msg = String(err?.message || err?.details || err || '').toLowerCase();
    return msg.includes('failed to fetch') ||
        msg.includes('network') ||
        msg.includes('load failed') ||
        msg.includes('timeout') ||
        msg.includes('ใช้เวลานานเกินกำหนด') ||
        msg.includes('aborted') ||
        msg.includes('connection');
};

window.mergeProjectItemsByKey = function (localArr, remoteArr, origItemMap, getKeyFn, getTsFn) {
    const locList = Array.isArray(localArr) ? localArr : [];
    const remList = Array.isArray(remoteArr) ? remoteArr : [];
    const origMap = origItemMap instanceof Map ? origItemMap : new Map();

    const locByKey = new Map();
    const keyOrder = [];
    locList.forEach(item => {
        const k = getKeyFn(item);
        if (!k) return;
        if (!locByKey.has(k)) keyOrder.push(k);
        locByKey.set(k, item);
    });

    const remByKey = new Map();
    remList.forEach(item => {
        const k = getKeyFn(item);
        if (!k) return;
        if (!locByKey.has(k) && !remByKey.has(k)) keyOrder.push(k);
        remByKey.set(k, item);
    });

    const merged = [];
    keyOrder.forEach(k => {
        const locItem = locByKey.get(k);
        const remItem = remByKey.get(k);
        const origSer = origMap.get(k);

        if (locItem && remItem) {
            const locSer = JSON.stringify(locItem);
            const remSer = JSON.stringify(remItem);
            if (locSer === remSer) {
                merged.push(locItem);
                return;
            }
            if (origSer !== undefined) {
                const locChanged = locSer !== origSer;
                const remChanged = remSer !== origSer;
                if (locChanged && !remChanged) {
                    merged.push(locItem);
                    return;
                }
                if (!locChanged && remChanged) {
                    merged.push(remItem);
                    return;
                }
            }
            // Both clients modified the exact same task/pole -> newer timestamp wins (defaulting to local on tie)
            const locTs = getTsFn(locItem);
            const remTs = getTsFn(remItem);
            merged.push(remTs > locTs ? remItem : locItem);
        } else if (locItem && !remItem) {
            // Present locally, absent remotely -> keep if newly added locally or modified locally
            if (origSer === undefined || JSON.stringify(locItem) !== origSer) {
                merged.push(locItem);
            }
        } else if (!locItem && remItem) {
            // Absent locally, present remotely:
            // - If brand-new item added by another user (origSer === undefined) -> preserve it!
            // - If it existed before (origSer !== undefined) and local deleted it, keep deleted UNLESS remote concurrently updated it
            if (origSer === undefined || JSON.stringify(remItem) !== origSer) {
                merged.push(remItem);
            }
        }
    });

    return merged;
};

window.PCTSOfflineOutbox = (function () {
    const DB_NAME = 'PCTS_Offline_Outbox_DB';
    const DB_VERSION = 2;
    const STORE_NAME = 'dirty_projects';
    const PHOTO_STORE_NAME = 'pending_photos';
    const META_KEY = 'pcts_dirty_projects_meta_v1';
    const PHOTO_META_KEY = 'pcts_pending_photos_meta_v1';
    const liveBlobUrls = new Map();
    let idbPromise = null;
    let isFlushing = false;

    function openOutboxDb() {
        if (idbPromise) return idbPromise;
        idbPromise = new Promise((resolve) => {
            if (!window.indexedDB) return resolve(null);
            try {
                const req = window.indexedDB.open(DB_NAME, DB_VERSION);
                req.onupgradeneeded = (ev) => {
                    const d = ev.target.result;
                    if (!d.objectStoreNames.contains(STORE_NAME)) {
                        d.createObjectStore(STORE_NAME);
                    }
                    if (!d.objectStoreNames.contains(PHOTO_STORE_NAME)) {
                        d.createObjectStore(PHOTO_STORE_NAME);
                    }
                };
                req.onsuccess = (ev) => resolve(ev.target.result);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
        return idbPromise;
    }

    function readMetaMap() {
        try {
            const raw = localStorage.getItem(META_KEY);
            const obj = raw ? JSON.parse(raw) : {};
            return (obj && typeof obj === 'object') ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function readPhotoMetaMap() {
        try {
            const raw = localStorage.getItem(PHOTO_META_KEY);
            const obj = raw ? JSON.parse(raw) : {};
            return (obj && typeof obj === 'object') ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function writeMetaMap(mapObj) {
        try {
            const keys = Object.keys(mapObj || {});
            if (keys.length === 0) {
                localStorage.removeItem(META_KEY);
            } else {
                localStorage.setItem(META_KEY, JSON.stringify(mapObj));
            }
        } catch (_) { }
        renderPendingPill(mapObj, readPhotoMetaMap());
    }

    function writePhotoMetaMap(photoMapObj) {
        try {
            const keys = Object.keys(photoMapObj || {});
            if (keys.length === 0) {
                localStorage.removeItem(PHOTO_META_KEY);
            } else {
                localStorage.setItem(PHOTO_META_KEY, JSON.stringify(photoMapObj));
            }
        } catch (_) { }
        renderPendingPill(readMetaMap(), photoMapObj);
    }

    function renderPendingPill(metaObj, photoMetaObj) {
        const meta = metaObj || readMetaMap();
        const photoMeta = photoMetaObj || readPhotoMetaMap();
        const projCount = Object.keys(meta).length;
        const photoCount = Object.keys(photoMeta).length;
        let pill = document.getElementById('pctsPendingSyncPill');
        if (projCount === 0 && photoCount === 0) {
            if (pill) pill.style.display = 'none';
            return;
        }
        if (!pill) {
            pill = document.createElement('button');
            pill.type = 'button';
            pill.id = 'pctsPendingSyncPill';
            pill.className = 'pcts-pending-sync-pill';
            pill.addEventListener('click', () => flushAll(true));
            const hdrLeft = document.querySelector('.top-header-left');
            if (hdrLeft) {
                hdrLeft.appendChild(pill);
            } else {
                document.body.appendChild(pill);
            }
        }
        pill.style.display = 'inline-flex';
        pill.title = 'มีข้อมูลและ/หรือรูปถ่ายภาคสนามบันทึกในเครื่องรอซิงค์ขึ้น Cloud — คลิกเพื่อซิงค์ทันที';
        if (projCount > 0 && photoCount > 0) {
            pill.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> <span>รอซิงค์ ${projCount} โครงการ • ${photoCount} รูป</span>`;
        } else if (photoCount > 0) {
            pill.innerHTML = `<i class="fa-solid fa-images"></i> <span>รออัปโหลดรูป ${photoCount} ภาพ</span>`;
        } else {
            pill.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> <span>รอซิงค์ ${projCount} โครงการ</span>`;
        }
    }

    async function enqueueOfflinePhoto(photoPayload) {
        if (!photoPayload || !photoPayload.id || !photoPayload.blob) return false;
        const pid = String(photoPayload.id);
        const record = {
            id: pid,
            projectId: String(photoPayload.projectId ?? ''),
            clientEntryId: String(photoPayload.clientEntryId || ''),
            filePath: String(photoPayload.filePath || `${new Date().toISOString().split('T')[0]}/${Date.now()}.jpg`),
            blob: photoPayload.blob,
            projectName: String(photoPayload.projectName || ''),
            taskId: photoPayload.taskId ?? '',
            taskName: String(photoPayload.taskName || ''),
            reportDate: String(photoPayload.reportDate || ''),
            createdAtMs: Date.now()
        };
        const idb = await openOutboxDb();
        if (!idb || !idb.objectStoreNames.contains(PHOTO_STORE_NAME)) return false;
        const savedOk = await new Promise((res) => {
            try {
                const tx = idb.transaction([PHOTO_STORE_NAME], 'readwrite');
                tx.objectStore(PHOTO_STORE_NAME).put(record, pid);
                tx.oncomplete = () => res(true);
                tx.onerror = () => res(false);
            } catch (_) {
                res(false);
            }
        });
        if (!savedOk) return false;
        const pMeta = readPhotoMetaMap();
        pMeta[pid] = {
            id: pid,
            projectId: record.projectId,
            clientEntryId: record.clientEntryId,
            filePath: record.filePath,
            createdAtMs: record.createdAtMs
        };
        writePhotoMetaMap(pMeta);
        return true;
    }

    async function deletePendingPhoto(photoId) {
        if (!photoId) return;
        const pid = String(photoId);
        if (liveBlobUrls.has(pid)) {
            try { URL.revokeObjectURL(liveBlobUrls.get(pid)); } catch (_) { }
            liveBlobUrls.delete(pid);
        }
        const idb = await openOutboxDb();
        if (idb && idb.objectStoreNames.contains(PHOTO_STORE_NAME)) {
            try {
                await new Promise((res) => {
                    const tx = idb.transaction([PHOTO_STORE_NAME], 'readwrite');
                    tx.objectStore(PHOTO_STORE_NAME).delete(pid);
                    tx.oncomplete = () => res(true);
                    tx.onerror = () => res(false);
                });
            } catch (_) { }
        }
        const pMeta = readPhotoMetaMap();
        if (pMeta[pid]) {
            delete pMeta[pid];
            writePhotoMetaMap(pMeta);
        } else {
            renderPendingPill();
        }
    }

    async function getAllPendingPhotoRecords() {
        const pMeta = readPhotoMetaMap();
        const ids = Object.keys(pMeta);
        if (!ids.length) return [];
        const idb = await openOutboxDb();
        if (!idb || !idb.objectStoreNames.contains(PHOTO_STORE_NAME)) return [];
        const out = [];
        for (const id of ids) {
            try {
                const rec = await new Promise((res) => {
                    const tx = idb.transaction([PHOTO_STORE_NAME], 'readonly');
                    const r = tx.objectStore(PHOTO_STORE_NAME).get(id);
                    r.onsuccess = (e) => res(e.target.result || null);
                    r.onerror = () => res(null);
                });
                if (rec && rec.blob) out.push(rec);
            } catch (_) { }
        }
        return out;
    }

    async function saveDirtyProject(proj, reason = '') {
        if (!proj || proj.id === undefined || proj.id === null) return;
        const pid = String(proj.id);
        const clone = JSON.parse(JSON.stringify(proj));
        const record = {
            id: pid,
            savedAtMs: Date.now(),
            reason: String(reason || ''),
            project: clone
        };
        const idb = await openOutboxDb();
        if (idb) {
            try {
                await new Promise((res) => {
                    const tx = idb.transaction([STORE_NAME], 'readwrite');
                    tx.objectStore(STORE_NAME).put(record, pid);
                    tx.oncomplete = () => res(true);
                    tx.onerror = () => res(false);
                });
            } catch (_) { }
        }
        const meta = readMetaMap();
        meta[pid] = { id: pid, name: proj.name || `โครงการ #${pid}`, savedAtMs: record.savedAtMs, reason: record.reason };
        writeMetaMap(meta);
    }

    async function clearDirtyProject(projectId) {
        if (projectId === undefined || projectId === null) return;
        const pid = String(projectId);
        const idb = await openOutboxDb();
        if (idb) {
            try {
                await new Promise((res) => {
                    const tx = idb.transaction([STORE_NAME], 'readwrite');
                    tx.objectStore(STORE_NAME).delete(pid);
                    tx.oncomplete = () => res(true);
                    tx.onerror = () => res(false);
                });
            } catch (_) { }
        }
        const meta = readMetaMap();
        if (meta[pid]) {
            delete meta[pid];
            writeMetaMap(meta);
        } else {
            renderPendingPill(meta);
        }
    }

    async function getAllDirtyRecords() {
        const meta = readMetaMap();
        const ids = Object.keys(meta);
        if (ids.length === 0) return [];
        const idb = await openOutboxDb();
        if (!idb) return [];
        const records = [];
        for (const pid of ids) {
            try {
                const rec = await new Promise((res) => {
                    const tx = idb.transaction([STORE_NAME], 'readonly');
                    const r = tx.objectStore(STORE_NAME).get(pid);
                    r.onsuccess = (e) => res(e.target.result || null);
                    r.onerror = () => res(null);
                });
                if (rec && rec.project) records.push(rec);
            } catch (_) { }
        }
        return records;
    }

    async function reconcileWithLoadedProjects(cloudList) {
        renderPendingPill();
        if (!Array.isArray(cloudList)) return cloudList;
        const dirtyRecords = await getAllDirtyRecords();
        if (!dirtyRecords.length) return cloudList;

        const getGalleryKey = (g) => g?.clientEntryId ? `cid:${g.clientEntryId}` : `${g?.url || ''}|${g?.date || ''}|${g?.desc || ''}`;
        dirtyRecords.forEach(({ project: dirtyProj }) => {
            if (!dirtyProj || dirtyProj.id === undefined) return;
            const idx = cloudList.findIndex(cp => String(cp.id) === String(dirtyProj.id));
            if (idx === -1) {
                cloudList.push(dirtyProj);
                return;
            }
            const cp = cloudList[idx];
            // Merge tasks by task ID + updatedAt timestamp so newer offline task progress is preserved
            cp.tasks = window.mergeProjectItemsByKey(
                dirtyProj.tasks,
                cp.tasks,
                new Map(),
                (t) => (t && t.id !== undefined && t.id !== null) ? String(t.id) : '',
                (t) => Date.parse(t?.updatedAt || '') || 0
            );
            // Union gallery items without duplicating
            const seenGal = new Set();
            const mergedGal = [];
            [...(dirtyProj.gallery || []), ...(cp.gallery || [])].forEach(g => {
                if (!g) return;
                const gk = getGalleryKey(g);
                if (!seenGal.has(gk)) {
                    seenGal.add(gk);
                    mergedGal.push(g);
                }
            });
            mergedGal.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
            cp.gallery = mergedGal;

            // Union punchList & beforeAfter by ID (dirty offline copy takes precedence)
            const mergeById = (dirtyArr, cloudArr) => {
                const map = new Map();
                (cloudArr || []).forEach(x => { if (x && x.id !== undefined) map.set(String(x.id), x); });
                (dirtyArr || []).forEach(x => { if (x && x.id !== undefined) map.set(String(x.id), x); });
                return Array.from(map.values());
            };
            cp.punchList = mergeById(dirtyProj.punchList, cp.punchList);
            cp.beforeAfter = mergeById(dirtyProj.beforeAfter, cp.beforeAfter);
            cp.towers = window.mergeProjectItemsByKey(
                dirtyProj.towers,
                cp.towers,
                new Map(),
                (tw) => String(tw?.id || tw?.towerNo || '').trim().toUpperCase(),
                (tw) => Number(tw?.updatedAtMs || Date.parse(tw?.updatedAt || '') || 0)
            );
            if (typeof window.sortTowersAsc === 'function') window.sortTowersAsc(cp.towers);
            if (typeof window.syncProjectStatusFromTasks === 'function') {
                window.syncProjectStatusFromTasks(cp, { promoteToActive: false });
            } else if (dirtyProj.status) {
                cp.status = dirtyProj.status;
            }
        });

        // Re-hydrate live preview URLs from IndexedDB Blobs for any pending offline photos
        const pendingPhotos = await getAllPendingPhotoRecords();
        if (pendingPhotos.length > 0) {
            pendingPhotos.forEach((ph) => {
                const proj = cloudList.find(cp => String(cp.id) === String(ph.projectId));
                if (!proj || !Array.isArray(proj.gallery)) return;
                const gItem = proj.gallery.find(g => g && (g.offlinePhotoId === ph.id || (ph.clientEntryId && g.clientEntryId === ph.clientEntryId)));
                if (gItem && (!gItem.url || !String(gItem.url).startsWith('http'))) {
                    let objUrl = liveBlobUrls.get(ph.id);
                    if (!objUrl) {
                        try {
                            objUrl = URL.createObjectURL(ph.blob);
                            liveBlobUrls.set(ph.id, objUrl);
                        } catch (_) { }
                    }
                    if (objUrl) gItem.url = objUrl;
                }
            });
        }

        return cloudList;
    }

    async function flushAll(manual = false) {
        if (isFlushing) return;
        const meta = readMetaMap();
        const photoMeta = readPhotoMetaMap();
        const ids = Object.keys(meta);
        const photoIds = Object.keys(photoMeta);
        if (!ids.length && !photoIds.length) {
            renderPendingPill(meta, photoMeta);
            return;
        }
        if (navigator.onLine === false) {
            if (manual && typeof Toastify === 'function') {
                Toastify({
                    text: '⚠️ อุปกรณ์ยังออฟไลน์อยู่ ระบบจะอัปโหลดรูปและซิงค์ข้อมูลขึ้น Cloud อัตโนมัติทันทีที่เชื่อมต่ออินเทอร์เน็ต',
                    duration: 4200,
                    close: true,
                    gravity: 'top',
                    position: 'right',
                    style: { background: 'linear-gradient(135deg, #f59e0b, #d97706)', borderRadius: '10px', fontSize: '13px' }
                }).showToast();
            }
            return;
        }
        const authCheck = (typeof window.ensureCloudAuthSession === 'function')
            ? await window.ensureCloudAuthSession()
            : { hasSession: false };
        if (!authCheck.hasSession) {
            if (manual) {
                if (typeof Toastify === 'function') {
                    Toastify({
                        text: '🔐 กรุณาเข้าสู่ระบบเพื่อซิงค์ข้อมูลและรูปถ่ายที่ค้างไว้ขึ้น Cloud (ข้อมูลในเครื่องยังอยู่ครบถ้วน)',
                        duration: 4800,
                        close: true,
                        gravity: 'top',
                        position: 'right',
                        style: { background: 'linear-gradient(135deg, #742C81, #581c87)', borderRadius: '10px', fontSize: '13px' }
                    }).showToast();
                }
                const loginModal = document.getElementById('loginModal');
                if (loginModal) loginModal.style.display = 'flex';
            }
            return;
        }

        isFlushing = true;
        const pill = document.getElementById('pctsPendingSyncPill');
        if (pill) {
            pill.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>กำลังซิงค์${photoIds.length ? ` รูปถ่าย ${photoIds.length} ภาพ` : ` ${ids.length} โครงการ`}...</span>`;
        }

        let syncedCount = 0;
        let uploadedPhotoCount = 0;
        const projectsToSave = new Set(ids.map(String));

        try {
            // 1. Upload queued offline JPEG blobs to Supabase Storage first and swap temporary URLs for permanent public URLs
            if (photoIds.length > 0 && window.db && window.db.storage) {
                const pendingPhotoRecs = await getAllPendingPhotoRecords();
                for (let i = 0; i < pendingPhotoRecs.length; i++) {
                    const ph = pendingPhotoRecs[i];
                    if (pill) {
                        pill.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>อัปโหลดรูปออฟไลน์ ${i + 1}/${pendingPhotoRecs.length}...</span>`;
                    }
                    try {
                        const { error: upErr } = await window.db.storage
                            .from('project-images')
                            .upload(ph.filePath, ph.blob, { contentType: 'image/jpeg', upsert: true });
                        if (upErr) {
                            console.warn('[OfflinePhotoOutbox] Upload retry pending:', upErr.message || upErr);
                            continue;
                        }
                        const { data: pub } = window.db.storage.from('project-images').getPublicUrl(ph.filePath);
                        const publicUrl = pub?.publicUrl;
                        if (!publicUrl) continue;

                        // Update live window.projects gallery item
                        const liveProj = Array.isArray(window.projects)
                            ? window.projects.find(x => String(x.id) === String(ph.projectId))
                            : null;
                        if (liveProj && Array.isArray(liveProj.gallery)) {
                            liveProj.gallery.forEach((g) => {
                                if (g && (g.offlinePhotoId === ph.id || (ph.clientEntryId && g.clientEntryId === ph.clientEntryId))) {
                                    g.url = publicUrl;
                                    delete g.offlinePhotoId;
                                }
                            });
                            await saveDirtyProject(liveProj, 'ซิงค์รูปถ่ายออฟไลน์');
                        }

                        projectsToSave.add(String(ph.projectId));
                        await deletePendingPhoto(ph.id);
                        uploadedPhotoCount++;
                    } catch (phErr) {
                        console.warn('[OfflinePhotoOutbox] Photo upload exception:', phErr);
                    }
                }
            }

            // 2. Sync all dirty and photo-updated projects to Supabase Cloud & PSCTM Dashboard
            for (const pid of projectsToSave) {
                if (!pid) continue;
                const ok = await window.saveProjects(pid);
                if (ok) {
                    syncedCount++;
                    const p = Array.isArray(window.projects) ? window.projects.find(x => String(x.id) === String(pid)) : null;
                    if (p && window.PCTSConstructionManager && typeof window.PCTSConstructionManager.syncProjectToDashboard === 'function') {
                        try { await window.PCTSConstructionManager.syncProjectToDashboard(p, { isNew: false }); } catch (_) { }
                    }
                }
            }
            if (syncedCount > 0 || uploadedPhotoCount > 0) {
                if (typeof window.saveProjectsLocalCache === 'function' && Array.isArray(window.projects)) {
                    try { window.saveProjectsLocalCache(window.projects); } catch (_) { }
                }
                if (typeof window.refreshActivePctsViews === 'function') window.refreshActivePctsViews();
                if (typeof Toastify === 'function') {
                    const detailTxt = [
                        syncedCount > 0 ? `${syncedCount} โครงการ` : '',
                        uploadedPhotoCount > 0 ? `รูปถ่าย ${uploadedPhotoCount} ภาพ` : ''
                    ].filter(Boolean).join(' • ');
                    Toastify({
                        text: `✅ ซิงค์ข้อมูลออฟไลน์ขึ้น Supabase Cloud เรียบร้อยแล้ว (${detailTxt})`,
                        duration: 4200,
                        close: true,
                        gravity: 'top',
                        position: 'right',
                        style: { background: 'linear-gradient(135deg, #10b981, #059669)', borderRadius: '10px', fontSize: '13px' }
                    }).showToast();
                }
            }
        } finally {
            isFlushing = false;
            renderPendingPill();
        }
    }

    window.addEventListener('online', () => {
        setTimeout(() => flushAll(false), 1200);
    });
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => renderPendingPill());
    } else {
        setTimeout(() => renderPendingPill(), 120);
    }

    return {
        saveDirtyProject,
        clearDirtyProject,
        enqueueOfflinePhoto,
        deletePendingPhoto,
        getAllPendingPhotoRecords,
        reconcileWithLoadedProjects,
        flushAll,
        getPendingCount: () => Object.keys(readMetaMap()).length + Object.keys(readPhotoMetaMap()).length,
        getPendingProjectCount: () => Object.keys(readMetaMap()).length,
        getPendingPhotoCount: () => Object.keys(readPhotoMetaMap()).length
    };
})();

window.migrateProjectBase64ImagesToStorage = async function (projectList) {
    if (!Array.isArray(projectList) || !window.db || !window.db.storage || navigator.onLine === false) return 0;
    let uploadedCount = 0;
    const MAX_PER_PASS = 6;
    const folderDate = new Date().toISOString().split('T')[0];

    const uploadDataUrl = async (dataUrl, prefix) => {
        if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/') || dataUrl.length < 512) return null;
        try {
            const res = await fetch(dataUrl);
            const blob = await res.blob();
            if (!blob || blob.size === 0) return null;
            const filePath = `offline-sync/${folderDate}/${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}.jpg`;
            const { error } = await window.withPctsTimeout(
                window.db.storage.from('project-images').upload(filePath, blob, {
                    contentType: blob.type || 'image/jpeg',
                    upsert: false
                }),
                10000,
                'อัปโหลดรูปภาพค้างซิงค์'
            );
            if (error) return null;
            const { data: pub } = window.db.storage.from('project-images').getPublicUrl(filePath);
            return pub?.publicUrl || null;
        } catch (_) {
            return null;
        }
    };

    for (const p of projectList) {
        if (!p || uploadedCount >= MAX_PER_PASS) break;
        if (Array.isArray(p.gallery)) {
            for (const g of p.gallery) {
                if (uploadedCount >= MAX_PER_PASS) break;
                if (g && typeof g.url === 'string' && g.url.startsWith('data:image/')) {
                    const pubUrl = await uploadDataUrl(g.url, `gal_p${p.id}`);
                    if (pubUrl) { g.url = pubUrl; uploadedCount++; }
                }
            }
        }
        if (Array.isArray(p.punchList)) {
            for (const pl of p.punchList) {
                if (uploadedCount >= MAX_PER_PASS) break;
                if (pl && typeof pl.beforePhoto === 'string' && pl.beforePhoto.startsWith('data:image/')) {
                    const pubUrl = await uploadDataUrl(pl.beforePhoto, `plb_p${p.id}`);
                    if (pubUrl) { pl.beforePhoto = pubUrl; uploadedCount++; }
                }
                if (uploadedCount < MAX_PER_PASS && pl && typeof pl.afterPhoto === 'string' && pl.afterPhoto.startsWith('data:image/')) {
                    const pubUrl = await uploadDataUrl(pl.afterPhoto, `pla_p${p.id}`);
                    if (pubUrl) { pl.afterPhoto = pubUrl; uploadedCount++; }
                }
            }
        }
        if (Array.isArray(p.beforeAfter)) {
            for (const ba of p.beforeAfter) {
                if (uploadedCount >= MAX_PER_PASS) break;
                if (ba && typeof ba.beforeUrl === 'string' && ba.beforeUrl.startsWith('data:image/')) {
                    const pubUrl = await uploadDataUrl(ba.beforeUrl, `bab_p${p.id}`);
                    if (pubUrl) { ba.beforeUrl = pubUrl; uploadedCount++; }
                }
                if (uploadedCount < MAX_PER_PASS && ba && typeof ba.afterUrl === 'string' && ba.afterUrl.startsWith('data:image/')) {
                    const pubUrl = await uploadDataUrl(ba.afterUrl, `baa_p${p.id}`);
                    if (pubUrl) { ba.afterUrl = pubUrl; uploadedCount++; }
                }
            }
        }
    }
    return uploadedCount;
};

window.exportFullSystemBackupJson = async function () {
    const role = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
    if (role !== 'admin') {
        alert('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถสำรองข้อมูลทั้งระบบได้');
        return;
    }
    const btn = document.getElementById('btnAdminFullBackup');
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังรวบรวมข้อมูลสำรอง...';
    }
    try {
        let projectsSnap = Array.isArray(window.projects) ? window.projects : [];
        let dashboardRows = [];
        let historyRows = [];
        let clsdRows = [];

        if (window.db && navigator.onLine !== false) {
            try {
                const pRes = await window.withPctsTimeout(window.db.from('projects').select('*').order('id', { ascending: true }), 10000);
                if (!pRes.error && Array.isArray(pRes.data) && pRes.data.length > 0) projectsSnap = pRes.data;
            } catch (_) { }
            try {
                const dRes = await window.withPctsTimeout(window.db.from('dashboard_data').select('*'), 10000);
                if (!dRes.error && Array.isArray(dRes.data)) dashboardRows = dRes.data;
            } catch (_) { }
            try {
                const hRes = await window.withPctsTimeout(window.db.from('dashboard_history').select('*').order('saved_at', { ascending: false }).limit(50), 8000);
                if (!hRes.error && Array.isArray(hRes.data)) historyRows = hRes.data;
            } catch (_) { }
            try {
                const cRes = await window.withPctsTimeout(window.db.from('clsd_projects').select('*'), 10000);
                if (!cRes.error && Array.isArray(cRes.data)) clsdRows = cRes.data;
            } catch (_) { }
        }

        if (!dashboardRows.length && window.appState?.data) {
            dashboardRows = [{ id: 'latest_local_cache', data: window.appState.data }];
        }
        if (!clsdRows.length) {
            try {
                const cachedClsd = JSON.parse(localStorage.getItem('pcts_clsd_sap_projects_cache_v2') || '[]');
                if (Array.isArray(cachedClsd)) clsdRows = cachedClsd;
            } catch (_) { }
        }

        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
        const backupPayload = {
            system: 'PEA Construction Tracking System (PCTS / PSCTM)',
            department: 'ผจส.กรย.(ก3) กฟก.3',
            version: window.PCTS_APP_VERSION || 'v8.48',
            exportedAtIso: now.toISOString(),
            exportedAtThai: typeof window.formatDateTimeBE === 'function' ? window.formatDateTimeBE(now) : now.toLocaleString('th-TH'),
            exportedBy: window.currentUserName || window.currentUserEmail || 'Admin',
            counts: {
                projects: projectsSnap.length,
                dashboardDataRows: dashboardRows.length,
                dashboardHistoryRows: historyRows.length,
                clsdProjects: clsdRows.length
            },
            tables: {
                projects: projectsSnap,
                dashboard_data: dashboardRows,
                dashboard_history: historyRows,
                clsd_projects: clsdRows
            }
        };

        const jsonStr = JSON.stringify(backupPayload, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `PCTS_Full_Backup_${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);

        if (window.PCTSAuditLog && typeof window.PCTSAuditLog.record === 'function') {
            window.PCTSAuditLog.record({
                module: 'project',
                action: 'export',
                targetName: `PCTS_Full_Backup_${stamp}.json`,
                summary: `สำรองข้อมูลทั้งระบบ (${projectsSnap.length} โครงการ, แดชบอร์ด/ผลงาน ${dashboardRows.length} ชุด, CLSD ${clsdRows.length} โครงการ)`
            });
        }
        if (typeof Toastify === 'function') {
            Toastify({
                text: `✅ ดาวน์โหลดไฟล์สำรองข้อมูลทั้งระบบ (PCTS_Full_Backup_${stamp}.json) เรียบร้อยแล้ว`,
                duration: 4200,
                close: true,
                gravity: 'top',
                position: 'right',
                style: { background: 'linear-gradient(135deg, #10b981, #059669)', borderRadius: '10px', fontSize: '13px' }
            }).showToast();
        }
    } catch (err) {
        console.error('Full system backup error:', err);
        alert('สำรองข้อมูลไม่สำเร็จ: ' + (err?.message || err));
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = origHtml || '<i class="fa-solid fa-database"></i> สำรองข้อมูลระบบ (.json)';
        }
    }
};

let projects = [];

window.loadProjects = async function () {
    try {
        const fetchProjectsOnce = () => window.withPctsTimeout(
            db.from('projects').select('*').order('id', { ascending: true }),
            10000,
            'โหลดข้อมูลโครงการ'
        );
        const fetchProjectsAnonFallback = async () => {
            const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/projects?select=*&order=id.asc`;
            const resp = await window.withPctsTimeout(
                fetch(url, {
                    cache: 'no-store',
                    headers: {
                        apikey: SUPABASE_KEY,
                        Authorization: `Bearer ${SUPABASE_KEY}`
                    }
                }),
                10000,
                'โหลดข้อมูลโครงการสำรอง'
            );
            if (!resp || !resp.ok) {
                throw new Error(`HTTP ${resp ? resp.status : 'error'}`);
            }
            const rows = await resp.json();
            return { data: Array.isArray(rows) ? rows : [], error: null };
        };
        let queryRes = null;
        try {
            queryRes = await fetchProjectsOnce();
            if (queryRes?.error && window.isTransientNetworkError(queryRes.error)) {
                await new Promise(r => setTimeout(r, 800));
                queryRes = await fetchProjectsOnce();
            }
            if (queryRes?.error) {
                // If localStorage held an expired/corrupt JWT causing 401/PGRST301, load public projects cleanly via anonKey
                try {
                    queryRes = await fetchProjectsAnonFallback();
                } catch (_) { }
            }
        } catch (firstErr) {
            if (window.isTransientNetworkError(firstErr)) {
                await new Promise(r => setTimeout(r, 800));
                try {
                    queryRes = await fetchProjectsOnce();
                } catch (_) {
                    queryRes = await fetchProjectsAnonFallback();
                }
            } else {
                queryRes = await fetchProjectsAnonFallback();
            }
        }
        const { data, error } = queryRes || {};
        if (error) throw error;

        if (data && data.length > 0) {
            projects = data.map(dbProj => {
                let pType = dbProj.type || 'จ้างเหมา';
                let pWorkType = dbProj.work_type || '';
                let pSupervisor = dbProj.supervisor || '';
                let pCommittee = dbProj.committee || '';
                let pCommittee1 = dbProj.committee1 || '';
                let pCommittee2 = dbProj.committee2 || '';
                let pCommittee3 = dbProj.committee3 || '';
                let pLatitude = (dbProj.latitude !== undefined && dbProj.latitude !== null && dbProj.latitude !== '') ? parseFloat(dbProj.latitude) : null;
                let pLongitude = (dbProj.longitude !== undefined && dbProj.longitude !== null && dbProj.longitude !== '') ? parseFloat(dbProj.longitude) : null;
                let pEndLatitude = (dbProj.end_latitude !== undefined && dbProj.end_latitude !== null && dbProj.end_latitude !== '') ? parseFloat(dbProj.end_latitude) : null;
                let pEndLongitude = (dbProj.end_longitude !== undefined && dbProj.end_longitude !== null && dbProj.end_longitude !== '') ? parseFloat(dbProj.end_longitude) : null;
                let pLineRoute = (dbProj.line_route && typeof dbProj.line_route === 'object') ? dbProj.line_route : null;
                let pDetails = dbProj.details || '';

                if (pDetails.includes('[WORKTYPE:')) {
                    const match = pDetails.match(/\[WORKTYPE:(.*?)\]/);
                    if (match) {
                        if (!pWorkType) pWorkType = match[1];
                        pDetails = pDetails.replace(match[0], '');
                    }
                }
                if (pDetails.includes('[TYPE:')) {
                    const match = pDetails.match(/\[TYPE:(.*?)\]/);
                    if (match) {
                        const tagType = (match[1] || '').trim();
                        if (tagType && (!dbProj.type || (dbProj.type === 'จ้างเหมา' && tagType !== 'จ้างเหมา'))) {
                            pType = tagType;
                        }
                        pDetails = pDetails.replace(match[0], '');
                    }
                }
                if (pDetails.includes('[SUP:')) {
                    const match = pDetails.match(/\[SUP:(.*?)\]/);
                    if (match) { if (!dbProj.supervisor) pSupervisor = match[1]; pDetails = pDetails.replace(match[0], ''); }
                }
                if (pDetails.includes('[COM1:')) {
                    const match1 = pDetails.match(/\[COM1:(.*?)\]/);
                    if (match1) { if (!dbProj.committee1) pCommittee1 = match1[1]; pDetails = pDetails.replace(match1[0], ''); }
                }
                if (pDetails.includes('[COM2:')) {
                    const match2 = pDetails.match(/\[COM2:(.*?)\]/);
                    if (match2) { if (!dbProj.committee2) pCommittee2 = match2[1]; pDetails = pDetails.replace(match2[0], ''); }
                }
                if (pDetails.includes('[COM3:')) {
                    const match3 = pDetails.match(/\[COM3:(.*?)\]/);
                    if (match3) { if (!dbProj.committee3) pCommittee3 = match3[1]; pDetails = pDetails.replace(match3[0], ''); }
                }
                if (pDetails.includes('[COM:')) {
                    const match = pDetails.match(/\[COM:(.*?)\]/);
                    if (match) { if (!dbProj.committee) pCommittee = match[1]; pDetails = pDetails.replace(match[0], ''); }
                }
                if (pDetails.includes('[LAT:')) {
                    const matchLat = pDetails.match(/\[LAT:(.*?)\]/);
                    if (matchLat) {
                        const parsedLat = parseFloat(matchLat[1]);
                        if ((pLatitude === null || isNaN(pLatitude)) && !isNaN(parsedLat)) pLatitude = parsedLat;
                        pDetails = pDetails.replace(matchLat[0], '');
                    }
                }
                if (pDetails.includes('[LNG:')) {
                    const matchLng = pDetails.match(/\[LNG:(.*?)\]/);
                    if (matchLng) {
                        const parsedLng = parseFloat(matchLng[1]);
                        if ((pLongitude === null || isNaN(pLongitude)) && !isNaN(parsedLng)) pLongitude = parsedLng;
                        pDetails = pDetails.replace(matchLng[0], '');
                    }
                }
                if (pDetails.includes('[ENDLAT:')) {
                    const matchEndLat = pDetails.match(/\[ENDLAT:(.*?)\]/);
                    if (matchEndLat) {
                        const parsedEndLat = parseFloat(matchEndLat[1]);
                        if ((pEndLatitude === null || isNaN(pEndLatitude)) && !isNaN(parsedEndLat)) pEndLatitude = parsedEndLat;
                        pDetails = pDetails.replace(matchEndLat[0], '');
                    }
                }
                if (pDetails.includes('[ENDLNG:')) {
                    const matchEndLng = pDetails.match(/\[ENDLNG:(.*?)\]/);
                    if (matchEndLng) {
                        const parsedEndLng = parseFloat(matchEndLng[1]);
                        if ((pEndLongitude === null || isNaN(pEndLongitude)) && !isNaN(parsedEndLng)) pEndLongitude = parsedEndLng;
                        pDetails = pDetails.replace(matchEndLng[0], '');
                    }
                }
                if (pDetails.includes('[ROUTE:')) {
                    try {
                        const matchRoute = pDetails.match(/\[ROUTE:([\s\S]*?)\]/);
                        if (matchRoute && matchRoute[1]) {
                            if (!pLineRoute) {
                                pLineRoute = JSON.parse(decodeURIComponent(matchRoute[1]));
                            }
                            pDetails = pDetails.replace(matchRoute[0], '');
                        }
                    } catch (_) { }
                }
                let pProjectYear = dbProj.project_year || '';
                if (pDetails.includes('[YEAR:')) {
                    const matchYr = pDetails.match(/\[YEAR:(.*?)\]/);
                    if (matchYr) {
                        if (!pProjectYear) pProjectYear = matchYr[1].trim();
                        pDetails = pDetails.replace(matchYr[0], '');
                    }
                }
                let pDashboardProgram = '';
                if (pDetails.includes('[PROG:')) {
                    const matchProg = pDetails.match(/\[PROG:(.*?)\]/);
                    if (matchProg) {
                        pDashboardProgram = matchProg[1].trim();
                        pDetails = pDetails.replace(matchProg[0], '');
                    }
                }
                let pWbs = dbProj.wbs || '';
                if (pDetails.includes('[WBS:')) {
                    const matchWbs = pDetails.match(/\[WBS:(.*?)\]/);
                    if (matchWbs) {
                        if (!pWbs) pWbs = matchWbs[1].trim();
                        pDetails = pDetails.replace(matchWbs[0], '');
                    }
                }
                let pCircuitKm = null;
                if (pDetails.includes('[KM:')) {
                    const matchKm = pDetails.match(/\[KM:(.*?)\]/);
                    if (matchKm) {
                        const parsedKm = parseFloat(matchKm[1]);
                        if (!isNaN(parsedKm)) pCircuitKm = parsedKm;
                        pDetails = pDetails.replace(matchKm[0], '');
                    }
                }
                let pSyncToDashboard = true;
                if (pDetails.includes('[DSYNC:')) {
                    const matchDsync = pDetails.match(/\[DSYNC:(.*?)\]/);
                    if (matchDsync) {
                        pSyncToDashboard = matchDsync[1].trim() !== '0';
                        pDetails = pDetails.replace(matchDsync[0], '');
                    }
                }

                // If committee1/2/3 not found separately, split from pCommittee
                if (!pCommittee1 && !pCommittee2 && !pCommittee3 && pCommittee) {
                    const parts = pCommittee.split(/[,/|\n]+/).map(s => s.trim()).filter(Boolean);
                    pCommittee1 = parts[0] || '';
                    pCommittee2 = parts[1] || '';
                    pCommittee3 = parts[2] || '';
                }
                const defProj = defaultProjects.find(dp => dp.id === dbProj.id);
                if (!pCommittee1 && defProj?.committee1) pCommittee1 = defProj.committee1;
                if (!pCommittee2 && defProj?.committee2) pCommittee2 = defProj.committee2;
                if (!pCommittee3 && defProj?.committee3) pCommittee3 = defProj.committee3;
                if (!pCommittee && defProj?.committee) pCommittee = defProj.committee;
                if (!pCommittee && (pCommittee1 || pCommittee2 || pCommittee3)) {
                    pCommittee = [pCommittee1, pCommittee2, pCommittee3].filter(Boolean).join(', ');
                }

                // Check localStorage cache for user-saved custom coordinates
                try {
                    const customCoords = JSON.parse(localStorage.getItem('pcts_custom_coords') || '{}');
                    if (customCoords[dbProj.id]) {
                        if ((pLatitude === null || isNaN(pLatitude)) && customCoords[dbProj.id].latitude !== undefined) {
                            pLatitude = customCoords[dbProj.id].latitude;
                        }
                        if ((pLongitude === null || isNaN(pLongitude)) && customCoords[dbProj.id].longitude !== undefined) {
                            pLongitude = customCoords[dbProj.id].longitude;
                        }
                        if ((pEndLatitude === null || isNaN(pEndLatitude)) && customCoords[dbProj.id].endLatitude !== undefined && customCoords[dbProj.id].endLatitude !== null) {
                            pEndLatitude = customCoords[dbProj.id].endLatitude;
                        }
                        if ((pEndLongitude === null || isNaN(pEndLongitude)) && customCoords[dbProj.id].endLongitude !== undefined && customCoords[dbProj.id].endLongitude !== null) {
                            pEndLongitude = customCoords[dbProj.id].endLongitude;
                        }
                        if (!pLineRoute && customCoords[dbProj.id].lineRoute) {
                            pLineRoute = customCoords[dbProj.id].lineRoute;
                        }
                    }
                } catch (e) {
                    console.warn('Error reading pcts_custom_coords in loadProjects:', e);
                }

                if ((pLatitude === null || isNaN(pLatitude)) && defProj?.latitude) pLatitude = defProj.latitude;
                if ((pLongitude === null || isNaN(pLongitude)) && defProj?.longitude) pLongitude = defProj.longitude;

                // --- EOT Handling (Respect empty list and saved state) ---
                let hasExplicitEot = false;
                let pEot = [];
                if (Array.isArray(dbProj.eot)) {
                    pEot = dbProj.eot;
                    hasExplicitEot = true;
                }
                if (pDetails.includes('[EOT:')) {
                    try {
                        const mEot = pDetails.match(/\[EOT:([\s\S]*?)\]/);
                        if (mEot && mEot[1]) {
                            const tagEot = JSON.parse(decodeURIComponent(mEot[1]));
                            if (!hasExplicitEot || (pEot.length === 0 && Array.isArray(tagEot) && tagEot.length > 0)) {
                                pEot = tagEot;
                                hasExplicitEot = true;
                            }
                            pDetails = pDetails.replace(mEot[0], '');
                        }
                    } catch (_) { }
                }
                if (!hasExplicitEot) {
                    try {
                        const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
                        const cp = cached.find(c => String(c.id) === String(dbProj.id));
                        if (cp && Array.isArray(cp.eot)) {
                            pEot = cp.eot;
                            hasExplicitEot = true;
                        }
                    } catch (_) { }
                }
                if (!hasExplicitEot && defProj?.eot) {
                    pEot = JSON.parse(JSON.stringify(defProj.eot));
                }

                // --- Punch List Handling (Respect empty list and saved state) ---
                let hasExplicitPunch = false;
                let pPunchList = [];
                if (Array.isArray(dbProj.punch_list)) {
                    pPunchList = dbProj.punch_list;
                    hasExplicitPunch = true;
                }
                if (pDetails.includes('[PUNCH:')) {
                    try {
                        const mPunch = pDetails.match(/\[PUNCH:([\s\S]*?)\]/);
                        if (mPunch && mPunch[1]) {
                            const tagPunch = JSON.parse(decodeURIComponent(mPunch[1]));
                            if (!hasExplicitPunch || (pPunchList.length === 0 && Array.isArray(tagPunch) && tagPunch.length > 0)) {
                                pPunchList = tagPunch;
                                hasExplicitPunch = true;
                            }
                            pDetails = pDetails.replace(mPunch[0], '');
                        }
                    } catch (_) { }
                }
                if (!hasExplicitPunch) {
                    try {
                        const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
                        const cp = cached.find(c => String(c.id) === String(dbProj.id));
                        if (cp && Array.isArray(cp.punchList)) {
                            pPunchList = cp.punchList;
                            hasExplicitPunch = true;
                        }
                    } catch (_) { }
                }
                if (!hasExplicitPunch && defProj?.punchList) {
                    pPunchList = JSON.parse(JSON.stringify(defProj.punchList));
                }

                // --- Before / After Handling (Respect empty list and saved state) ---
                let hasExplicitBeforeAfter = false;
                let pBeforeAfter = [];
                if (Array.isArray(dbProj.before_after)) {
                    pBeforeAfter = dbProj.before_after;
                    hasExplicitBeforeAfter = true;
                }
                if (pDetails.includes('[BA:')) {
                    try {
                        const mBA = pDetails.match(/\[BA:([\s\S]*?)\]/);
                        if (mBA && mBA[1]) {
                            const tagBA = JSON.parse(decodeURIComponent(mBA[1]));
                            if (!hasExplicitBeforeAfter || (pBeforeAfter.length === 0 && Array.isArray(tagBA) && tagBA.length > 0)) {
                                pBeforeAfter = tagBA;
                                hasExplicitBeforeAfter = true;
                            }
                            pDetails = pDetails.replace(mBA[0], '');
                        }
                    } catch (_) { }
                }
                if (!hasExplicitBeforeAfter) {
                    try {
                        const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
                        const cp = cached.find(c => String(c.id) === String(dbProj.id));
                        if (cp && Array.isArray(cp.beforeAfter)) {
                            pBeforeAfter = cp.beforeAfter;
                            hasExplicitBeforeAfter = true;
                        }
                    } catch (_) { }
                }
                if (!hasExplicitBeforeAfter && defProj?.beforeAfter) {
                    pBeforeAfter = JSON.parse(JSON.stringify(defProj.beforeAfter));
                }

                // --- Towers / Pole Matrix Handling (Respect empty list and saved state) ---
                let hasExplicitTowers = false;
                let pTowers = undefined;
                if (Array.isArray(dbProj.towers)) {
                    pTowers = dbProj.towers;
                    hasExplicitTowers = true;
                }
                if (pDetails.includes('[TOWERS:')) {
                    try {
                        const mTowers = pDetails.match(/\[TOWERS:([\s\S]*?)\]/);
                        if (mTowers && mTowers[1]) {
                            const tagTowers = JSON.parse(decodeURIComponent(mTowers[1]));
                            if (!hasExplicitTowers || (Array.isArray(pTowers) && pTowers.length === 0 && Array.isArray(tagTowers) && tagTowers.length > 0)) {
                                pTowers = tagTowers;
                                hasExplicitTowers = true;
                            }
                            pDetails = pDetails.replace(mTowers[0], '');
                        }
                    } catch (_) { }
                }
                if (!hasExplicitTowers) {
                    try {
                        const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
                        const cp = cached.find(c => String(c.id) === String(dbProj.id));
                        if (cp && Array.isArray(cp.towers)) {
                            pTowers = cp.towers;
                            hasExplicitTowers = true;
                        }
                    } catch (_) { }
                }
                if (!hasExplicitTowers && Array.isArray(defProj?.towers)) {
                    pTowers = JSON.parse(JSON.stringify(defProj.towers));
                }

                // Always strip all metadata tags so pDetails only contains clean user text
                pDetails = window.cleanProjectDetails(pDetails);

                return {
                    id: dbProj.id,
                    name: dbProj.name,
                    status: dbProj.status,
                    budget: dbProj.budget,
                    duration: dbProj.duration,
                    startDate: dbProj.start_date || defProj?.startDate,
                    endDate: dbProj.end_date || defProj?.endDate,
                    contractor: dbProj.contractor,
                    supervisor: pSupervisor,
                    committee: pCommittee,
                    committee1: pCommittee1,
                    committee2: pCommittee2,
                    committee3: pCommittee3,
                    latitude: pLatitude,
                    longitude: pLongitude,
                    endLatitude: pEndLatitude,
                    endLongitude: pEndLongitude,
                    lineRoute: pLineRoute,
                    details: pDetails,
                    projectYear: pProjectYear,
                    dashboardProgram: pDashboardProgram,
                    wbs: pWbs,
                    circuitKm: pCircuitKm,
                    syncToDashboard: pSyncToDashboard,
                    workType: pWorkType || window.inferProjectWorkType(dbProj),
                    type: pType,
                    tasks: dbProj.tasks || [],
                    gallery: (() => {
                        let gal = (dbProj.gallery && Array.isArray(dbProj.gallery) && dbProj.gallery.length > 0)
                            ? dbProj.gallery
                            : (defaultProjects.find(dp => dp.id === dbProj.id)?.gallery || []);
                        try {
                            const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
                            const cp = cached.find(c => c.id === dbProj.id);
                            if (cp && Array.isArray(cp.gallery) && cp.gallery.length > 0) {
                                const existingUrls = new Set(gal.map(g => g.url));
                                cp.gallery.forEach(cg => {
                                    if (cg && cg.url && !existingUrls.has(cg.url)) {
                                        gal.push(cg);
                                        existingUrls.add(cg.url);
                                    }
                                });
                            }
                        } catch (_) { }
                        return gal;
                    })(),
                    eot: pEot,
                    punchList: pPunchList,
                    beforeAfter: pBeforeAfter,
                    towers: pTowers,
                    updatedAt: dbProj.updated_at || null,
                    disbursement: (() => {
                        let disb = dbProj.disbursement || (defaultProjects.find(dp => dp.id === dbProj.id)?.disbursement || null);
                        if (disb) {
                            const defDisb = defaultProjects.find(dp => dp.id === dbProj.id)?.disbursement;
                            if ((!disb.plan || disb.plan.length === 0) && defDisb && defDisb.plan) {
                                disb.plan = JSON.parse(JSON.stringify(defDisb.plan));
                                disb.actual = defDisb.actual ? JSON.parse(JSON.stringify(defDisb.actual)) : [];
                            }
                        }
                        if (disb && disb.monthlyData && Object.keys(disb.monthlyData).length > 0) {
                            const mKeys = Object.keys(disb.monthlyData);
                            const monthOrder = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
                            mKeys.sort((a, b) => {
                                const partsA = a.split(' ');
                                const partsB = b.split(' ');
                                const mA = partsA[0];
                                const yA = partsA[1] || '0';
                                const mB = partsB[0];
                                const yB = partsB[1] || '0';
                                if (yA !== yB) return parseInt(yA) - parseInt(yB);
                                return monthOrder.indexOf(mA) - monthOrder.indexOf(mB);
                            });
                            const latestKey = mKeys[mKeys.length - 1];
                            const latestData = disb.monthlyData[latestKey];
                            if (latestData) {
                                disb.currentViewMonth = latestKey;
                                disb.items = latestData.items || [];
                                disb.budget = latestData.budget || 0;
                                disb.paidPrevYear = latestData.paidPrevYear || 0;
                                disb.paidCurrentYear = latestData.paidCurrentYear || 0;
                                disb.totalPaid = latestData.totalPaid || 0;
                                disb.commitment = latestData.commitment || 0;
                                disb.remaining = latestData.remaining || 0;
                            }
                        }
                        return disb;
                    })()
                };
            });
        } else {
            projects = defaultProjects;
            const { data: sessionData } = await db.auth.getSession();
            if (sessionData && sessionData.session) {
                await saveProjects();
            } else {
                console.log('ไม่พบข้อมูลโครงการในฐานข้อมูล และยังไม่ได้เข้าสู่ระบบ ระบบจะใช้ข้อมูลจำลองแสดงผลชั่วคราว');
            }
        }
        if (window.PCTSOfflineOutbox && typeof window.PCTSOfflineOutbox.reconcileWithLoadedProjects === 'function') {
            await window.PCTSOfflineOutbox.reconcileWithLoadedProjects(projects);
        }
        projects.forEach(p => window.captureProjectSyncSnapshot(p));
        window.projects = projects;
        window._pctsProjectsLoaded = true;
        if (typeof window.saveProjectsLocalCache === 'function') {
            window.saveProjectsLocalCache(projects);
        }
        if (window.PCTSOfflineOutbox && window.PCTSOfflineOutbox.getPendingCount() > 0) {
            setTimeout(() => window.PCTSOfflineOutbox.flushAll(false), 1500);
        }
        if (window.currentProjectViewData && window.currentProjectViewData.id !== undefined) {
            const refreshedView = projects.find(p => String(p.id) === String(window.currentProjectViewData.id));
            if (refreshedView) {
                window.currentProjectViewData = refreshedView;
            }
        }
        if (typeof window.renderDashboardYearOptions === 'function') {
            window.renderDashboardYearOptions();
        }
        if (typeof window.syncPsctmWithLiveProjects === 'function') {
            window.syncPsctmWithLiveProjects({ projects: projects, render: true, force: true });
        }
        try {
            window.dispatchEvent(new CustomEvent('pcts-projects-loaded', { detail: { count: projects.length } }));
        } catch (_) { }
    } catch (e) {
        try {
            const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
            if (Array.isArray(cached) && cached.length > 0) {
                projects = cached;
            }
        } catch (_) { }
        if (!projects || projects.length === 0) {
            projects = defaultProjects;
        }
        if (window.PCTSOfflineOutbox && typeof window.PCTSOfflineOutbox.reconcileWithLoadedProjects === 'function') {
            try { await window.PCTSOfflineOutbox.reconcileWithLoadedProjects(projects); } catch (_) { }
        }
        projects.forEach(p => window.captureProjectSyncSnapshot(p));
        window.projects = projects;
        window._pctsProjectsLoaded = true;
        console.warn('Supabase Load Warning (using local cache):', e?.message || e);
        if (typeof Toastify === 'function') {
            Toastify({
                text: '⚠️ เชื่อมต่อ Cloud ช้าหรือออฟไลน์ชั่วคราว — กำลังแสดงข้อมูลล่าสุดที่บันทึกในเครื่อง',
                duration: 4500,
                close: true,
                gravity: 'top',
                position: 'right',
                style: { background: 'linear-gradient(135deg, #f59e0b, #d97706)', borderRadius: '10px', fontSize: '13px' }
            }).showToast();
        }
        if (typeof window.renderDashboardYearOptions === 'function') {
            window.renderDashboardYearOptions();
        }
        if (typeof window.renderTables === 'function') {
            window.renderTables();
        } else {
            renderAdminProjects();
        }
        if (typeof window.syncPsctmWithLiveProjects === 'function') {
            window.syncPsctmWithLiveProjects({ projects: projects, render: true, force: true });
        }
        try {
            window.dispatchEvent(new CustomEvent('pcts-projects-loaded', { detail: { count: projects.length } }));
        } catch (_) { }
    }
};

// [Modularized] Admin User & Permission Management extracted to admin-users.js

window.formatCloudSaveErrorThai = function (err) {
    const raw = String(err?.message || err?.details || err || '').trim();
    const code = String(err?.code || '').trim();
    const low = raw.toLowerCase();
    if (
        code === '42501' ||
        code === 'PGRST301' ||
        low.includes('row-level security') ||
        low.includes('jwt') ||
        low.includes('unauthorized') ||
        low.includes('not authenticated') ||
        low.includes('auth session missing') ||
        low.includes('เซสชัน')
    ) {
        return 'เซสชันเข้าสู่ระบบ Cloud หมดอายุหรือยังไม่ได้เข้าสู่ระบบ กรุณากดเข้าสู่ระบบใหม่อีกครั้ง';
    }
    if (low.includes('failed to fetch') || low.includes('network') || low.includes('timeout') || low.includes('load failed')) {
        return 'การเชื่อมต่ออินเทอร์เน็ตขัดข้องหรือช้ากว่ากำหนด กรุณาลองใหม่อีกครั้ง';
    }
    return raw || 'ไม่สามารถเชื่อมต่อฐานข้อมูล Cloud ได้';
};

window.ensureCloudAuthSession = async function () {
    if (!window.db || !window.db.auth) {
        return { hasSession: false, session: null, reason: 'no_client' };
    }
    try {
        const { data } = await window.db.auth.getSession();
        let session = data?.session || null;
        if (session) {
            const nowSec = Math.floor(Date.now() / 1000);
            const expSec = Number(session.expires_at || 0);
            if (expSec > 0 && expSec - nowSec < 90) {
                try {
                    const { data: refData } = await window.db.auth.refreshSession();
                    if (refData?.session) session = refData.session;
                } catch (_) { }
            }
            window._pctsHasSupabaseSession = true;
            return { hasSession: true, session, reason: 'ok' };
        }
        // Try silent refresh once in case mobile browser suspended before token rotation
        try {
            const { data: refData } = await window.db.auth.refreshSession();
            if (refData?.session) {
                window._pctsHasSupabaseSession = true;
                return { hasSession: true, session: refData.session, reason: 'refreshed' };
            }
        } catch (_) { }
        window._pctsHasSupabaseSession = false;
        return { hasSession: false, session: null, reason: 'no_session' };
    } catch (err) {
        return { hasSession: false, session: null, reason: err?.message || 'session_check_error' };
    }
};

window.saveProjects = async function (projectId = null) {
    try {
        // Stamp local save to let realtime-sync know this client initiated the change
        window._pctsLastLocalSave = { projectId: projectId, timestamp: Date.now() };

        // Ensure memory synchronization from currentProjectViewData WITHOUT clobbering newer edits on projects[idx]
        if (window.currentProjectViewData && projectId !== null && projectId !== undefined) {
            const currentProj = window.currentProjectViewData;
            if (String(currentProj.id) === String(projectId)) {
                const idx = projects.findIndex(p => String(p.id) === String(projectId));
                if (idx !== -1 && projects[idx] !== currentProj) {
                    const targetProj = projects[idx];
                    const targetSnap = targetProj._syncSnapshot;
                    const viewSnap = currentProj._syncSnapshot;
                    const syncFields = ['punchList', 'beforeAfter', 'eot', 'towers', 'lineRoute', 'gallery', 'tasks', 'details'];
                    syncFields.forEach(key => {
                        const curVal = currentProj[key];
                        const tgtVal = targetProj[key];
                        if (curVal === tgtVal) return;
                        const curSer = JSON.stringify(curVal ?? null);
                        const tgtSer = JSON.stringify(tgtVal ?? null);
                        const targetChanged = targetSnap && targetSnap[key] !== undefined ? (tgtSer !== targetSnap[key]) : false;
                        const viewChanged = viewSnap && viewSnap[key] !== undefined ? (curSer !== viewSnap[key]) : false;
                        // Only pull from currentProj if currentProj was modified and targetProj was NOT modified
                        if (viewChanged && !targetChanged) {
                            targetProj[key] = curVal;
                        }
                    });
                    // Re-bind currentProjectViewData to the canonical projects[idx] object
                    window.currentProjectViewData = targetProj;
                }
                if (window.projects && window.projects !== projects) {
                    const wIdx = window.projects.findIndex(p => String(p.id) === String(projectId));
                    if (wIdx !== -1 && idx !== -1) {
                        window.projects[wIdx] = projects[idx];
                    }
                }
            }
        }

        const allProjects = (window.projects && window.projects.length) ? window.projects : projects;
        let targetProjects = allProjects;
        if (projectId !== null && projectId !== undefined) {
            targetProjects = allProjects.filter(p => String(p.id) === String(projectId));
            if (targetProjects.length === 0) targetProjects = allProjects;
        }

        // Concurrent Merge Protection: before saving a single project, reconcile untouched/concurrently-added fields from remote DB
        if (projectId !== null && projectId !== undefined && targetProjects.length === 1 && window.db) {
            const localProj = targetProjects[0];
            const snap = localProj._syncSnapshot;
            if (snap) {
                try {
                    const remoteRes = await Promise.race([
                        db.from('projects').select('*').eq('id', projectId).maybeSingle(),
                        new Promise(resolve => setTimeout(() => resolve({ data: null }), 3500))
                    ]);
                    const remote = remoteRes && remoteRes.data ? remoteRes.data : null;
                    if (remote && (!snap.updatedAt || !remote.updated_at || remote.updated_at !== snap.updatedAt)) {
                        const fieldMappings = [
                            {
                                localKey: 'tasks',
                                dbKey: 'tasks',
                                defVal: [],
                                itemMerge: {
                                    origMap: snap.taskMap,
                                    getKey: (t) => (t && t.id !== undefined && t.id !== null) ? String(t.id) : '',
                                    getTs: (t) => Date.parse(t?.updatedAt || '') || 0,
                                    afterMerge: () => {
                                        if (typeof window.syncProjectStatusFromTasks === 'function') {
                                            window.syncProjectStatusFromTasks(localProj, { promoteToActive: false });
                                        }
                                    }
                                }
                            },
                            {
                                localKey: 'gallery',
                                dbKey: 'gallery',
                                defVal: [],
                                idSet: snap.galleryKeys,
                                getKey: g => g?.clientEntryId ? `cid:${g.clientEntryId}` : `${g?.url || ''}|${g?.date || ''}|${g?.desc || ''}`
                            },
                            { localKey: 'eot', dbKey: 'eot', defVal: [], idSet: snap.eotIds, getKey: x => String(x?.id ?? '') },
                            { localKey: 'punchList', dbKey: 'punch_list', defVal: [], idSet: snap.punchIds, getKey: x => String(x?.id ?? '') },
                            { localKey: 'beforeAfter', dbKey: 'before_after', defVal: [], idSet: snap.baIds, getKey: x => String(x?.id ?? '') },
                            {
                                localKey: 'towers',
                                dbKey: 'towers',
                                defVal: [],
                                itemMerge: {
                                    origMap: snap.towerMap,
                                    getKey: (tw) => String(tw?.id || tw?.towerNo || '').trim().toUpperCase(),
                                    getTs: (tw) => Number(tw?.updatedAtMs || Date.parse(tw?.updatedAt || '') || 0),
                                    afterMerge: () => {
                                        if (typeof window.sortTowersAsc === 'function') {
                                            window.sortTowersAsc(localProj.towers);
                                        }
                                    }
                                }
                            },
                            { localKey: 'lineRoute', dbKey: 'line_route', defVal: null, idSet: null },
                            { localKey: 'disbursement', dbKey: 'disbursement', defVal: null, idSet: null }
                        ];

                        fieldMappings.forEach(({ localKey, dbKey, defVal, idSet, getKey, itemMerge }) => {
                            if (remote[dbKey] === undefined || remote[dbKey] === null) return;
                            const currentSerialized = JSON.stringify(localProj[localKey] ?? defVal);
                            const localModified = currentSerialized !== snap[localKey];

                            if (!localModified) {
                                // This client did NOT touch this field -> adopt latest remote value so we never overwrite another user's update
                                localProj[localKey] = remote[dbKey];
                            } else if (itemMerge && Array.isArray(localProj[localKey]) && Array.isArray(remote[dbKey])) {
                                // Three-way per-item merge (WBS tasks & Pole Matrix towers) so 2 engineers editing different tasks/poles never overwrite each other
                                localProj[localKey] = window.mergeProjectItemsByKey(
                                    localProj[localKey],
                                    remote[dbKey],
                                    itemMerge.origMap,
                                    itemMerge.getKey,
                                    itemMerge.getTs
                                );
                                if (typeof itemMerge.afterMerge === 'function') itemMerge.afterMerge();
                            } else if (idSet && getKey && Array.isArray(localProj[localKey]) && Array.isArray(remote[dbKey])) {
                                // Both local and remote modified this array -> preserve any brand-new items added by another user
                                const currentKeys = new Set(localProj[localKey].map(getKey));
                                remote[dbKey].forEach(remItem => {
                                    const k = getKey(remItem);
                                    if (k && !idSet.has(k) && !currentKeys.has(k)) {
                                        localProj[localKey].push(remItem);
                                        currentKeys.add(k);
                                    }
                                });
                            }

                            if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(projectId)) {
                                window.currentProjectViewData[localKey] = localProj[localKey];
                                if (localKey === 'tasks') {
                                    window.currentProjectViewData.status = localProj.status;
                                }
                            }
                        });
                    }
                } catch (mergeErr) {
                    console.warn('[ConcurrentMerge] Skipped pre-save remote check:', mergeErr);
                }
            }
        }

        // Cache custom coordinates and projects in localStorage immediately
        try {
            const customCoords = JSON.parse(localStorage.getItem('pcts_custom_coords') || '{}');
            targetProjects.forEach(p => {
                if ((p.latitude !== null && p.latitude !== undefined && !isNaN(p.latitude) &&
                    p.longitude !== null && p.longitude !== undefined && !isNaN(p.longitude)) ||
                    (p.endLatitude !== null && p.endLatitude !== undefined && !isNaN(p.endLatitude))) {
                    customCoords[p.id] = {
                        latitude: (p.latitude !== null && p.latitude !== undefined && !isNaN(p.latitude)) ? parseFloat(p.latitude) : null,
                        longitude: (p.longitude !== null && p.longitude !== undefined && !isNaN(p.longitude)) ? parseFloat(p.longitude) : null,
                        endLatitude: (p.endLatitude !== null && p.endLatitude !== undefined && !isNaN(p.endLatitude)) ? parseFloat(p.endLatitude) : null,
                        endLongitude: (p.endLongitude !== null && p.endLongitude !== undefined && !isNaN(p.endLongitude)) ? parseFloat(p.endLongitude) : null,
                        lineRoute: p.lineRoute || null
                    };
                }
            });
            localStorage.setItem('pcts_custom_coords', JSON.stringify(customCoords));
            window.saveProjectsLocalCache(allProjects);
        } catch (e) {
            console.warn('Error saving pcts_custom_coords:', e);
        }

        // Helper to build safe legacy tag fallback (strips oversized Base64 strings so details column never bloats)
        const buildLegacyDetailsWithTags = (p, scalarTagPrefix, cleanDetails) => {
            const stripHeavyBase64 = (arr) => {
                if (!Array.isArray(arr)) return [];
                return arr.map(item => {
                    if (!item || typeof item !== 'object') return item;
                    const copy = { ...item };
                    for (const k of Object.keys(copy)) {
                        if (typeof copy[k] === 'string' && copy[k].startsWith('data:image/') && copy[k].length > 2048) {
                            copy[k] = '';
                        }
                    }
                    return copy;
                });
            };
            let eotTag = '';
            if (p.eot !== undefined && p.eot !== null) {
                try { eotTag = `[EOT:${encodeURIComponent(JSON.stringify(p.eot))}]`; } catch (_) { }
            }
            let punchTag = '';
            if (p.punchList !== undefined && p.punchList !== null) {
                try { punchTag = `[PUNCH:${encodeURIComponent(JSON.stringify(stripHeavyBase64(p.punchList)))}]`; } catch (_) { }
            }
            let baTag = '';
            if (p.beforeAfter !== undefined && p.beforeAfter !== null) {
                try { baTag = `[BA:${encodeURIComponent(JSON.stringify(stripHeavyBase64(p.beforeAfter)))}]`; } catch (_) { }
            }
            let towerTag = '';
            if (p.towers !== undefined && p.towers !== null) {
                try { towerTag = `[TOWERS:${encodeURIComponent(JSON.stringify(p.towers))}]`; } catch (_) { }
            }
            let routeTag = '';
            if (p.lineRoute && typeof p.lineRoute === 'object' && Array.isArray(p.lineRoute.path) && p.lineRoute.path.length >= 2) {
                try { routeTag = `[ROUTE:${encodeURIComponent(JSON.stringify(p.lineRoute))}]`; } catch (_) { }
            }
            return `${scalarTagPrefix}${routeTag}${eotTag}${punchTag}${baTag}${towerTag}${cleanDetails}`;
        };

        // Ensure active Supabase JWT before attempting cloud write (prevents cryptic RLS 401 errors on mobile)
        const authCheck = (typeof window.ensureCloudAuthSession === 'function')
            ? await window.ensureCloudAuthSession()
            : { hasSession: true };
        if (!authCheck.hasSession) {
            throw new Error('เซสชันเข้าสู่ระบบ Cloud หมดอายุหรือยังไม่ได้เข้าสู่ระบบ กรุณากดเข้าสู่ระบบใหม่อีกครั้ง');
        }

        // Auto-migrate any offline-captured Base64 images to project-images Storage before writing JSONB rows
        if (typeof window.migrateProjectBase64ImagesToStorage === 'function') {
            const migratedImgs = await window.migrateProjectBase64ImagesToStorage(targetProjects);
            if (migratedImgs > 0) {
                window.saveProjectsLocalCache(allProjects);
            }
        }

        const dbProjects = targetProjects.map(p => {
            // Strip any existing tag prefixes from details to avoid tag duplicates
            let cleanDetails = window.cleanProjectDetails(p.details);

            const latStr = (p.latitude !== null && p.latitude !== undefined && !isNaN(p.latitude)) ? p.latitude : '';
            const lngStr = (p.longitude !== null && p.longitude !== undefined && !isNaN(p.longitude)) ? p.longitude : '';
            const endLatStr = (p.endLatitude !== null && p.endLatitude !== undefined && !isNaN(p.endLatitude)) ? p.endLatitude : '';
            const endLngStr = (p.endLongitude !== null && p.endLongitude !== undefined && !isNaN(p.endLongitude)) ? p.endLongitude : '';
            const endCoordsTagStr = (endLatStr !== '' || endLngStr !== '') ? `[ENDLAT:${endLatStr}][ENDLNG:${endLngStr}]` : '';
            const yearStr = p.projectYear ? `[YEAR:${p.projectYear}]` : '';
            const progTagStr = p.dashboardProgram ? `[PROG:${p.dashboardProgram}]` : '';
            const wbsTagStr = p.wbs ? `[WBS:${p.wbs}]` : '';
            const kmTagStr = (p.circuitKm !== null && p.circuitKm !== undefined && p.circuitKm !== '' && !isNaN(Number(p.circuitKm))) ? `[KM:${Number(p.circuitKm)}]` : '';
            const dsyncTagStr = (p.syncToDashboard === false) ? '[DSYNC:0]' : '';
            const validLineRoute = (p.lineRoute && typeof p.lineRoute === 'object' && Array.isArray(p.lineRoute.path) && p.lineRoute.path.length >= 2) ? p.lineRoute : null;

            const pWorkType = p.workType || window.inferProjectWorkType(p) || 'งานสถานีไฟฟ้าถาวร';
            // Primary save writes directly to native columns and keeps details lightweight (no heavy JSONB blobs)
            const scalarTagPrefix = `[WORKTYPE:${pWorkType}][TYPE:${p.type || 'จ้างเหมา'}][SUP:${p.supervisor || ''}][COM:${p.committee || ''}][COM1:${p.committee1 || ''}][COM2:${p.committee2 || ''}][COM3:${p.committee3 || ''}][LAT:${latStr}][LNG:${lngStr}]${endCoordsTagStr}${yearStr}${progTagStr}${wbsTagStr}${kmTagStr}${dsyncTagStr}`;

            const row = {
                id: p.id,
                name: p.name,
                work_type: pWorkType,
                project_year: p.projectYear || null,
                type: p.type || 'จ้างเหมา',
                supervisor: p.supervisor || '',
                committee: p.committee || '',
                committee1: p.committee1 || '',
                committee2: p.committee2 || '',
                committee3: p.committee3 || '',
                latitude: (latStr !== '') ? parseFloat(latStr) : null,
                longitude: (lngStr !== '') ? parseFloat(lngStr) : null,
                end_latitude: (endLatStr !== '') ? parseFloat(endLatStr) : null,
                end_longitude: (endLngStr !== '') ? parseFloat(endLngStr) : null,
                line_route: validLineRoute,
                status: p.status,
                budget: p.budget || '',
                duration: p.duration || '',
                start_date: p.startDate || null,
                end_date: p.endDate || null,
                contractor: p.contractor || '',
                details: `${scalarTagPrefix}${cleanDetails}`,
                tasks: p.tasks || [],
                gallery: p.gallery || [],
                eot: p.eot || [],
                punch_list: p.punchList || [],
                before_after: p.beforeAfter || [],
                towers: p.towers || [],
                disbursement: p.disbursement || null,
                updated_at: new Date().toISOString()
            };
            Object.defineProperty(row, '_legacyDetails', {
                value: buildLegacyDetailsWithTags(p, scalarTagPrefix, cleanDetails),
                enumerable: false
            });
            return row;
        });

        if (!window._pctsMissingDbColumns) {
            window._pctsMissingDbColumns = new Set();
        }
        const tagBackedCols = new Set(['eot', 'punch_list', 'before_after', 'towers', 'line_route']);
        const extractMissingColName = (errorObj) => {
            const msg = String(errorObj?.message || '');
            const m1 = msg.match(/Could not find the '([^']+)' column/i);
            if (m1 && m1[1]) return m1[1];
            const m2 = msg.match(/column "([^"]+)" of relation/i);
            if (m2 && m2[1]) return m2[1];
            const m3 = msg.match(/column '([^']+)' of relation/i);
            if (m3 && m3[1]) return m3[1];
            return null;
        };
        const buildPayloadForSchema = (rows) => {
            const needLegacyTags = Array.from(window._pctsMissingDbColumns).some(c => tagBackedCols.has(c));
            return rows.map(r => {
                const copy = { ...r };
                if (needLegacyTags && r._legacyDetails) {
                    copy.details = r._legacyDetails;
                }
                window._pctsMissingDbColumns.forEach(col => {
                    delete copy[col];
                });
                return copy;
            });
        };
        const execDbOpWithRetry = async (opFn) => {
            try {
                const first = await window.withPctsTimeout(opFn(), 12000, 'บันทึกข้อมูลขึ้น Cloud');
                if (first?.error && window.isTransientNetworkError(first.error)) {
                    await new Promise(r => setTimeout(r, 750));
                    return await window.withPctsTimeout(opFn(), 12000, 'บันทึกข้อมูลขึ้น Cloud');
                }
                return first;
            } catch (opErr) {
                if (window.isTransientNetworkError(opErr)) {
                    await new Promise(r => setTimeout(r, 750));
                    return await window.withPctsTimeout(opFn(), 12000, 'บันทึกข้อมูลขึ้น Cloud');
                }
                return { data: null, error: opErr };
            }
        };

        const runSchemaSafeWrite = async (rows, singleProjectId) => {
            let res = null;
            for (let attempt = 0; attempt < 16; attempt++) {
                const payload = buildPayloadForSchema(rows);
                if (singleProjectId !== null && singleProjectId !== undefined && payload.length === 1) {
                    // 1. Try UPDATE first so both Editor and Admin pass UPDATE RLS without triggering INSERT RLS
                    res = await execDbOpWithRetry(() => db.from('projects').update(payload[0]).eq('id', singleProjectId).select('id'));
                    if (!res.error && Array.isArray(res.data) && res.data.length > 0) {
                        return res;
                    }
                    // 2. If 0 rows matched (brand-new project not yet in DB, or RLS filtered), fall back to UPSERT
                    if (!res.error && (!res.data || res.data.length === 0)) {
                        res = await execDbOpWithRetry(() => db.from('projects').upsert(payload, { onConflict: 'id' }).select('id'));
                        if (!res.error && (!res.data || res.data.length === 0)) {
                            return {
                                data: null,
                                error: new Error('ไม่สามารถบันทึกขึ้นฐานข้อมูล Cloud ได้ (ไม่มีสิทธิ์แก้ไขหรือเซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่)')
                            };
                        }
                        if (!res.error) return res;
                    }
                } else {
                    res = await execDbOpWithRetry(() => db.from('projects').upsert(payload, { onConflict: 'id' }).select('id'));
                    if (!res.error) return res;
                }

                const isSchemaErr = res.error.code === 'PGRST204' ||
                    res.error.message?.includes('column') ||
                    res.error.message?.includes('schema cache');
                if (!isSchemaErr) return res;

                const missingCol = extractMissingColName(res.error);
                if (missingCol && !window._pctsMissingDbColumns.has(missingCol)) {
                    window._pctsMissingDbColumns.add(missingCol);
                    console.warn(`[saveProjects] Column '${missingCol}' not in DB schema, stripping only this column and retrying.`);
                    continue;
                }
                // Unknown schema error without a specific column name -> fall back to legacy column strip
                const legacyRows = rows.map(dp => {
                    const legacy = { ...dp, details: dp._legacyDetails || dp.details };
                    delete legacy.work_type; delete legacy.project_year;
                    delete legacy.supervisor; delete legacy.committee;
                    delete legacy.committee1; delete legacy.committee2; delete legacy.committee3;
                    delete legacy.latitude; delete legacy.longitude;
                    delete legacy.end_latitude; delete legacy.end_longitude; delete legacy.line_route;
                    delete legacy.eot; delete legacy.punch_list; delete legacy.before_after;
                    delete legacy.towers; delete legacy.updated_at;
                    return legacy;
                });
                if (singleProjectId !== null && singleProjectId !== undefined && legacyRows.length === 1) {
                    const updRes = await db.from('projects').update(legacyRows[0]).eq('id', singleProjectId).select('id');
                    if (!updRes.error && Array.isArray(updRes.data) && updRes.data.length > 0) return updRes;
                }
                return await db.from('projects').upsert(legacyRows, { onConflict: 'id' }).select('id');
            }
            return res;
        };

        // Suppress self-echo Realtime notification for every save caller (editorForm, projectForm, adminForm, etc.)
        window._pctsLastLocalSave = { projectId: projectId ?? null, timestamp: Date.now() };

        let err = null;
        if (projectId && dbProjects.length > 0) {
            const res = await runSchemaSafeWrite([dbProjects[0]], projectId);
            err = res?.error || null;
        } else {
            const res = await runSchemaSafeWrite(dbProjects, null);
            err = res?.error || null;
        }

        if (err) throw err;
        window._pctsLastSaveError = '';
        if (window.PCTSOfflineOutbox) {
            for (const p of targetProjects) {
                await window.PCTSOfflineOutbox.clearDirtyProject(p.id);
            }
        }
        const savedNowIso = new Date().toISOString();
        if (!window._pctsAuditPrevState) window._pctsAuditPrevState = {};
        targetProjects.forEach(p => {
            p.updatedAt = savedNowIso;
            try {
                if (window.PCTSAuditLog && typeof window.PCTSAuditLog.record === 'function') {
                    const prog = calculateProjectProgress(p);
                    const nextPct = `${(Number(prog?.actual) || 0).toFixed(2)}%`;
                    const prev = window._pctsAuditPrevState[p.id];
                    const nextSummary = `บันทึกอัปเดตข้อมูลโครงการ/แผนงาน WBS (สถานะ: ${p.status || '-'}, รูปภาพ: ${(p.gallery || []).length} รูป)`;
                    window.PCTSAuditLog.record({
                        module: 'project',
                        action: prev ? 'update' : 'save',
                        targetName: p.name || `โครงการ #${p.id}`,
                        summary: nextSummary,
                        beforeVal: prev ? prev.pct : '',
                        afterVal: nextPct
                    });
                    window._pctsAuditPrevState[p.id] = { pct: nextPct, status: p.status || '' };
                }
            } catch (_) { }
            window.captureProjectSyncSnapshot(p);
        });
        if (typeof window.syncPsctmWithLiveProjects === 'function') {
            window.syncPsctmWithLiveProjects({ projects: allProjects, render: true, force: true });
        }
        try {
            const syncEvt = { type: 'PCTS_PROJECTS_UPDATED', projectId: projectId, timestamp: Date.now() };
            if (window.BroadcastChannel) {
                const bc = new BroadcastChannel('pea_dashboard_channel');
                bc.postMessage(syncEvt);
                bc.close();
            }
            localStorage.setItem('pcts_projects_sync_event', JSON.stringify(syncEvt));
        } catch (_) { }
        return true;
    } catch (e) {
        const errDetail = e?.message || (typeof e === 'object' ? JSON.stringify(e) : String(e || ''));
        console.error('Supabase Save Error:', errDetail);
        window._pctsLastSaveError = (typeof window.formatCloudSaveErrorThai === 'function')
            ? window.formatCloudSaveErrorThai(e)
            : (errDetail || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้');
        // Persist unsynced target projects into IndexedDB Offline Outbox so page reloads never lose field updates
        try {
            const allList = (window.projects && window.projects.length) ? window.projects : projects;
            const failedTargets = (projectId !== null && projectId !== undefined)
                ? allList.filter(p => String(p.id) === String(projectId))
                : allList;
            if (window.PCTSOfflineOutbox && failedTargets.length > 0) {
                for (const fp of failedTargets) {
                    await window.PCTSOfflineOutbox.saveDirtyProject(fp, window._pctsLastSaveError);
                }
            }
        } catch (_) { }
        return false;
    }
};

// Quota-safe localStorage project cache helper (prevents mobile stale cache across reloads)
window.saveProjectsLocalCache = function (list) {
    if (!Array.isArray(list) || list.length === 0) return;
    try {
        localStorage.setItem('pcts_projects_cache', JSON.stringify(list));
    } catch (quotaErr) {
        try {
            const stripB64 = (val) => (typeof val === 'string' && val.startsWith('data:image/') && val.length > 2048) ? '' : val;
            const lightProjects = list.map(p => ({
                ...p,
                gallery: Array.isArray(p.gallery) ? p.gallery.map(g => ({ ...g, url: stripB64(g.url) })).filter(g => g.url) : [],
                punchList: Array.isArray(p.punchList) ? p.punchList.map(pl => ({ ...pl, beforePhoto: stripB64(pl.beforePhoto), afterPhoto: stripB64(pl.afterPhoto) })) : [],
                beforeAfter: Array.isArray(p.beforeAfter) ? p.beforeAfter.map(ba => ({ ...ba, beforeUrl: stripB64(ba.beforeUrl), afterUrl: stripB64(ba.afterUrl) })) : []
            }));
            localStorage.setItem('pcts_projects_cache', JSON.stringify(lightProjects));
        } catch (_) { }
    }
};

// Compute raw weighted task progress without status === 'แล้วเสร็จ' override
window.computeRawTasksProgress = function (p) {
    if (!p || !Array.isArray(p.tasks) || p.tasks.length === 0) {
        return { hasTasks: false, totalWeight: 0, actual: 0, plan: 0 };
    }
    let totalWeight = 0;
    let totalActualWeighted = 0;
    let totalPlanWeighted = 0;
    const now = new Date();

    p.tasks.forEach(t => {
        const w = parseFloat(t.weight) || 0;
        totalWeight += w;
        totalActualWeighted += ((parseFloat(t.actual) || 0) * w) / 100;

        let planPercent = 0;
        if (t.startDate && t.endDate) {
            const start = new Date(t.startDate);
            const end = new Date(t.endDate);
            if (now >= end) {
                planPercent = 100;
            } else if (now > start) {
                const totalDuration = end - start;
                const elapsed = now - start;
                planPercent = (elapsed / totalDuration) * 100;
            }
        }
        totalPlanWeighted += (planPercent * w) / 100;
    });

    if (totalWeight <= 0) {
        return { hasTasks: true, totalWeight: 0, actual: 0, plan: 0 };
    }
    const actual = Math.max(0, Math.min(100, (totalActualWeighted / totalWeight) * 100));
    const plan = Math.max(0, Math.min(100, (totalPlanWeighted / totalWeight) * 100));
    return { hasTasks: true, totalWeight, actual, plan };
};

// Synchronize project status deterministically whenever WBS sub-tasks are added, edited, deleted, or reported
window.syncProjectStatusFromTasks = function (p, options = {}) {
    if (!p || !Array.isArray(p.tasks) || p.tasks.length === 0) return false;
    const raw = window.computeRawTasksProgress(p);
    if (!raw.hasTasks || raw.totalWeight <= 0) return false;

    const prevStatus = p.status || '';
    const pct = parseFloat(raw.actual.toFixed(2));
    const preConstructionStatuses = new Set([
        '',
        'อยู่ระหว่างจัดจ้าง',
        'อยู่ระหว่างออกแบบประมาณการ',
        'ออกแบบประมาณการ',
        'อยู่ระหว่างรองบประมาณ',
        'รองบประมาณ'
    ]);

    if (pct >= 100) {
        p.status = 'แล้วเสร็จ';
    } else if (prevStatus === 'แล้วเสร็จ') {
        p.status = 'อยู่ระหว่างก่อสร้าง';
    } else if (pct > 0 && options.promoteToActive !== false && preConstructionStatuses.has(prevStatus)) {
        p.status = 'อยู่ระหว่างก่อสร้าง';
    }

    if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(p.id)) {
        window.currentProjectViewData.status = p.status;
        window.currentProjectViewData.tasks = p.tasks;
    }
    return p.status !== prevStatus;
};

// Unified view refresher for local saves, realtime updates, and mobile wake-up catch-up sync
window.refreshActivePctsViews = function (changedProjectId = null) {
    try {
        if (typeof window.renderDashboardYearOptions === 'function') {
            window.renderDashboardYearOptions();
        }
    } catch (_) { }
    try {
        if (typeof window.renderTables === 'function') {
            window.renderTables();
        }
    } catch (_) { }
    try {
        if (typeof window.syncPsctmWithLiveProjects === 'function') {
            window.syncPsctmWithLiveProjects({ projects: window.projects || projects, render: true, force: true });
        }
    } catch (_) { }
    try {
        if (typeof window.renderGisMap === 'function' && window.currentProjectViewMode === 'gis') {
            window.renderGisMap();
        }
    } catch (_) { }
    try {
        const detailSection = document.getElementById('project-detail-view');
        if (detailSection && detailSection.classList.contains('active') && window.currentProjectViewData) {
            const curId = window.currentProjectViewData.id;
            if (changedProjectId === null || changedProjectId === undefined || String(curId) === String(changedProjectId)) {
                const list = (window.projects && window.projects.length) ? window.projects : projects;
                const latestProj = list.find(proj => String(proj.id) === String(curId));
                if (latestProj) {
                    window.currentProjectViewData = latestProj;
                    const activeTabPane = detailSection.querySelector('.tabcontent[style*="block"], .tabcontent.active');
                    const activeTabId = activeTabPane ? activeTabPane.id : 'tabWBS';
                    const prevScrollY = window.scrollY || 0;
                    if (typeof window.viewProjectDetails === 'function') {
                        window.viewProjectDetails(latestProj.id);
                        if (activeTabId && activeTabId !== 'tabWBS' && typeof window.openProjectTab === 'function') {
                            const tabBtn = detailSection.querySelector(`.project-tabs .tablinks[onclick*="${activeTabId}"]`);
                            window.openProjectTab({ currentTarget: tabBtn }, activeTabId);
                        }
                        window.scrollTo({ top: prevScrollY, behavior: 'instant' });
                    }
                }
            }
        }
    } catch (_) { }
};

// [Modularized] calcDisbursementPlanComparison extracted to disbursement.js
function calcDisbursementPlanComparison(disb, targetMonth) { return window.calcDisbursementPlanComparison ? window.calcDisbursementPlanComparison(disb, targetMonth) : { hasPlan: false, percentStr: '-', accPlan: 0, actual: 0, status: 'no_plan', color: '#94a3b8' }; }

function calculateProjectProgress(p) {
    const raw = window.computeRawTasksProgress(p);
    if (!raw.hasTasks || raw.totalWeight === 0) {
        if (p && p.status === "แล้วเสร็จ") return { plan: '100.00', actual: '100.00' };
        return { plan: 0, actual: 0 };
    }
    let actualProg = raw.actual;
    let planProg = raw.plan;
    if (p.status === "แล้วเสร็จ") { planProg = 100; actualProg = 100; }

    return { plan: planProg.toFixed(2), actual: actualProg.toFixed(2) };
}
window.calculateProjectProgress = calculateProjectProgress;

// ตรวจสอบโครงการที่ล่าช้าเกินเกณฑ์ 10% อย่างเป็นระบบ (เรียกเฉพาะตอนเปิดแอปหรือเปลี่ยนเซสชัน ไม่เรียกพร่ำเพรื่อในการคำนวณ)
window.checkDelayedProjectsNotifications = function () {
    if (!Array.isArray(projects) || projects.length === 0) return;
    try {
        const now = Date.now();
        const lastCheck = parseInt(sessionStorage.getItem('pcts_delay_check_ts') || '0', 10);
        // ตรวจสอบเพียงรอบเดียวต่อเซสชัน หรือเว้นช่วงอย่างน้อย 30 นาที
        if (now - lastCheck < 30 * 60 * 1000) return;
        sessionStorage.setItem('pcts_delay_check_ts', now.toString());

        projects.forEach(p => {
            if (!p.tasks || p.tasks.length === 0 || p.status === 'แล้วเสร็จ') return;
            const prog = calculateProjectProgress(p);
            const planVal = parseFloat(prog.plan) || 0;
            const actualVal = parseFloat(prog.actual) || 0;
            if ((planVal - actualVal) >= 10) {
                // ป้องกันการแจ้งเตือนซ้ำ: ไม่เพิ่มถ้ามีแจ้งเตือนที่ยังไม่ได้อ่านของโครงการนี้อยู่แล้ว
                const isAlreadyPresent = appNotifications.some(n => !n.read && n.projectId === p.id && n.type === 'danger');
                if (!isAlreadyPresent) {
                    addAppNotification(`⚠️ โครงการ "${p.name}" ล่าช้ากว่าแผนงานเกิน 10% (แผน: ${planVal.toFixed(1)}%, จริง: ${actualVal.toFixed(1)}%)`, 'danger', p.id);
                }
            }
        });
    } catch (e) {
        console.warn('checkDelayedProjectsNotifications error:', e);
    }
};

const sCurveData = {
    labels: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
    plan: [5, 10, 18, 28, 40, 55, 68, 78, 85, 92, 98, 100],
    actual: [5, 12, 17, 25, 38, 52, 65, 75, null, null, null, null]
};



document.addEventListener('DOMContentLoaded', async () => {

    // Start Supabase Realtime synchronization
    if (typeof window.initPctsRealtimeSync === 'function') {
        window.initPctsRealtimeSync();
    }

    // --- Mobile Menu Logic ---
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');

    // We moved nav to top, so on mobile we can just toggle top-nav display or let it be.
    // For now, we will just hide the mobile menu btn since we use top nav.
    if (mobileMenuBtn) {
        mobileMenuBtn.style.display = 'none';
    }

    // --- Navigation Logic ---
    const navItems = document.querySelectorAll('.sidebar-nav li, .top-nav li');
    const viewSections = document.querySelectorAll('.view-section');

    window.toggleSidebar = function (open) {
        const sidebar = document.getElementById('appSidebar');
        const backdrop = document.getElementById('sidebarBackdrop');
        if (!sidebar) return;

        // Desktop / Large Tablet (>= 1025px): collapse/expand left sidebar smoothly for full-width workspace
        if (window.innerWidth >= 1025 && open === undefined) {
            document.body.classList.toggle('sidebar-collapsed');
            setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
            }, 280);
            return;
        }

        const shouldOpen = (open !== undefined) ? open : !sidebar.classList.contains('open');
        if (shouldOpen) {
            sidebar.classList.add('open');
            if (backdrop) backdrop.classList.add('open');
        } else {
            sidebar.classList.remove('open');
            if (backdrop) backdrop.classList.remove('open');
        }
    };

    // --- GIS Map View Navigation Helper ---
    window.openGisMapView = function () {
        if (typeof window.toggleSidebar === 'function') {
            window.toggleSidebar(false);
        }

        // Restore mascot widget if leaving manual view
        const mascot = document.querySelector('.mascot-widget');
        if (mascot) mascot.style.display = 'flex';

        // 1. Highlight sidebar item
        navItems.forEach(nav => nav.classList.remove('active'));
        const psctmGroup = document.getElementById('sidebarGroupPsctm');
        if (psctmGroup) {
            psctmGroup.classList.remove('active');
            document.querySelectorAll('.sidebar-subitem').forEach(sub => sub.classList.remove('active'));
        }
        const gisNav = document.getElementById('sidebarNavGis');
        if (gisNav) gisNav.classList.add('active');

        // 2. Activate dashboard-view where projectGisContainer is located
        viewSections.forEach(section => section.classList.remove('active'));
        const dashView = document.getElementById('dashboard-view');
        if (dashView) {
            dashView.classList.add('active');
        }

        // 3. Switch dashboard view mode to 'gis'
        if (typeof window.switchProjectView === 'function') {
            window.switchProjectView('gis');
        }

        // 4. Force map resize and bounds fitting
        setTimeout(() => {
            if (typeof window.renderGisMap === 'function') {
                window.renderGisMap();
            }
        }, 80);
    };

    // --- PSCTM Dashboard Top-Level Sidebar Handlers ---
    window.handlePsctmParentClick = function (e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        // 1. Remove active from all nav items, then highlight ภาพรวมแดชบอร์ด
        document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(nav => nav.classList.remove('active'));
        const overviewNav = document.getElementById('sidebarNavPsctm');
        if (overviewNav) overviewNav.classList.add('active');

        // 2. Ensure psctm-dashboard-view section is active and displayed
        viewSections.forEach(section => section.classList.remove('active'));
        const targetEl = document.getElementById('psctm-dashboard-view');
        if (targetEl) targetEl.classList.add('active');

        const mascot = document.querySelector('.mascot-widget');
        if (mascot) mascot.style.display = 'flex';

        // 3. Always switch to Overview tab (tab-overview) cleanly in ONE pass (no double render)
        if (window.appState) {
            window.appState.activeTab = 'tab-overview';
        }
        if (typeof window.renderPsctmDashboard === 'function') {
            window.renderPsctmDashboard();
        }
        if (window.psctmDashboard && typeof window.psctmDashboard.switchTab === 'function') {
            window.psctmDashboard.switchTab('tab-overview');
        } else {
            document.querySelectorAll('.tab-content-panel').forEach(panel => {
                panel.classList.remove('active');
            });
            const overviewPanel = document.getElementById('tab-overview');
            if (overviewPanel) {
                overviewPanel.classList.add('active');
            }
        }

        // 4. Close sidebar on mobile
        if (window.innerWidth <= 992 && typeof toggleSidebar === 'function') {
            toggleSidebar(false);
        }
        if (typeof window.syncQuickModulesActiveState === 'function') {
            window.syncQuickModulesActiveState();
        }
    };

    window.handlePsctmSubtabClick = function (subtabId, e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }

        // Remove active from all nav items, then highlight the selected top-level PSCTM menu item
        document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(nav => nav.classList.remove('active'));
        const targetItem = document.querySelector(`.sidebar-nav li[data-subtab="${subtabId}"]`);
        if (targetItem) {
            targetItem.classList.add('active');
        }

        // Ensure psctm-dashboard-view is active
        const isDashboardActive = document.getElementById('psctm-dashboard-view')?.classList.contains('active');
        if (!isDashboardActive) {
            viewSections.forEach(section => section.classList.remove('active'));
            const targetEl = document.getElementById('psctm-dashboard-view');
            if (targetEl) targetEl.classList.add('active');

            const mascot = document.querySelector('.mascot-widget');
            if (mascot) mascot.style.display = 'flex';

            if (typeof window.renderPsctmDashboard === 'function') {
                window.renderPsctmDashboard();
            }
        }

        // Switch to corresponding tab
        if (window.psctmDashboard && typeof window.psctmDashboard.switchTab === 'function') {
            window.psctmDashboard.switchTab(subtabId);
        }

        // Close sidebar on mobile
        if (window.innerWidth <= 992 && typeof toggleSidebar === 'function') {
            toggleSidebar(false);
        }
        if (typeof window.syncQuickModulesActiveState === 'function') {
            window.syncQuickModulesActiveState();
        }
    };

    window.promptLoginForProtectedModule = function (targetViewId, moduleLabel = 'บันทึกผลงานพนักงาน') {
        window._pctsPostLoginTargetView = targetViewId || 'employee-work-view';
        if (typeof window.switchAuthTab === 'function') {
            try { window.switchAuthTab('login'); } catch (_) { }
        }
        const loginModal = document.getElementById('loginModal');
        if (loginModal) {
            loginModal.style.display = 'flex';
        }
        if (typeof window.Toastify === 'function') {
            window.Toastify({
                text: `🔐 กรุณาเข้าสู่ระบบ (Admin / Editor) เพื่อดูและใช้งานเมนู${moduleLabel}`,
                duration: 4200,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: 'linear-gradient(135deg, #581c87, #742C81)',
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px',
                    fontWeight: '600'
                }
            }).showToast();
        }
    };

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetId = item.getAttribute('data-target');
            if (!targetId) {
                // If item does not have data-target (e.g. handled by custom onclick like openGisMapView), bypass default view toggling
                return;
            }

            // Security check: Only Admin can access role-admin items or admin-view
            if (item.classList.contains('role-admin') || targetId === 'admin-view') {
                if (window.authenticatedRole !== 'admin') {
                    alert('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเข้าถึงส่วนนี้ได้');
                    return;
                }
            }

            // Security & UX check: Employee Work Performance requires Admin or Editor login
            if (targetId === 'employee-work-view') {
                const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
                if (effRole !== 'admin' && effRole !== 'editor') {
                    window.promptLoginForProtectedModule('employee-work-view', 'บันทึกผลงานพนักงาน');
                    return;
                }
            }

            // Remove active from all nav items
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Deactivate PSCTM group and its subitems when switching away
            const psctmGroup = document.getElementById('sidebarGroupPsctm');
            if (psctmGroup && targetId !== 'psctm-dashboard-view') {
                psctmGroup.classList.remove('active');
                document.querySelectorAll('.sidebar-subitem').forEach(sub => sub.classList.remove('active'));
            }

            // Hide all sections
            viewSections.forEach(section => section.classList.remove('active'));

            // Show target section
            const targetEl = document.getElementById(targetId);
            if (targetEl) {
                targetEl.classList.add('active');
            }

            // If switching to editor-view, synchronize uploader identity fields
            if (targetId === 'editor-view') {
                if (typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }
                const reportDateInput = document.getElementById('reportDate');
                if (reportDateInput && !reportDateInput.value) {
                    if (typeof window.setEditorDatePreset === 'function') {
                        window.setEditorDatePreset('today');
                    } else {
                        reportDateInput.value = new Date().toLocaleDateString('en-CA');
                    }
                }
                const edProjSelect = document.getElementById('editorProjectSelect');
                if (edProjSelect && (!edProjSelect.value || edProjSelect.value === "") && window.currentProjectViewData?.id) {
                    edProjSelect.value = window.currentProjectViewData.id;
                    edProjSelect.dispatchEvent(new Event('change'));
                }
            }

            // If switching to admin-view, activate the specific sub-tab
            if (targetId === 'admin-view') {
                const adminTab = item.getAttribute('data-admin-tab') || 'adminTabProject';
                if (typeof window.openAdminTab === 'function') {
                    window.openAdminTab(null, adminTab);
                }
            }

            // Mascot widget visibility: hide completely in manual-view so it never blocks A4 document or print
            const mascot = document.querySelector('.mascot-widget');
            if (targetId === 'manual-view') {
                if (mascot) mascot.style.display = 'none';
                if (typeof window.ensureManualLoaded === 'function') {
                    window.ensureManualLoaded();
                }
            } else {
                if (mascot) mascot.style.display = 'flex';
            }

            // If switching to dashboard-view via "ภาพรวม"
            if (targetId === 'dashboard-view') {
                if (window.currentProjectViewMode === 'gis') {
                    window.switchProjectView('cards');
                } else if (typeof window.switchProjectView === 'function') {
                    window.switchProjectView(window.currentProjectViewMode || 'cards');
                }
            }

            // If switching to psctm-dashboard-view
            if (targetId === 'psctm-dashboard-view') {
                if (typeof window.renderPsctmDashboard === 'function') {
                    window.renderPsctmDashboard();
                }
            }

            // If switching to clsd-closing-view (สถานะการปิดงานก่อสร้าง SAP ZPSR018)
            if (targetId === 'clsd-closing-view') {
                if (window.CLSDClosing && typeof window.CLSDClosing.onActivate === 'function') {
                    window.CLSDClosing.onActivate();
                }
            }

            // If switching to employee-work-view (Strictly Admin & Editor ONLY)
            if (targetId === 'employee-work-view') {
                const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
                if (effRole !== 'admin' && effRole !== 'editor') {
                    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
                    document.getElementById('psctm-dashboard-view')?.classList.add('active');
                    return;
                }
                if (window.EmployeeWork && typeof window.EmployeeWork.onActivate === 'function') {
                    window.EmployeeWork.onActivate();
                }
            }

            // Resize Chart and Calendar if their views are opened
            if (targetId === 'project-detail-view') {
                if (window.sChart) window.sChart.resize();
                if (window.projectCalendar && typeof window.projectCalendar.refetchEvents === 'function') {
                    try {
                        window.projectCalendar.refetchEvents();
                        window.projectCalendar.render();
                        window.projectCalendar.updateSize();
                    } catch (e) {
                        console.warn('Calendar sync error:', e);
                    }
                }
            }
            if (targetId === 'calendar-view' && calendar) {
                calendar.refetchEvents();
                calendar.render();
            }
            if (typeof window.syncQuickModulesActiveState === 'function') {
                window.syncQuickModulesActiveState();
            }
        });
    });

    // --- Role & Authentication Logic ---
    const roleAdminItems = document.querySelectorAll('.role-admin');
    const roleEditorItems = document.querySelectorAll('.role-editor');
    const currentUserRoleText = document.getElementById('currentUserRole');

    // เก็บสิทธิ์ที่แท้จริงจากการล็อกอิน (บน local/file:// กำหนด default เป็น admin เพื่อความสะดวกในการทดสอบ)
    const isLocalEnv = window.location.protocol === 'file:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    window.authenticatedRole = isLocalEnv ? 'admin' : 'viewer';
    window.currentRole = window.authenticatedRole;
    if (currentUserRoleText) {
        currentUserRoleText.style.userSelect = 'none';
    }

    function updateRoleSwitcherUI() {
        if (!currentUserRoleText) return;

        // อนุญาตให้ Admin หรือการทดสอบบนเครื่อง Local สามารถกดสลับสิทธิ์ทดสอบได้ (Admin / Editor / Viewer)
        if (window.authenticatedRole === 'admin' || isLocalEnv) {
            currentUserRoleText.style.cursor = 'pointer';
            currentUserRoleText.title = 'คลิกเพื่อสลับสิทธิ์ทดสอบ (Admin / Editor / Viewer)';
            currentUserRoleText.onclick = function () {
                const roles = ['admin', 'editor', 'viewer'];
                const currentIndex = roles.indexOf(window.currentRole || 'admin');
                const nextRole = roles[(currentIndex + 1) % roles.length];
                window.updateRole(nextRole, true);
            };
        } else {
            // Viewer ทั่วไปบน production ไม่สามารถกดเปลี่ยนสิทธิ์เองได้
            currentUserRoleText.style.cursor = 'default';
            currentUserRoleText.title = '';
            currentUserRoleText.onclick = null;
        }
    }

    // ดึงข้อความในวงเล็บที่อยู่หลังชื่อ นามสกุล มาเป็นตำแหน่ง/หน้าที่ เช่น "นายภูวดล สุขสงวน (หผ.จส.กรย.(ก3))" -> "หผ.จส.กรย.(ก3)"
    window.extractPositionFromName = function (nameStr) {
        if (!nameStr || typeof nameStr !== 'string') return '';
        const trimmed = nameStr.trim();
        const match = trimmed.match(/\s*\((.+)\)\s*$/);
        if (match && match[1]) {
            return match[1].trim();
        }
        return '';
    };

    // ตรวจสอบว่าอีเมลเป็นบัญชี Admin หลักของ กฟภ. หรือไม่
    window.isKnownAdminEmail = function (email) {
        if (!email || typeof email !== 'string') return false;
        const clean = email.trim().toLowerCase();
        return clean === 'admin@pea.co.th' ||
            clean === 'puwadol0527@gmail.com' ||
            clean === 'jeerapol20@gmail.com' ||
            clean.startsWith('admin@') ||
            clean.startsWith('admin.') ||
            clean.includes('admin') ||
            clean === 'admin';
    };

    // คืนค่าสิทธิ์การใช้งานที่แท้จริงของผู้ใช้ (Admin / Editor / Viewer) ป้องกันการถูกลดสิทธิ์เป็น viewer โดยไม่ถูกต้อง
    window.resolveEffectiveUserRole = function (user, email) {
        const cleanEmail = (email || user?.email || window.currentUserEmail || '').toLowerCase().trim();

        // 1. ตรวจสอบจาก Local Role Overrides (ที่บันทึกโดย Admin ผ่านเมนูจัดการสิทธิ์)
        try {
            const overrides = JSON.parse(localStorage.getItem('pcts_user_role_overrides') || '{}');
            const ov = overrides[cleanEmail] || (user?.id ? overrides[String(user.id)] : null);
            if (ov && ov.role) return ov.role.toLowerCase();
        } catch (_) { }

        // 2. ตรวจสอบอีเมล Admin หลัก (ให้สิทธิ์ Admin สูงสุดเสมอ)
        if (window.isKnownAdminEmail(cleanEmail)) return 'admin';

        // 3. ตรวจสอบ Metadata จาก Supabase Auth (user_metadata หรือ app_metadata)
        const metaRole = (user?.user_metadata?.role || user?.app_metadata?.role || '').toLowerCase();
        if (metaRole === 'admin' || metaRole === 'editor' || metaRole === 'viewer') return metaRole;

        // 4. ตรวจสอบจาก user object โดยตรง
        if (user && user.role) {
            const r = String(user.role).toLowerCase();
            if (r === 'admin' || r === 'editor' || r === 'viewer' || r === 'pending') {
                return r;
            }
        }

        // 5. ตรวจสอบจากรายชื่อผู้ใช้ที่แคชไว้
        try {
            const cached = JSON.parse(localStorage.getItem('pcts_cached_users') || '[]');
            const found = cached.find(cu => (cu.email && cu.email.toLowerCase() === cleanEmail) || (user?.id && String(cu.id) === String(user.id)));
            if (found && found.role) return found.role.toLowerCase();
        } catch (_) { }

        // หากเป็นอีเมล กฟภ. (@pea.co.th) ให้สิทธิ์เริ่มต้นเป็น Editor สำหรับผู้ควบคุมงาน
        if (cleanEmail.endsWith('@pea.co.th') || cleanEmail.includes('.pea.co.th')) return 'editor';

        return 'viewer';
    };

    window.getCurrentUserInfo = function () {
        let u = window.currentUser || {};

        // 1. ตรวจสอบข้อมูลจาก localStorage: pcts_local_user
        if (!u.employee_id || !u.name) {
            try {
                const stored = localStorage.getItem('pcts_local_user');
                if (stored) {
                    const parsed = JSON.parse(stored);
                    if (parsed && (parsed.employee_id || parsed.name || parsed.email)) {
                        u = { ...parsed, ...u };
                    }
                }
            } catch (_) { }
        }

        const currentRole = window.currentRole || window.authenticatedRole || u.role || 'viewer';
        const email = (u.email || window.currentUserEmail || '').toLowerCase();

        // 2. ตรวจสอบข้อมูลโปรไฟล์ผู้ตรวจงานที่เคยบันทึกไว้ในเบราว์เซอร์สำหรับบัญชีนี้
        let savedProfile = null;
        try {
            if (email) {
                const pKey = 'pcts_inspector_profile_' + email;
                savedProfile = JSON.parse(localStorage.getItem(pKey) || 'null');
            }
            if (!savedProfile) {
                savedProfile = JSON.parse(localStorage.getItem('pcts_custom_inspector_profile') || 'null');
            }
        } catch (_) { }

        // 3. ตรวจสอบจาก overrides หรือ cached users ตามอีเมล/ID
        let matchedUser = null;
        try {
            if (email) {
                const overrides = JSON.parse(localStorage.getItem('pcts_user_role_overrides') || '{}');
                matchedUser = overrides[email] || (u.id ? overrides[String(u.id)] : null);
                if (!matchedUser) {
                    const cached = JSON.parse(localStorage.getItem('pcts_cached_users') || '[]');
                    matchedUser = cached.find(cu => (cu.email && cu.email.toLowerCase() === email) || (u.id && String(cu.id) === String(u.id)));
                }
            }
        } catch (_) { }

        // สกัดข้อมูลตัวตนตามลำดับความสำคัญสูงสุด (จากคนล็อกอินจริง -> โปรไฟล์ที่บันทึกไว้ -> ข้อมูลผู้ใช้)
        let empId = u.employee_id || window.currentUserEmpId || savedProfile?.employee_id || matchedUser?.employee_id || '';
        let name = u.name || u.full_name || u.display_name || window.currentUserName || savedProfile?.name || matchedUser?.name || '';
        let position = u.position || window.currentUserPosition || savedProfile?.position || matchedUser?.position || '';

        // ถ้าชื่อมีข้อความในวงเล็บต่อท้าย (เช่น "นายภูวดล สุขสงวน (หผ.จส.กรย.(ก3))") ให้นำข้อความในวงเล็บมาเป็นตำแหน่ง / หน้าที่
        const parenPos = window.extractPositionFromName(name) || window.extractPositionFromName(u.name) || window.extractPositionFromName(window.currentUserName);
        if (parenPos) {
            position = parenPos;
        }

        // ถ้ายังไม่มีชื่อแต่มีอีเมลล็อกอิน ให้สร้างชื่อที่เป็นมิตรจากอีเมลผู้ใช้งาน (ไม่สวมชื่อบุคคลอื่น)
        if (!name && email) {
            if (email === 'puwadol0527@gmail.com' || email === 'admin@pea.co.th') {
                name = 'นายภูวดล สุขสงวน (หผ.จส.กรย.(ก3))';
                if (!empId) empId = '500744';
                position = 'หผ.จส.กรย.(ก3)';
            } else {
                const prefix = email.split('@')[0];
                const parts = prefix.split(/[._-]/).filter(Boolean);
                if (parts.length >= 2) {
                    const cap1 = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
                    const cap2 = parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
                    name = `${cap1} ${cap2}`;
                } else if (parts.length === 1) {
                    name = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
                } else {
                    name = prefix;
                }
            }
        }

        // ค่าเริ่มต้นของตำแหน่งตาม Role หากยังไม่มีการระบุ
        if (!position) {
            position = (currentRole === 'admin')
                ? 'วิศวกร (Admin ผจส.กรย.ฝวบ.กฟก.3)'
                : (currentRole === 'editor' ? 'วิศวกรควบคุมงาน (Editor)' : 'ผู้ตรวจงาน กฟภ.');
        }

        // กรณีไม่มีการล็อกอินใด ๆ และไม่มีชื่อ (Viewer ทั่วไป)
        if (!name) {
            name = (currentRole === 'admin') ? 'Admin ผจส.กรย.ฝวบ.กฟก.3' : (currentRole === 'editor' ? 'วิศวกรควบคุมงาน' : 'ผู้ตรวจงาน กฟภ.');
        }

        return {
            employee_id: empId,
            name: name,
            position: position,
            role: currentRole,
            email: email
        };
    };

    window.syncUploaderIdentityFields = function (force = false) {
        const info = window.getCurrentUserInfo();
        const empInput = document.getElementById('uploaderEmpId');
        const nameInput = document.getElementById('uploaderFullName');
        const posInput = document.getElementById('uploaderPosition');
        const badge = document.getElementById('uploaderRoleBadge');

        // เมื่อ force เป็น true หรือยังไม่มีการพิมพ์แก้เอง ให้ดึงชื่อและรหัสของคนที่ล็อกอินทันที
        if (empInput && (force || !empInput.value || empInput.dataset.autoSynced !== 'false')) {
            empInput.value = info.employee_id || '';
            empInput.dataset.autoSynced = 'true';
        }
        if (nameInput && (force || !nameInput.value || nameInput.dataset.autoSynced !== 'false')) {
            nameInput.value = info.name || '';
            nameInput.dataset.autoSynced = 'true';
        }

        // ตรวจสอบตำแหน่งจากข้อความในวงเล็บหลังชื่อ
        const parenPos = window.extractPositionFromName(nameInput?.value || info.name);
        if (posInput) {
            if (parenPos && (force || !posInput.value || posInput.dataset.autoSynced !== 'false' || posInput.value.includes('Admin กบส.') || posInput.value.includes('Admin ผจส.') || posInput.value.includes('วิศวกรควบคุมงาน') || posInput.value === 'ผู้ตรวจงาน กฟภ.')) {
                posInput.value = parenPos;
                posInput.dataset.autoSynced = 'true';
            } else if (force || !posInput.value || posInput.dataset.autoSynced !== 'false') {
                posInput.value = info.position || '';
                posInput.dataset.autoSynced = 'true';
            }
        }

        if (badge) {
            const role = info.role || 'editor';
            if (role === 'admin') {
                badge.className = 'user-role-badge role-badge-admin';
                badge.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Admin';
            } else if (role === 'editor') {
                badge.className = 'user-role-badge role-badge-editor';
                badge.innerHTML = '<i class="fa-solid fa-user-gear"></i> Editor';
            } else {
                badge.className = 'user-role-badge role-badge-viewer';
                badge.innerHTML = '<i class="fa-solid fa-user"></i> Viewer';
            }
        }

        // อัปเดตการ์ดสรุปข้อมูลผู้ตรวจงานด้านบนฟอร์ม
        const namePreview = document.getElementById('inspectorNamePreview');
        const empPreview = document.getElementById('inspectorEmpIdPreview');
        const posPreview = document.getElementById('inspectorPosPreview');
        if (namePreview) namePreview.textContent = (nameInput?.value || info.name || 'ผู้ตรวจงาน กฟภ.');
        if (empPreview) empPreview.textContent = (empInput?.value || info.employee_id || '-');
        if (posPreview) posPreview.textContent = (posInput?.value || info.position || '-');

        // ฟังก์ชันช่วยบันทึกการแก้ไขโปรไฟล์ของผู้ใช้ลงใน localStorage เพื่อใช้งานถาวร
        const persistUserCustomInspector = () => {
            const currentName = nameInput?.value.trim() || '';
            const currentEmpId = empInput?.value.trim() || '';
            const currentPos = posInput?.value.trim() || '';
            const profileData = {
                name: currentName,
                employee_id: currentEmpId,
                position: currentPos
            };

            // อัปเดต Global states
            window.currentUserName = currentName;
            window.currentUserEmpId = currentEmpId;
            window.currentUserPosition = currentPos;
            if (window.currentUser) {
                window.currentUser.name = currentName;
                window.currentUser.employee_id = currentEmpId;
                window.currentUser.position = currentPos;
            }

            try {
                localStorage.setItem('pcts_custom_inspector_profile', JSON.stringify(profileData));
                const currentEmail = (info.email || window.currentUserEmail || '').toLowerCase();
                if (currentEmail) {
                    localStorage.setItem('pcts_inspector_profile_' + currentEmail, JSON.stringify(profileData));
                }
            } catch (_) { }
        };

        ['uploaderEmpId', 'uploaderFullName', 'uploaderPosition'].forEach(id => {
            const input = document.getElementById(id);
            if (input && !input.dataset.boundListener) {
                input.dataset.boundListener = 'true';
                input.addEventListener('input', () => {
                    input.dataset.autoSynced = 'false';
                    if (id === 'uploaderFullName') {
                        if (namePreview) namePreview.textContent = input.value || info.name || 'ผู้ตรวจงาน กฟภ.';
                        const pPos = window.extractPositionFromName(input.value);
                        if (pPos) {
                            const pInput = document.getElementById('uploaderPosition');
                            if (pInput && (pInput.dataset.autoSynced !== 'false' || !pInput.value || pInput.value.includes('Admin กบส.') || pInput.value.includes('Admin ผจส.') || pInput.value.includes('วิศวกรควบคุมงาน') || pInput.value === 'ผู้ตรวจงาน กฟภ.')) {
                                pInput.value = pPos;
                                pInput.dataset.autoSynced = 'true';
                                if (posPreview) posPreview.textContent = pPos;
                            }
                        }
                    }
                    if (id === 'uploaderEmpId' && empPreview) empPreview.textContent = input.value || '-';
                    if (id === 'uploaderPosition' && posPreview) posPreview.textContent = input.value || '-';
                    persistUserCustomInspector();
                });
            }
        });
    };

    window.toggleInspectorEdit = function () {
        const wrap = document.getElementById('uploaderInputsWrapper');
        const text = document.getElementById('toggleEditText');
        if (!wrap) return;
        const isHidden = (wrap.style.display === 'none' || !wrap.style.display);
        wrap.style.display = isHidden ? 'block' : 'none';
        if (text) text.textContent = isHidden ? 'ซ่อนฟอร์มแก้ไข' : 'แก้ไขข้อมูล';
    };

    // --- Mobile-Optimized Multi-Photo Queue & Preview Engine ---
    window.mobileReportPhotos = [];
    window._recentSelectedFiles = new Map();

    window.handlePhotoSelection = function (files) {
        if (!files || files.length === 0) return;
        if (!Array.isArray(window.mobileReportPhotos)) window.mobileReportPhotos = [];

        const fileList = Array.from(files);

        const curInfo = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
        const uploaderEmpId = document.getElementById('uploaderEmpId')?.value.trim() || curInfo.employee_id || window.currentUserEmpId || '';
        const uploaderName = document.getElementById('uploaderFullName')?.value.trim() || curInfo.name || window.currentUserName || 'ผู้ตรวจงาน กฟภ.';
        const uploaderPosition = document.getElementById('uploaderPosition')?.value.trim() || curInfo.position || window.currentUserPosition || 'วิศวกรควบคุมงาน';

        const now = Date.now();

        fileList.forEach((file) => {
            const isImg = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|bmp|heic|svg)$/i.test(file.name || '') || (!file.type && file.size > 0);
            if (!isImg) return;

            const fileKey = `${file.name}_${file.size}_${file.lastModified}`;
            // ป้องกันการเลือกรูปซ้ำภายใน 2.5 วินาที หรือรูปที่มีอยู่ในคิวแล้ว
            const lastAdded = window._recentSelectedFiles.get(fileKey);
            if (lastAdded && (now - lastAdded < 2500)) {
                return;
            }
            if (window.mobileReportPhotos.some(p => p.fileKey === fileKey)) {
                return;
            }
            window._recentSelectedFiles.set(fileKey, now);

            const reader = new FileReader();
            reader.onload = (e) => {
                const dataUrl = e.target?.result;
                if (!dataUrl) return;

                // ตรวจสอบซ้ำว่าไม่มีรูปซ้ำในคิวก่อน Push
                if (window.mobileReportPhotos.some(p => p.fileKey === fileKey || p.dataUrl === dataUrl)) {
                    return;
                }

                const photoObj = {
                    id: 'photo_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
                    fileKey: fileKey,
                    file: file,
                    dataUrl: dataUrl,
                    uploaderEmpId: uploaderEmpId,
                    uploaderName: uploaderName,
                    uploaderPosition: uploaderPosition
                };
                window.mobileReportPhotos.push(photoObj);
                window.renderPhotoQueuePreviews();
            };
            reader.onerror = (err) => {
                console.warn('FileReader error for photo selection:', err);
            };
            reader.readAsDataURL(file);
        });

        // Delay input reset so async FileReader can obtain native stream handles
        setTimeout(() => {
            const camInput = document.getElementById('cameraDirectInput');
            const galInput = document.getElementById('galleryMultiInput');
            const legInput = document.querySelector('#editorForm .file-input');
            if (camInput) camInput.value = '';
            if (galInput) galInput.value = '';
            if (legInput) legInput.value = '';
        }, 1200);
    };

    window.removePhotoFromQueue = function (index) {
        if (Array.isArray(window.mobileReportPhotos) && index >= 0 && index < window.mobileReportPhotos.length) {
            window.mobileReportPhotos.splice(index, 1);
            window.renderPhotoQueuePreviews();
        }
    };

    window.clearPhotoQueue = function () {
        window.mobileReportPhotos = [];
        if (window._recentSelectedFiles) window._recentSelectedFiles.clear();
        window.renderPhotoQueuePreviews();
        const camInput = document.getElementById('cameraDirectInput');
        const galInput = document.getElementById('galleryMultiInput');
        const legInput = document.querySelector('#editorForm .file-input');
        if (camInput) camInput.value = '';
        if (galInput) galInput.value = '';
        if (legInput) legInput.value = '';
    };

    window.renderPhotoQueuePreviews = function () {
        const previewArea = document.getElementById('imagePreviewArea');
        const queueSection = document.getElementById('photoQueueSection');
        const countBadge = document.getElementById('photoQueueCount');
        if (!previewArea) return;

        if (!Array.isArray(window.mobileReportPhotos)) window.mobileReportPhotos = [];
        const count = window.mobileReportPhotos.length;
        if (countBadge) countBadge.textContent = count;
        if (queueSection) {
            queueSection.style.display = count > 0 ? 'block' : 'none';
        }

        previewArea.innerHTML = '';
        window.mobileReportPhotos.forEach((item, idx) => {
            const card = document.createElement('div');
            card.className = 'photo-queue-card';
            const safeImgUrl = window.sanitizeUrl(item.dataUrl);
            const safeUploader = escHtml(item.uploaderName || '');
            const safeEmpId = escHtml(item.uploaderEmpId || '');
            card.innerHTML = `
                <img src="${safeImgUrl}" class="photo-queue-img" alt="ภาพที่ ${idx + 1}" style="cursor: pointer;" title="คลิกเพื่อดูภาพขนาดเต็ม (ไม่ตัดขอบ)">
                <span class="photo-queue-badge">ภาพที่ ${idx + 1}</span>
                <button type="button" class="photo-queue-del-btn" onclick="removePhotoFromQueue(${idx})" title="ลบภาพนี้">
                    <i class="fa-solid fa-xmark"></i>
                </button>
                <div class="photo-queue-wm-tag" title="ผู้ตรวจ: ${safeUploader} (${safeEmpId})">
                    <i class="fa-solid fa-stamp"></i> PEA: ${safeUploader}
                </div>
            `;
            const imgEl = card.querySelector('.photo-queue-img');
            if (imgEl) {
                imgEl.addEventListener('click', () => {
                    window.openImageModal(item.dataUrl, `${item.uploaderName || ''} - ภาพที่ ${idx + 1}`);
                });
            }
            previewArea.appendChild(card);
        });
    };

    window.updateRole = function (role, allowAuth = false) {
        // หากไม่ใช่การอัปเดตจากระบบ Auth และผู้ใช้จริงไม่ใช่ Admin จะไม่อนุญาตให้เปลี่ยนสิทธิ์
        if (!allowAuth && window.authenticatedRole !== 'admin') {
            console.warn('ไม่อนุญาตให้เปลี่ยนสิทธิ์: เฉพาะ Admin เท่านั้นที่สามารถสลับสิทธิ์ทดสอบได้');
            return;
        }

        window.currentRole = role;
        const currentRoleAdminItems = document.querySelectorAll('.role-admin');
        const currentRoleEditorItems = document.querySelectorAll('.role-editor');

        if (role === 'viewer') {
            currentRoleAdminItems.forEach(el => el.style.display = 'none');
            currentRoleEditorItems.forEach(el => el.style.display = 'none');
            currentUserRoleText.className = 'user-role-badge role-badge-viewer';
            currentUserRoleText.innerHTML = (window.authenticatedRole === 'admin' && role !== window.authenticatedRole)
                ? '<i class="fa-solid fa-user"></i> Viewer (โหมดทดสอบ)'
                : '<i class="fa-solid fa-user"></i> Viewer (บุคคลทั่วไป)';

            // หากเปิดหน้าที่ต้องใช้สิทธิ์ Admin หรือ Editor อยู่ ให้สลับกลับหน้า dashboard
            const activeSec = document.querySelector('.view-section.active');
            if (activeSec && (activeSec.id === 'admin-view' || activeSec.id === 'editor-view' || activeSec.id === 'employee-work-view')) {
                document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
                document.getElementById('dashboard-view')?.classList.add('active');
                document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(n => {
                    n.classList.toggle('active', n.getAttribute('data-target') === 'dashboard-view');
                });
            }
        } else if (role === 'editor') {
            currentRoleAdminItems.forEach(el => el.style.display = 'none');
            currentRoleEditorItems.forEach(el => el.style.display = '');
            currentUserRoleText.className = 'user-role-badge role-badge-editor';
            currentUserRoleText.innerHTML = (window.authenticatedRole === 'admin' && role !== window.authenticatedRole)
                ? '<i class="fa-solid fa-user-gear"></i> Editor (โหมดทดสอบ)'
                : '<i class="fa-solid fa-user-gear"></i> Editor (ผู้ควบคุมงาน)';

            // หากเปิดหน้า Admin อยู่ ให้สลับกลับหน้า dashboard
            const activeSec = document.querySelector('.view-section.active');
            if (activeSec && activeSec.id === 'admin-view') {
                document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
                document.getElementById('dashboard-view')?.classList.add('active');
                document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(n => {
                    n.classList.toggle('active', n.getAttribute('data-target') === 'dashboard-view');
                });
            }
        } else if (role === 'admin') {
            currentRoleAdminItems.forEach(el => {
                if (el.id === 'btnDeleteDisbMonth') {
                    const hasData = window.currentProjectViewData?.disbursement?.monthlyData && Object.keys(window.currentProjectViewData.disbursement.monthlyData).length > 0;
                    el.style.display = hasData ? 'inline-flex' : 'none';
                } else {
                    el.style.display = '';
                }
            });
            currentRoleEditorItems.forEach(el => el.style.display = '');
            currentUserRoleText.className = 'user-role-badge role-badge-admin';
            currentUserRoleText.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Admin (ผู้ดูแลระบบ)';
        }

        // If currently in Project Details view, refresh Gallery & Pole Matrix to update role-restricted buttons
        if (document.getElementById('project-detail-view')?.classList.contains('active') && window.currentProjectViewData) {
            window.renderGalleryTab(window.currentProjectViewData, window.currentGalleryFilterTaskId || 'all');
            if (typeof window.renderTowerMatrixTab === 'function' && (typeof window.isTransmissionLineProject !== 'function' || window.isTransmissionLineProject(window.currentProjectViewData))) {
                window.renderTowerMatrixTab(window.currentProjectViewData);
            }
        }

        // Synchronize PSCTM Dashboard Excel upload button & Permits edit buttons based on role
        if (typeof window.psctmUpdateUploadRole === 'function') {
            window.psctmUpdateUploadRole();
        }
        if (window.psctmDashboard && typeof window.psctmDashboard.getState === 'function') {
            const ps = window.psctmDashboard.getState();
            if (ps && ps.data) {
                if (typeof ps._filterPermits === 'function') ps._filterPermits();
                if (typeof ps._filterTransTable === 'function') ps._filterTransTable();
                if (typeof ps._filterSubTable === 'function') ps._filterSubTable();
            }
        }
        if (typeof window.refreshStationListModalIfOpen === 'function') {
            window.refreshStationListModalIfOpen();
        }
        // Synchronize CLSD SAP PDF upload buttons based on role (Admin & Editor only)
        if (typeof window.clsdUpdateUploadRole === 'function') {
            window.clsdUpdateUploadRole();
        }
        // Synchronize Employee Work Performance role scoping (Admin sees all; Editor sees own only)
        if (window.EmployeeWork && typeof window.EmployeeWork.onRoleChanged === 'function') {
            window.EmployeeWork.onRoleChanged();
        }

        updateRoleSwitcherUI();
        if (typeof window.syncUploaderIdentityFields === 'function') {
            window.syncUploaderIdentityFields(true);
        }
        if (typeof window.updateMobileBottomNav === 'function') {
            window.updateMobileBottomNav(role);
        }
    };

    // Check local storage session or URL parameters for view navigation / role
    const urlParams = new URLSearchParams(window.location.search);
    let initialSavedUser = null;
    try {
        initialSavedUser = JSON.parse(localStorage.getItem('pcts_local_user') || 'null');
    } catch (_) { }

    if (urlParams.get('role') === 'admin') {
        window.authenticatedRole = 'admin';
        window.updateRole('admin', true);
    } else if (urlParams.get('role') === 'editor') {
        window.authenticatedRole = 'editor';
        window.updateRole('editor', true);
    } else if (initialSavedUser && initialSavedUser.role) {
        window.currentUser = initialSavedUser;
        window.currentUserEmpId = initialSavedUser.employee_id || '';
        window.currentUserName = initialSavedUser.name || '';
        window.currentUserPosition = initialSavedUser.position || '';
        window.currentUserEmail = initialSavedUser.email || '';
        window.authenticatedRole = initialSavedUser.role;
        window.updateRole(initialSavedUser.role, true);
    } else {
        window.updateRole('viewer', true);
    }

    const targetView = urlParams.get('view');
    if (targetView) {
        setTimeout(() => {
            if (targetView === 'admin-view') {
                const adminTabParam = urlParams.get('admintab') || 'adminTabProject';
                if (typeof window.openAdminTab === 'function') {
                    window.openAdminTab(null, adminTabParam);
                }
            } else {
                document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
                const tv = document.getElementById(targetView);
                if (tv) tv.classList.add('active');
                document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(n => {
                    n.classList.toggle('active', n.getAttribute('data-target') === targetView);
                });
                if (targetView === 'editor-view' && typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }
                if (targetView === 'clsd-closing-view' && window.CLSDClosing && typeof window.CLSDClosing.onActivate === 'function') {
                    const psctmGroup = document.getElementById('sidebarGroupPsctm');
                    if (psctmGroup) psctmGroup.classList.remove('active');
                    window.CLSDClosing.onActivate();
                }
                if (targetView === 'employee-work-view') {
                    const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
                    if (effRole === 'admin' || effRole === 'editor') {
                        if (window.EmployeeWork && typeof window.EmployeeWork.onActivate === 'function') {
                            window.EmployeeWork.onActivate();
                        }
                    } else {
                        document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
                        document.getElementById('psctm-dashboard-view')?.classList.add('active');
                        window.promptLoginForProtectedModule('employee-work-view', 'บันทึกผลงานพนักงาน');
                    }
                }
                if (typeof window.syncQuickModulesActiveState === 'function') {
                    window.syncQuickModulesActiveState();
                }
            }
        }, 300);
    }

    window.switchAuthTab = function (tab) {
        const loginSec = document.getElementById('loginSection');
        const regSec = document.getElementById('registerSection');
        const forgotSec = document.getElementById('forgotPasswordSection');
        const resetSec = document.getElementById('resetPasswordSection');
        const btnLogin = document.getElementById('tabLogin');
        const btnReg = document.getElementById('tabRegister');

        loginSec.style.display = 'none';
        regSec.style.display = 'none';
        if (forgotSec) forgotSec.style.display = 'none';
        if (resetSec) resetSec.style.display = 'none';

        if (tab === 'login') {
            loginSec.style.display = 'block';
            btnLogin.style.background = 'var(--pea-purple)';
            btnLogin.style.color = 'white';
            btnReg.style.background = 'transparent';
            btnReg.style.color = 'var(--text-secondary)';
        } else if (tab === 'register') {
            regSec.style.display = 'block';
            btnReg.style.background = 'var(--pea-purple)';
            btnReg.style.color = 'white';
            btnLogin.style.background = 'transparent';
            btnLogin.style.color = 'var(--text-secondary)';
        } else if (tab === 'forgot' && forgotSec) {
            forgotSec.style.display = 'block';
            btnLogin.style.background = 'transparent';
            btnLogin.style.color = 'var(--text-secondary)';
            btnReg.style.background = 'transparent';
            btnReg.style.color = 'var(--text-secondary)';
            const loginMail = (document.getElementById('loginEmail')?.value || '').trim();
            const forgotMail = document.getElementById('forgotEmail');
            if (forgotMail && loginMail && !forgotMail.value) forgotMail.value = loginMail;
        } else if (tab === 'reset' && resetSec) {
            resetSec.style.display = 'block';
            btnLogin.style.background = 'transparent';
            btnLogin.style.color = 'var(--text-secondary)';
            btnReg.style.background = 'transparent';
            btnReg.style.color = 'var(--text-secondary)';
        }
    };

    // Auth Form Listener with Dual-Mode (Online Supabase + Intranet Local Server + Local/Admin Fallback)
    document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value.trim();
        const btn = document.getElementById('loginBtnSpinner');
        btn.textContent = 'กำลังเข้าสู่ระบบ...';
        btn.disabled = true;

        let supaSuccess = false;
        let supaAuthErrorMsg = '';
        // 1. Try Supabase Auth first (12s timeout for mobile cellular networks)
        try {
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase timeout')), 12000));
            const res = await Promise.race([db.auth.signInWithPassword({ email, password }), timeoutPromise]);
            if (res && res.error) {
                supaAuthErrorMsg = res.error.message || 'Invalid login credentials';
            }
            if (!res.error && res.data && res.data.user) {
                supaSuccess = true;
                window._pctsHasSupabaseSession = true;
                const supaUser = res.data.user;

                // ตรวจสอบสิทธิ์ที่แท้จริงทันที ไม่ลดสิทธิ์ Admin เป็น Viewer
                const effectiveRole = window.resolveEffectiveUserRole(supaUser, email);
                const isAdm = effectiveRole === 'admin';
                const metaName = supaUser.user_metadata?.full_name || supaUser.user_metadata?.name || '';
                const resolvedName = metaName || (isAdm ? 'นายภูวดล สุขสงวน (หผ.จส.กรย.(ก3))' : email.split('@')[0]);
                const resolvedEmpId = supaUser.user_metadata?.employee_id || (isAdm ? '500744' : '');
                const parenPos = window.extractPositionFromName(resolvedName);
                const resolvedPos = parenPos || supaUser.user_metadata?.position || (isAdm ? 'หผ.จส.กรย.(ก3)' : 'วิศวกรควบคุมงาน (Editor)');

                const userObj = {
                    ...supaUser.user_metadata,
                    id: supaUser.id,
                    email: email,
                    name: resolvedName,
                    employee_id: resolvedEmpId,
                    position: resolvedPos,
                    role: effectiveRole,
                    status: 'active'
                };

                window.currentUser = userObj;
                window.currentUserEmpId = resolvedEmpId;
                window.currentUserName = resolvedName;
                window.currentUserPosition = resolvedPos;
                window.currentUserEmail = email;
                window.authenticatedRole = effectiveRole;
                window.updateRole(effectiveRole, true);

                try {
                    localStorage.setItem('pcts_local_user', JSON.stringify(userObj));
                } catch (_) { }

                if (typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }

                const btnLogin = document.getElementById('btnLogin');
                const userInfo = document.getElementById('userInfo');
                const userEmailDisplay = document.getElementById('userEmailDisplay');
                if (btnLogin) btnLogin.style.display = 'none';
                if (userInfo) userInfo.style.display = 'block';
                if (userEmailDisplay) userEmailDisplay.textContent = email;

                if (isAdm) {
                    window.loadAdminUsers();
                }

                document.getElementById('loginModal').style.display = 'none';
                document.getElementById('loginForm').reset();
                alert(`เข้าสู่ระบบสำเร็จ! (${effectiveRole.toUpperCase()} - โหมด Cloud Online)`);
                btn.textContent = 'เข้าสู่ระบบ';
                btn.disabled = false;
                return;
            }
        } catch (supaErr) {
            console.warn('Supabase login check note:', supaErr.message);
        }

        // 2. If Supabase fails or network is offline, attempt Local Server (/api/users/login) only on LAN/local server
        if (!supaSuccess) {
            const canTryLocalApi = isLocalEnv && window.DashboardStorage && typeof window.DashboardStorage.isServerMode === 'function'
                ? await window.DashboardStorage.isServerMode().catch(() => false)
                : false;
            if (canTryLocalApi) {
            try {
                const resp = await fetchWithTimeout('/api/users/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                }, 2500);

                if (resp.ok) {
                    const json = await resp.json();
                    if (json.success && json.user) {
                        const user = json.user;
                        if (user.status === 'suspended') {
                            alert('บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อ Admin');
                            btn.textContent = 'เข้าสู่ระบบ';
                            btn.disabled = false;
                            return;
                        }
                        if (user.role === 'pending' || user.status === 'pending') {
                            alert('บัญชีของคุณอยู่ระหว่างรอการอนุมัติ (Pending) จาก Admin ครับ');
                            btn.textContent = 'เข้าสู่ระบบ';
                            btn.disabled = false;
                            return;
                        }

                        // Apply user session locally
                        const effectiveRole = window.resolveEffectiveUserRole(user, email);
                        user.role = effectiveRole;
                        const parenPos = window.extractPositionFromName(user.name);
                        if (parenPos) user.position = parenPos;

                        window.currentUser = user;
                        window.currentUserEmpId = user.employee_id || '';
                        window.currentUserName = user.name || '';
                        window.currentUserPosition = user.position || '';
                        window.currentUserPermissions = user.permissions || {};
                        window.currentUserEmail = user.email || email;
                        window.authenticatedRole = effectiveRole;
                        window.updateRole(effectiveRole, true);

                        try {
                            localStorage.setItem('pcts_local_user', JSON.stringify(user));
                        } catch (e) { }

                        if (typeof window.syncUploaderIdentityFields === 'function') {
                            window.syncUploaderIdentityFields(true);
                        }

                        const btnLogin = document.getElementById('btnLogin');
                        const userInfo = document.getElementById('userInfo');
                        const userEmailDisplay = document.getElementById('userEmailDisplay');
                        if (btnLogin) btnLogin.style.display = 'none';
                        if (userInfo) userInfo.style.display = 'block';
                        if (userEmailDisplay) userEmailDisplay.textContent = user.email;

                        if (effectiveRole === 'admin') {
                            window.loadAdminUsers();
                        }

                        document.getElementById('loginModal').style.display = 'none';
                        document.getElementById('loginForm').reset();
                        alert(`เข้าสู่ระบบสำเร็จ! (${effectiveRole.toUpperCase()} - เซิร์ฟเวอร์กลาง Intranet)`);
                        btn.textContent = 'เข้าสู่ระบบ';
                        btn.disabled = false;
                        return;
                    }
                }
            } catch (err) {
                console.warn('Local server login check note:', err.message);
            }
            }

            // 3. Offline fallback ONLY for local testing or truly offline devices (NEVER silently bypass Cloud Auth on HTTPS when online)
            const isExplicitBadCreds = /invalid login credentials|email not confirmed|invalid_credentials/i.test(supaAuthErrorMsg);
            const allowOfflineFallback = !isExplicitBadCreds && (isLocalEnv || (navigator.onLine === false && window.isKnownAdminEmail(email)));
            if (allowOfflineFallback) {
                const effectiveRole = window.resolveEffectiveUserRole(null, email);
                const isAdm = (effectiveRole === 'admin');
                const resolvedName = isAdm ? 'นายภูวดล สุขสงวน (หผ.จส.กรย.(ก3))' : (email.includes('@') ? email.split('@')[0] : 'ผู้ใช้งาน กฟภ.');
                const resolvedEmpId = isAdm ? '500744' : '501234';
                const parenPos = window.extractPositionFromName(resolvedName);
                const resolvedPos = parenPos || (isAdm ? 'หผ.จส.กรย.(ก3)' : 'วิศวกรควบคุมงาน (Editor)');

                const fallbackUser = {
                    id: 'local-' + Date.now(),
                    email: email,
                    name: resolvedName,
                    employee_id: resolvedEmpId,
                    position: resolvedPos,
                    role: effectiveRole,
                    status: 'active',
                    _isOfflineFallback: true,
                    permissions: {
                        can_upload_excel: true,
                        can_edit_wbs: true,
                        can_manage_punchlist: true,
                        can_export_report: true,
                        can_manage_users: isAdm
                    }
                };

                window.currentUser = fallbackUser;
                window.currentUserEmpId = resolvedEmpId;
                window.currentUserName = resolvedName;
                window.currentUserPosition = resolvedPos;
                window.currentUserEmail = email;
                window.authenticatedRole = effectiveRole;
                window.updateRole(effectiveRole, true);

                try {
                    localStorage.setItem('pcts_local_user', JSON.stringify(fallbackUser));
                } catch (_) { }

                if (typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }

                const btnLogin = document.getElementById('btnLogin');
                const userInfo = document.getElementById('userInfo');
                const userEmailDisplay = document.getElementById('userEmailDisplay');
                if (btnLogin) btnLogin.style.display = 'none';
                if (userInfo) userInfo.style.display = 'block';
                if (userEmailDisplay) userEmailDisplay.textContent = email;

                if (isAdm) {
                    window.loadAdminUsers();
                }

                document.getElementById('loginModal').style.display = 'none';
                document.getElementById('loginForm').reset();
                alert(`เข้าสู่ระบบแบบออฟไลน์ (${effectiveRole.toUpperCase()}) — หมายเหตุ: โหมดนี้ยังไม่ได้เชื่อมต่อ Cloud Auth จะไม่สามารถซิงค์ขึ้น Supabase Cloud ได้จนกว่าจะเข้าสู่ระบบออนไลน์`);
                btn.textContent = 'เข้าสู่ระบบ';
                btn.disabled = false;
                return;
            }

            if (isExplicitBadCreds) {
                alert('เข้าสู่ระบบไม่สำเร็จ: อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
            } else {
                alert('เข้าสู่ระบบ Cloud ไม่สำเร็จ: การเชื่อมต่อขัดข้องหรือหมดเวลา กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง');
            }
        }

        btn.textContent = 'เข้าสู่ระบบ';
        btn.disabled = false;
    });

    document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const empId = document.getElementById('regEmpId').value.trim();
        const email = document.getElementById('regEmail').value.trim();
        const password = document.getElementById('regPassword').value;
        const btn = document.getElementById('regBtnSpinner');

        btn.textContent = 'กำลังสมัคร...';
        btn.disabled = true;

        let regSuccess = false;

        // 1. Try Supabase sign up
        try {
            const { data, error } = await db.auth.signUp({ email, password });
            if (!error && data && data.user) {
                regSuccess = true;
                await db.from('user_roles').insert([
                    { id: data.user.id, email: email, employee_id: empId, role: 'pending' }
                ]);
            }
        } catch (e) {
            console.warn('Supabase signup bypass note:', e.message);
        }

        // 2. Also register in local server
        try {
            await fetchWithTimeout('/api/users/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email,
                    employee_id: empId,
                    role: 'pending',
                    status: 'pending'
                })
            }, 2500);
            regSuccess = true;
        } catch (e) { }

        if (regSuccess) {
            alert('สมัครใช้งานสำเร็จ! กรุณารอ Admin อนุมัติสิทธิ์การใช้งาน (Pending Approval)');
            document.getElementById('loginModal').style.display = 'none';
            document.getElementById('registerForm').reset();
            window.logout();
        } else {
            alert('สมัครใช้งานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
        }

        btn.textContent = 'สมัครใช้งาน';
        btn.disabled = false;
    });

    window.togglePasswordFieldVisibility = function (inputId, btn) {
        const inp = document.getElementById(inputId);
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        if (btn) {
            btn.innerHTML = show ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
        }
    };

    window.closeLoginModal = function () {
        const m = document.getElementById('loginModal');
        if (m) m.style.display = 'none';
        window._pctsResetPreviewMode = false;
        window._pctsInPasswordRecovery = false;
    };

    function setAuthBanner(bannerId, tone, htmlMsg) {
        const el = document.getElementById(bannerId);
        if (!el) return;
        if (!htmlMsg) {
            el.style.display = 'none';
            el.innerHTML = '';
            return;
        }
        el.className = `auth-status-banner tone-${tone || 'warning'}`;
        el.innerHTML = htmlMsg;
        el.style.display = 'block';
    }

    function translateAuthErrorThai(err) {
        const raw = String(err?.message || err || '').trim();
        const low = raw.toLowerCase();
        if (low.includes('rate limit') || low.includes('too many') || low.includes('429') || low.includes('security purposes')) {
            return 'ส่งอีเมลถี่เกินกำหนด (Supabase แผนฟรีจำกัด 2 ฉบับ/ชั่วโมง หรือรอ 60 วินาทีต่อครั้ง) กรุณารอสักครู่แล้วลองใหม่ หรือตั้งค่า Custom SMTP';
        }
        if (low.includes('same password') || low.includes('different from the old')) {
            return 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม กรุณากำหนดรหัสผ่านอื่น';
        }
        if (low.includes('at least 6') || low.includes('weak_password') || low.includes('short')) {
            return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
        }
        if (low.includes('expired') || low.includes('invalid') || low.includes('otp_expired') || low.includes('session missing') || low.includes('auth session')) {
            return 'ลิงก์รีเซ็ตรหัสผ่านหมดอายุหรือถูกใช้งานไปแล้ว กรุณากด "ขอลิงก์รีเซ็ตใหม่" อีกครั้ง';
        }
        if (low.includes('invalid email') || low.includes('unable to validate email')) {
            return 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีเมลอีกครั้ง';
        }
        return raw || 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง';
    }

    function getPasswordRecoveryRedirectUrl() {
        const origin = window.location.origin;
        if (origin && origin.startsWith('http')) {
            return `${origin}/?pcts_recovery=1`;
        }
        return 'https://pcts-psctm.vercel.app/?pcts_recovery=1';
    }

    function cleanRecoveryUrlParams() {
        try {
            const url = new URL(window.location.href);
            url.searchParams.delete('pcts_recovery');
            url.searchParams.delete('code');
            url.searchParams.delete('type');
            url.searchParams.delete('error');
            url.searchParams.delete('error_code');
            url.searchParams.delete('error_description');
            const cleanHash = (url.hash && (url.hash.includes('access_token') || url.hash.includes('type=recovery') || url.hash.includes('error='))) ? '' : url.hash;
            window.history.replaceState({}, document.title, url.pathname + (url.search || '') + cleanHash);
        } catch (_) { }
    }

    function updateResetPasswordStrengthUI() {
        const pw = document.getElementById('newPassword')?.value || '';
        const cfm = document.getElementById('confirmNewPassword')?.value || '';
        const bars = document.querySelectorAll('#resetPwStrengthWrap .auth-sbar');
        const txt = document.getElementById('resetPwStrengthText');
        const hint = document.getElementById('resetPwMatchHint');
        const submitBtn = document.getElementById('resetBtnSpinner');

        let score = 0;
        if (pw.length >= 6) score++;
        if (pw.length >= 8) score++;
        if (/[0-9]/.test(pw) && /[a-zA-Z]/.test(pw)) score++;
        if (/[^a-zA-Z0-9]/.test(pw) || (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && pw.length >= 8)) score++;

        const palette = ['#e2e8f0', '#ef4444', '#f59e0b', '#0ea5e9', '#10b981'];
        const labels = ['กรอกอย่างน้อย 6 ตัวอักษร', 'รหัสผ่านอ่อน', 'ปานกลาง', 'ค่อนข้างแข็งแรง', 'แข็งแรงมาก'];
        bars.forEach((b, i) => {
            b.style.backgroundColor = i < score ? palette[score] : '#e2e8f0';
        });
        if (txt) {
            txt.textContent = pw.length === 0 ? labels[0] : (pw.length < 6 ? `ต้องครบ 6 ตัวอักษร (${pw.length}/6)` : labels[score]);
            txt.style.color = pw.length < 6 ? '#dc2626' : palette[score];
        }

        const isMatched = pw.length >= 6 && cfm.length > 0 && pw === cfm;
        if (hint) {
            if (!cfm) {
                hint.textContent = '';
            } else if (pw === cfm) {
                hint.innerHTML = '<span style="color:#059669;"><i class="fa-solid fa-circle-check"></i> รหัสผ่านทั้งสองช่องตรงกัน</span>';
            } else {
                hint.innerHTML = '<span style="color:#dc2626;"><i class="fa-solid fa-circle-xmark"></i> รหัสผ่านยืนยันไม่ตรงกัน</span>';
            }
        }
        if (submitBtn && !submitBtn.dataset.busy) {
            submitBtn.disabled = (pw.length > 0 && cfm.length > 0 && !isMatched);
        }
    }

    document.getElementById('newPassword')?.addEventListener('input', updateResetPasswordStrengthUI);
    document.getElementById('confirmNewPassword')?.addEventListener('input', updateResetPasswordStrengthUI);

    window.openResetPasswordScreen = function (emailText = '', isPreview = false) {
        window._pctsResetPreviewMode = !!isPreview;
        window._pctsInPasswordRecovery = !isPreview;
        const modal = document.getElementById('loginModal');
        if (modal) modal.style.display = 'flex';
        window.switchAuthTab('reset');

        const badge = document.getElementById('resetAccountBadge');
        if (badge) {
            if (isPreview) {
                badge.innerHTML = '<i class="fa-solid fa-flask"></i> โหมดทดสอบหน้าจอ (ไม่มีการเปลี่ยนรหัสผ่านจริง)';
                badge.style.display = 'inline-flex';
            } else if (emailText) {
                badge.innerHTML = `<i class="fa-solid fa-user-shield"></i> ${typeof window.escapeHtml === 'function' ? window.escapeHtml(emailText) : emailText}`;
                badge.style.display = 'inline-flex';
            } else {
                badge.style.display = 'none';
            }
        }
        const pwEl = document.getElementById('newPassword');
        const cfEl = document.getElementById('confirmNewPassword');
        if (pwEl) pwEl.value = '';
        if (cfEl) cfEl.value = '';
        setAuthBanner('resetStatusBanner', isPreview ? 'warning' : null, isPreview
            ? '<i class="fa-solid fa-circle-info"></i> <strong>โหมดพรีวิวสำหรับ Admin:</strong> ทดสอบกรอกรหัสผ่าน/ตรวจความแข็งแรง/ตรวจการยืนยันรหัสผ่านได้โดยไม่กระทบข้อมูลจริง'
            : '');
        updateResetPasswordStrengthUI();
        setTimeout(() => { if (pwEl) pwEl.focus(); }, 60);
    };

    // Forgot Password Form Listener (with cooldown, pre-fill & friendly Thai banners)
    let forgotCooldownTimer = null;
    document.getElementById('forgotPasswordForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailInput = document.getElementById('forgotEmail');
        const email = (emailInput?.value || '').trim().toLowerCase();
        const btn = document.getElementById('forgotBtnSpinner');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setAuthBanner('forgotStatusBanner', 'error', '<i class="fa-solid fa-circle-exclamation"></i> กรุณากรอกอีเมลให้ถูกต้อง');
            return;
        }

        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังส่งลิงก์ทางอีเมล...';
        btn.disabled = true;
        setAuthBanner('forgotStatusBanner', null, '');

        try {
            const redirectTo = getPasswordRecoveryRedirectUrl();
            const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo });
            if (error) throw error;

            setAuthBanner('forgotStatusBanner', 'success',
                `<i class="fa-solid fa-circle-check"></i> <strong>ส่งลิงก์รีเซ็ตรหัสผ่านเรียบร้อยแล้ว!</strong><br>` +
                `กรุณาตรวจสอบกล่องข้อความ (หรือโฟลเดอร์ Spam/Junk) ของ <strong>${typeof window.escapeHtml === 'function' ? window.escapeHtml(email) : email}</strong> แล้วคลิกลิงก์เพื่อตั้งรหัสผ่านใหม่`);

            // 60-second resend cooldown matching Supabase max_frequency
            let remain = 60;
            if (forgotCooldownTimer) clearInterval(forgotCooldownTimer);
            btn.innerHTML = `<i class="fa-regular fa-clock"></i> ส่งลิงก์อีกครั้งได้ใน ${remain} วินาที`;
            forgotCooldownTimer = setInterval(() => {
                remain--;
                if (remain <= 0) {
                    clearInterval(forgotCooldownTimer);
                    forgotCooldownTimer = null;
                    btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> ส่งลิงก์รีเซ็ตรหัสผ่านทางอีเมล';
                    btn.disabled = false;
                } else {
                    btn.innerHTML = `<i class="fa-regular fa-clock"></i> ส่งลิงก์อีกครั้งได้ใน ${remain} วินาที`;
                }
            }, 1000);
        } catch (err) {
            setAuthBanner('forgotStatusBanner', 'error', `<i class="fa-solid fa-triangle-exclamation"></i> ${translateAuthErrorThai(err)}`);
            btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> ส่งลิงก์รีเซ็ตรหัสผ่านทางอีเมล';
            btn.disabled = false;
        }
    });

    // Reset Password Form Listener (Confirm Password + Strength Validation + Safe Preview Mode)
    document.getElementById('resetPasswordForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPassword = document.getElementById('newPassword')?.value || '';
        const confirmPassword = document.getElementById('confirmNewPassword')?.value || '';
        const btn = document.getElementById('resetBtnSpinner');

        if (newPassword.length < 6) {
            setAuthBanner('resetStatusBanner', 'error', '<i class="fa-solid fa-circle-exclamation"></i> รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
            return;
        }
        if (newPassword !== confirmPassword) {
            setAuthBanner('resetStatusBanner', 'error', '<i class="fa-solid fa-circle-exclamation"></i> รหัสผ่านใหม่และช่องยืนยันรหัสผ่านไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
            return;
        }

        if (window._pctsResetPreviewMode) {
            setAuthBanner('resetStatusBanner', 'success', '<i class="fa-solid fa-circle-check"></i> <strong>ทดสอบผ่านเรียบร้อย!</strong> การตรวจสอบรหัสผ่านและความตรงกันทำงานสมบูรณ์ (ไม่ได้เปลี่ยนรหัสผ่านจริงเนื่องจากอยู่ในโหมดทดสอบ)');
            return;
        }

        btn.dataset.busy = '1';
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึกรหัสผ่านใหม่...';
        btn.disabled = true;

        try {
            const { data: sessData } = await db.auth.getSession();
            if (!sessData || !sessData.session) {
                throw new Error('Auth session missing');
            }
            const userEmail = sessData.session.user?.email || '';
            const { error } = await db.auth.updateUser({ password: newPassword });
            if (error) throw error;

            window._pctsInPasswordRecovery = false;
            cleanRecoveryUrlParams();
            setAuthBanner('resetStatusBanner', 'success', '<i class="fa-solid fa-circle-check"></i> <strong>ตั้งรหัสผ่านใหม่สำเร็จแล้ว!</strong> กำลังพาคุณกลับไปหน้าเข้าสู่ระบบ...');

            const loginEmailEl = document.getElementById('loginEmail');
            if (loginEmailEl && userEmail) loginEmailEl.value = userEmail;

            if (typeof window.Toastify === 'function') {
                window.Toastify({
                    text: 'ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว สามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที',
                    duration: 3600,
                    gravity: 'top',
                    position: 'right',
                    style: { background: 'linear-gradient(135deg,#059669,#10b981)', borderRadius: '10px', fontFamily: "'Prompt',sans-serif" }
                }).showToast();
            }

            setTimeout(() => {
                setAuthBanner('resetStatusBanner', null, '');
                window.switchAuthTab('login');
            }, 1400);
        } catch (err) {
            setAuthBanner('resetStatusBanner', 'error', `<i class="fa-solid fa-triangle-exclamation"></i> ${translateAuthErrorThai(err)}`);
        } finally {
            delete btn.dataset.busy;
            btn.innerHTML = '<i class="fa-solid fa-shield-check"></i> ยืนยันการตั้งรหัสผ่านใหม่';
            btn.disabled = false;
        }
    });

    // Admin Password Recovery Test & Diagnostics Modal
    window.openPasswordRecoveryTestModal = function () {
        if (String(window.currentRole || window.authenticatedRole || '').toLowerCase() !== 'admin') {
            alert('เฉพาะสิทธิ์ Admin เท่านั้นที่สามารถเปิดเครื่องมือทดสอบนี้ได้');
            return;
        }
        let backdrop = document.getElementById('pctsPwRecoveryTestModal');
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.id = 'pctsPwRecoveryTestModal';
            backdrop.className = 'pcts-pro-backdrop';
            backdrop.innerHTML = `
                <div class="pcts-pro-dialog" onclick="event.stopPropagation()">
                    <div class="pcts-pro-hdr">
                        <div class="pcts-pro-hdr-title">
                            <i class="fa-solid fa-key" style="font-size:20px;"></i>
                            <div>
                                <h3>ทดสอบและส่งลิงก์รีเซ็ตรหัสผ่าน (Password Recovery Test)</h3>
                                <p>ตรวจสอบ Redirect URL, พรีวิวหน้าตั้งรหัสผ่านใหม่ หรือส่งลิงก์รีเซ็ตจริงไปยังอีเมลที่ลงทะเบียน</p>
                            </div>
                        </div>
                        <button type="button" class="pcts-pro-close" onclick="document.getElementById('pctsPwRecoveryTestModal').classList.remove('open')">&times;</button>
                    </div>
                    <div class="pcts-pro-body">
                        <div style="padding:12px 14px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:14px;font-size:12.5px;line-height:1.7;">
                            <div><strong><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> Supabase Auth Endpoint:</strong> <code>${SUPABASE_URL}</code></div>
                            <div><strong><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> Redirect URL ปลายทาง:</strong> <code id="pwDiagRedirectUrl"></code></div>
                            <div style="color:#64748b;font-size:11.5px;margin-top:4px;"><i class="fa-solid fa-circle-info"></i> หมายเหตุ: อีเมลฟรีของ Supabase จำกัดการส่ง 2 ฉบับ/ชั่วโมง (หากต้องการส่งไม่จำกัดและใช้เทมเพลตภาษาไทย กฟภ. สามารถตั้งค่า Custom SMTP ใน Supabase Dashboard)</div>
                        </div>

                        <div class="pcts-pro-field">
                            <label for="pwTestTargetEmail">เลือกหรือพิมพ์อีเมลผู้ใช้งานเพื่อส่งลิงก์รีเซ็ตรหัสผ่านจริง</label>
                            <input type="email" id="pwTestTargetEmail" list="pwTestEmailDatalist" placeholder="เช่น puwadol0527@gmail.com">
                            <datalist id="pwTestEmailDatalist"></datalist>
                        </div>

                        <div id="pwTestDiagResult" class="auth-status-banner" style="display:none;"></div>

                        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                            <button type="button" id="btnSendTestRecoveryEmail" class="pcts-pro-btn pcts-pro-btn-primary" onclick="window.runAdminSendRecoveryEmail()">
                                <i class="fa-solid fa-paper-plane"></i> ส่งลิงก์รีเซ็ตจริงเข้าอีเมลนี้
                            </button>
                            <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="document.getElementById('pctsPwRecoveryTestModal').classList.remove('open'); window.openResetPasswordScreen('', true);">
                                <i class="fa-solid fa-eye"></i> ทดสอบหน้าตั้งรหัสผ่านใหม่ (Preview)
                            </button>
                        </div>
                    </div>
                    <div class="pcts-pro-ftr">
                        <span style="font-size:11.5px;color:#64748b;">รองรับทั้งลิงก์แบบ Hash (#type=recovery) และ PKCE (?code=...)</span>
                        <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="document.getElementById('pctsPwRecoveryTestModal').classList.remove('open')">ปิด</button>
                    </div>
                </div>
            `;
            backdrop.addEventListener('click', () => backdrop.classList.remove('open'));
            document.body.appendChild(backdrop);
        }

        const redirEl = document.getElementById('pwDiagRedirectUrl');
        if (redirEl) redirEl.textContent = getPasswordRecoveryRedirectUrl();
        const emailInp = document.getElementById('pwTestTargetEmail');
        if (emailInp && !emailInp.value) emailInp.value = window.currentUserEmail || '';

        // Populate datalist from loaded admin users
        const dl = document.getElementById('pwTestEmailDatalist');
        const usersArr = Array.isArray(window.adminUsersList) ? window.adminUsersList : [];
        if (dl && usersArr.length > 0) {
            dl.innerHTML = usersArr
                .filter(u => u && u.email)
                .map(u => `<option value="${typeof window.escapeHtml === 'function' ? window.escapeHtml(u.email) : u.email}"></option>`)
                .join('');
        }
        setAuthBanner('pwTestDiagResult', null, '');
        backdrop.classList.add('open');
    };

    window.runAdminSendRecoveryEmail = async function () {
        const email = (document.getElementById('pwTestTargetEmail')?.value || '').trim().toLowerCase();
        const btn = document.getElementById('btnSendTestRecoveryEmail');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setAuthBanner('pwTestDiagResult', 'error', '<i class="fa-solid fa-circle-exclamation"></i> กรุณากรอกอีเมลที่ถูกต้องก่อนกดส่งทดสอบ');
            return;
        }
        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังส่งลิงก์...';
        try {
            const redirectTo = getPasswordRecoveryRedirectUrl();
            const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo });
            if (error) throw error;
            setAuthBanner('pwTestDiagResult', 'success',
                `<i class="fa-solid fa-circle-check"></i> <strong>ส่งลิงก์รีเซ็ตรหัสผ่านสำเร็จ!</strong> ปลายทาง Redirect: <code>${redirectTo}</code><br>กรุณาตรวจกล่องข้อความของ <strong>${typeof window.escapeHtml === 'function' ? window.escapeHtml(email) : email}</strong>`);
        } catch (err) {
            setAuthBanner('pwTestDiagResult', 'error', `<i class="fa-solid fa-triangle-exclamation"></i> ${translateAuthErrorThai(err)}`);
        } finally {
            btn.disabled = false;
            btn.innerHTML = origHtml;
        }
    };

    // Detect recovery link (both #type=recovery & PKCE ?pcts_recovery=1&code=...) or expired link errors on page load
    async function handleInitialRecoveryUrl() {
        const st = window._pctsInitialRecoveryState;
        if (!st) return;

        if (st.errCode) {
            const modal = document.getElementById('loginModal');
            if (modal) modal.style.display = 'flex';
            window.switchAuthTab('forgot');
            setAuthBanner('forgotStatusBanner', 'error',
                `<i class="fa-solid fa-clock-rotate-left"></i> <strong>${translateAuthErrorThai(st.errCode + ' ' + st.errDesc)}</strong>`);
            cleanRecoveryUrlParams();
            return;
        }

        if (st.isRecovery) {
            window._pctsInPasswordRecovery = true;
            if (st.pkceCode) {
                try {
                    await db.auth.exchangeCodeForSession(st.pkceCode);
                } catch (exErr) {
                    const modal = document.getElementById('loginModal');
                    if (modal) modal.style.display = 'flex';
                    window.switchAuthTab('forgot');
                    setAuthBanner('forgotStatusBanner', 'error', `<i class="fa-solid fa-triangle-exclamation"></i> ${translateAuthErrorThai(exErr)}`);
                    cleanRecoveryUrlParams();
                    return;
                }
            }
            let recEmail = '';
            try {
                const { data } = await db.auth.getSession();
                recEmail = data?.session?.user?.email || '';
            } catch (_) { }
            window.openResetPasswordScreen(recEmail, false);
        }
    }
    setTimeout(handleInitialRecoveryUrl, 180);

    window.logout = async function () {
        window.authenticatedRole = 'viewer';
        window.currentUser = null;
        window.currentUserPermissions = {};
        try {
            localStorage.removeItem('pcts_local_user');
        } catch (e) { }
        if (typeof window.updateRole === 'function') {
            window.updateRole('viewer', true);
        }
        const btnLogin = document.getElementById('btnLogin');
        const userInfo = document.getElementById('userInfo');
        if (btnLogin) btnLogin.style.display = 'block';
        if (userInfo) userInfo.style.display = 'none';
        try {
            await db.auth.signOut();
        } catch (e) { }
    };

    // Restore offline/intranet session if saved
    try {
        const storedUser = localStorage.getItem('pcts_local_user');
        if (storedUser) {
            const user = JSON.parse(storedUser);
            if (user && (user.role || user.email)) {
                const effectiveRole = (typeof window.resolveEffectiveUserRole === 'function')
                    ? window.resolveEffectiveUserRole(user, user.email)
                    : (user.role || 'viewer');
                user.role = effectiveRole;
                window.currentUser = user;
                window.currentUserEmpId = user.employee_id || '';
                window.currentUserName = user.name || '';
                window.currentUserPosition = user.position || '';
                const pPos = (typeof window.extractPositionFromName === 'function') ? window.extractPositionFromName(user.name) : '';
                if (pPos) {
                    window.currentUserPosition = pPos;
                    user.position = pPos;
                }
                window.currentUserEmail = user.email || '';
                window.currentUserPermissions = user.permissions || {};
                window.authenticatedRole = effectiveRole;
                window.updateRole(effectiveRole, true);

                if (typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }

                const btnLogin = document.getElementById('btnLogin');
                const userInfo = document.getElementById('userInfo');
                const userEmailDisplay = document.getElementById('userEmailDisplay');
                if (btnLogin) btnLogin.style.display = 'none';
                if (userInfo) userInfo.style.display = 'block';
                if (userEmailDisplay) userEmailDisplay.textContent = user.email;
                if (user.role === 'admin') {
                    window.loadAdminUsers();
                }
            }
        }
    } catch (e) { }

    // Listen to Auth State Changes (IMPORTANT: callback MUST return synchronously and defer async DB queries
    // via setTimeout(..., 0) so GoTrueClient releases its auth lock immediately without deadlocking db.from()!)
    db.auth.onAuthStateChange((event, session) => {
        console.log('Auth event:', event, session);
        if (event === 'PASSWORD_RECOVERY') {
            window.openResetPasswordScreen(session?.user?.email || '', false);
            return;
        }
        setTimeout(() => {
            (async () => {
        if (session) {
            window._pctsHasSupabaseSession = true;
            document.getElementById('btnLogin').style.display = 'none';
            document.getElementById('userInfo').style.display = 'block';
            document.getElementById('userEmailDisplay').textContent = session.user.email;
            const email = (session.user.email || '').toLowerCase();
            window.currentUserEmail = email;

            // Get role & permissions from DB or User Metadata / Known Admin
            try {
                let userRoleData = null;
                try {
                    const { data, error } = await db.from('user_roles').select('*').eq('id', session.user.id).maybeSingle();
                    if (data && data.role) {
                        userRoleData = data;
                    } else if (session.user.email) {
                        const { data: emailData } = await db.from('user_roles').select('*').eq('email', session.user.email).maybeSingle();
                        if (emailData && emailData.role) {
                            userRoleData = emailData;
                        }
                    }
                } catch (dbErr) {
                    console.warn('DB user_roles lookup note:', dbErr.message);
                }

                // Determine effective role from all sources (DB, Metadata, Email, Local Overrides)
                const effectiveRole = window.resolveEffectiveUserRole(userRoleData || session.user, email);
                const isAdm = (effectiveRole === 'admin');

                if (!userRoleData) {
                    userRoleData = {
                        id: session.user.id,
                        email: session.user.email,
                        employee_id: session.user.user_metadata?.employee_id || (isAdm ? '500744' : ''),
                        role: effectiveRole,
                        status: 'active'
                    };
                    try {
                        await db.from('user_roles').insert([userRoleData]);
                    } catch (_) { }
                } else if (isAdm) {
                    userRoleData.role = 'admin';
                }

                // Update last_login timestamp to LAN server only when server.py is active
                if (isLocalEnv && window.DashboardStorage && typeof window.DashboardStorage.isServerMode === 'function') {
                    const hasLanServer = await window.DashboardStorage.isServerMode().catch(() => false);
                    if (hasLanServer) {
                        const nowText = typeof window.formatDateTimeBE === 'function'
                            ? window.formatDateTimeBE(new Date(), '-', true)
                            : new Date().toLocaleString('th-TH');
                        try {
                            await fetchWithTimeout('/api/users/save', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    id: session.user.id,
                                    email: session.user.email,
                                    employee_id: userRoleData?.employee_id || '',
                                    role: effectiveRole,
                                    last_login: nowText
                                })
                            }, 2000);
                        } catch (e) { }
                    }
                }

                // ดึงโปรไฟล์ที่เคยแก้ไขและบันทึกไว้ในเบราว์เซอร์สำหรับบัญชีนี้
                let savedProfile = null;
                try {
                    if (email) {
                        savedProfile = JSON.parse(localStorage.getItem('pcts_inspector_profile_' + email) || 'null');
                    }
                    if (!savedProfile) {
                        savedProfile = JSON.parse(localStorage.getItem('pcts_custom_inspector_profile') || 'null');
                    }
                } catch (_) { }

                let matchedUser = null;
                try {
                    const overrides = JSON.parse(localStorage.getItem('pcts_user_role_overrides') || '{}');
                    matchedUser = overrides[email] || overrides[String(session.user.id)];
                    if (!matchedUser) {
                        const cached = JSON.parse(localStorage.getItem('pcts_cached_users') || '[]');
                        matchedUser = cached.find(cu => (cu.email && cu.email.toLowerCase() === email) || String(cu.id) === String(session.user.id));
                    }
                } catch (_) { }

                const metaName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || '';
                const metaEmpId = session.user.user_metadata?.employee_id || '';
                const metaPos = session.user.user_metadata?.position || '';

                let resolvedName = userRoleData.name || metaName || savedProfile?.name || matchedUser?.name || '';
                let resolvedEmpId = userRoleData.employee_id || metaEmpId || savedProfile?.employee_id || matchedUser?.employee_id || '';
                let resolvedPos = userRoleData.position || metaPos || savedProfile?.position || matchedUser?.position || '';

                // หากยังไม่มีชื่อ ให้สร้างชื่อที่เป็นมิตรจากอีเมลของตนเอง ไม่สวมชื่อผู้อื่น
                if (!resolvedName && email) {
                    if (isAdm) {
                        resolvedName = 'นายภูวดล สุขสงวน (หผ.จส.กรย.(ก3))';
                        if (!resolvedEmpId) resolvedEmpId = '500744';
                        resolvedPos = 'หผ.จส.กรย.(ก3)';
                    } else {
                        const prefix = email.split('@')[0];
                        const parts = prefix.split(/[._-]/).filter(Boolean);
                        if (parts.length >= 2) {
                            resolvedName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1) + ' ' + parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
                        } else if (parts.length === 1) {
                            resolvedName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
                        } else {
                            resolvedName = prefix;
                        }
                    }
                }

                // ดึงตำแหน่งจากข้อความในวงเล็บที่อยู่หลังชื่อ นามสกุล
                const parenPos = window.extractPositionFromName(resolvedName);
                if (parenPos) {
                    resolvedPos = parenPos;
                } else if (!resolvedPos) {
                    resolvedPos = isAdm ? 'หผ.จส.กรย.(ก3)' : 'วิศวกรควบคุมงาน (Editor)';
                }

                const userRole = effectiveRole;

                window.currentUser = {
                    ...session.user.user_metadata,
                    ...userRoleData,
                    email: session.user.email,
                    id: session.user.id,
                    name: resolvedName,
                    employee_id: resolvedEmpId,
                    position: resolvedPos,
                    role: userRole
                };
                window.currentUserEmpId = resolvedEmpId;
                window.currentUserName = resolvedName;
                window.currentUserPosition = resolvedPos;

                try {
                    localStorage.setItem('pcts_local_user', JSON.stringify(window.currentUser));
                } catch (_) { }

                let perms = userRoleData.permissions;
                if (typeof perms === 'string') {
                    try { perms = JSON.parse(perms); } catch (e) { perms = {}; }
                }
                window.currentUserPermissions = perms || {};

                if (userRole === 'pending' || userRoleData.status === 'pending') {
                    alert('บัญชีของคุณอยู่ระหว่างรอการอนุมัติ (Pending) จาก Admin ครับ');
                    await window.logout();
                    return;
                }

                if (userRoleData.status === 'suspended') {
                    alert('บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อ Admin');
                    await window.logout();
                    return;
                }

                window.authenticatedRole = userRole;
                window.updateRole(userRole, true);
                if (typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }
                if (userRole === 'admin') {
                    window.loadAdminUsers();
                }
                if (window.PCTSOfflineOutbox && window.PCTSOfflineOutbox.getPendingCount() > 0) {
                    setTimeout(() => window.PCTSOfflineOutbox.flushAll(false), 900);
                }
                if (window._pctsPostLoginTargetView && (userRole === 'admin' || userRole === 'editor')) {
                    const nextTarget = window._pctsPostLoginTargetView;
                    window._pctsPostLoginTargetView = null;
                    if (typeof window.switchToViewSection === 'function') {
                        setTimeout(() => window.switchToViewSection(nextTarget), 120);
                    }
                }
            } catch (err) {
                console.warn('Role fetch note:', err);
                const fallbackRole = window.resolveEffectiveUserRole(session.user, email);
                window.authenticatedRole = fallbackRole;
                window.updateRole(fallbackRole, true);
                if (typeof window.syncUploaderIdentityFields === 'function') {
                    window.syncUploaderIdentityFields(true);
                }
            }
        } else {
            window._pctsHasSupabaseSession = false;
            if (urlParams.get('role') === 'admin') {
                window.authenticatedRole = 'admin';
                if (typeof window.updateRole === 'function') {
                    window.updateRole('admin', true);
                }
                window.loadAdminUsers();
            } else if (!isLocalEnv && navigator.onLine !== false && localStorage.getItem('pcts_local_user')) {
                // On HTTPS production, never trap mobile users in a stale zombie pcts_local_user without a valid Supabase JWT
                const recheck = (typeof window.ensureCloudAuthSession === 'function')
                    ? await window.ensureCloudAuthSession()
                    : { hasSession: false };
                if (!recheck.hasSession) {
                    try { localStorage.removeItem('pcts_local_user'); } catch (_) { }
                    window.currentUser = null;
                    window.currentUserPermissions = {};
                    window.authenticatedRole = 'viewer';
                    const btnLoginEl = document.getElementById('btnLogin');
                    const userInfoEl = document.getElementById('userInfo');
                    if (btnLoginEl) btnLoginEl.style.display = 'block';
                    if (userInfoEl) userInfoEl.style.display = 'none';
                    if (typeof window.updateRole === 'function') {
                        window.updateRole('viewer', true);
                    }
                    if (event !== 'SIGNED_OUT' && typeof Toastify === 'function') {
                        Toastify({
                            text: 'เซสชันเข้าสู่ระบบ Cloud หมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้งเพื่อบันทึกข้อมูล',
                            duration: 5000,
                            close: true,
                            gravity: 'top',
                            position: 'right',
                            style: {
                                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                                borderRadius: '10px',
                                fontFamily: "'Prompt', 'Sarabun', sans-serif",
                                fontSize: '13px'
                            }
                        }).showToast();
                    }
                }
            } else if (!localStorage.getItem('pcts_local_user')) {
                document.getElementById('btnLogin').style.display = 'block';
                document.getElementById('userInfo').style.display = 'none';
                // ถ้าเป็นการทดสอบบนเครื่อง Local/file:// ให้สิทธิ์เป็น Admin เริ่มต้นเพื่อความสะดวกในการทดสอบฟังก์ชัน
                window.authenticatedRole = isLocalEnv ? 'admin' : 'viewer';
                if (typeof window.updateRole === 'function') {
                    window.updateRole(window.authenticatedRole, true);
                }
            }
        }
            })().catch(err => console.warn('Auth state async handler note:', err));
        }, 0);
    });

    // --- Fullscreen Toggle Logic ---
    window.toggleFullScreen = function () {
        const doc = document;
        const docEl = doc.documentElement;
        const isFull = !!(doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement || doc.msFullscreenElement);
        if (!isFull) {
            if (docEl.requestFullscreen) docEl.requestFullscreen().catch(e => console.warn(e));
            else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
            else if (docEl.msRequestFullscreen) docEl.msRequestFullscreen();
        } else {
            if (doc.exitFullscreen) doc.exitFullscreen().catch(e => console.warn(e));
            else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
            else if (doc.msExitFullscreen) doc.msExitFullscreen();
        }
    };

    window.updateFullscreenUI = function () {
        const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
        const btn = document.getElementById('fullscreenToggleBtn');
        const icon = document.getElementById('fullscreenIcon');
        const text = document.getElementById('fullscreenText');
        if (icon) icon.className = isFull ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
        if (text) text.innerText = isFull ? 'ย่อจอ' : 'เต็มจอ';
        if (btn) {
            btn.setAttribute('title', isFull ? 'ออกจากโหมดเต็มจอ (Exit Full Screen)' : 'ดูข้อมูลแบบเต็มจอ (Full Screen)');
            if (isFull) btn.classList.add('active'); else btn.classList.remove('active');
        }
    };
    document.addEventListener('fullscreenchange', window.updateFullscreenUI);
    document.addEventListener('webkitfullscreenchange', window.updateFullscreenUI);
    document.addEventListener('mozfullscreenchange', window.updateFullscreenUI);
    document.addEventListener('MSFullscreenChange', window.updateFullscreenUI);

    // --- Day / Night Theme Logic ---
    window.toggleTheme = function () {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
        const nextTheme = (currentTheme === 'dark') ? 'light' : 'dark';
        window.applyTheme(nextTheme);
    };

    window.applyTheme = function (theme) {
        const isDark = (theme === 'dark');
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        localStorage.setItem('pcts_theme', isDark ? 'dark' : 'light');
        const btn = document.getElementById('themeToggleBtn');
        const icon = document.getElementById('themeIcon');
        const text = document.getElementById('themeText');
        if (icon) icon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
        if (text) text.innerText = isDark ? 'กลางวัน' : 'กลางคืน';
        if (btn) {
            btn.setAttribute('title', isDark ? 'เปลี่ยนเป็นธีมกลางวัน (Light Mode)' : 'เปลี่ยนเป็นธีมกลางคืน (Dark Mode)');
            if (isDark) btn.classList.add('active'); else btn.classList.remove('active');
        }
        if (typeof window.updateChartsTheme === 'function') {
            window.updateChartsTheme(theme);
        }
        if (typeof window.psctmSetTheme === 'function') {
            window.psctmSetTheme(theme);
        }
    };

    window.updateChartsTheme = function (theme) {
        const isDark = (theme === 'dark');
        const textColor = isDark ? '#cbd5e1' : '#475569';
        const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(226, 232, 240, 0.7)';
        try {
            const rawScales = window.sChart && window.sChart.config && window.sChart.config.options && window.sChart.config.options.scales;
            if (rawScales) {
                if (rawScales.x && typeof rawScales.x === 'object') {
                    if (!rawScales.x.ticks || typeof rawScales.x.ticks !== 'object') rawScales.x.ticks = {};
                    rawScales.x.ticks.color = textColor;
                    if (!rawScales.x.grid || typeof rawScales.x.grid !== 'object') rawScales.x.grid = {};
                    rawScales.x.grid.color = gridColor;
                }
                if (rawScales.y && typeof rawScales.y === 'object') {
                    if (!rawScales.y.ticks || typeof rawScales.y.ticks !== 'object') rawScales.y.ticks = {};
                    rawScales.y.ticks.color = textColor;
                    if (!rawScales.y.grid || typeof rawScales.y.grid !== 'object') rawScales.y.grid = {};
                    rawScales.y.grid.color = gridColor;
                    if (rawScales.y.title && typeof rawScales.y.title === 'object') {
                        rawScales.y.title.color = textColor;
                    }
                }
                if (typeof window.sChart.update === 'function') {
                    window.sChart.update('none');
                }
            }
        } catch (err) {
            console.warn('updateChartsTheme skipped:', err);
        }
    };

    // Auto apply saved theme on startup
    (function () {
        const savedTheme = localStorage.getItem('pcts_theme') || 'light';
        window.applyTheme(savedTheme);
    })();

    // --- Project View Mode & Search State ---
    window.CURRENT_THAI_YEAR = new Date().getFullYear() + 543;
    try { localStorage.removeItem('pcts_year_filter'); } catch (e) {}
    window.currentYearFilter = window.CURRENT_THAI_YEAR.toString();
    window.currentProjectViewMode = localStorage.getItem('pcts_project_view_mode') || 'cards';
    window.dashboardSearchQuery = '';

    /**
     * วิเคราะห์และคำนวณปี พ.ศ. ที่โครงการมีความเคลื่อนไหว/ดำเนินงาน
     * - รองรับโครงการข้ามปี (Multi-year)
     * - รองรับเงื่อนไขโครงการที่ยังไม่แล้วเสร็จ ให้แสดงผลต่อเนื่องจนถึงปีปัจจุบัน ("หรือจนกว่างานจะแล้วเสร็จ")
     */
    window.getProjectActiveYears = function (p) {
        if (!p) return [window.CURRENT_THAI_YEAR];
        const currentYear = window.CURRENT_THAI_YEAR;
        const years = new Set();

        const addYear = (val) => {
            if (!val) return;
            let y = parseInt(val, 10);
            if (isNaN(y)) return;
            if (y >= 1900 && y <= 2400) y += 543; // แปลงปี ค.ศ. เป็น พ.ศ.
            if (y >= 2500 && y <= 2650) years.add(y);
        };

        const parseDate = (dStr) => {
            if (!dStr || typeof dStr !== 'string') return;
            const iso = dStr.match(/^(\d{4})[-/]/);
            if (iso) {
                addYear(iso[1]);
                return;
            }
            const thai = dStr.match(/(?:25|26)\d{2}/);
            if (thai) {
                addYear(thai[0]);
                return;
            }
            const d = new Date(dStr);
            if (!isNaN(d.getTime())) addYear(d.getFullYear());
        };

        // 1. จากวันเริ่มต้น/สิ้นสุดโครงการ
        if (p.startDate || p.start_date) parseDate(p.startDate || p.start_date);
        if (p.endDate || p.end_date) parseDate(p.endDate || p.end_date);

        // 2. จากแผนงานย่อย (tasks)
        if (p.tasks && Array.isArray(p.tasks) && p.tasks.length > 0) {
            p.tasks.forEach(t => {
                if (t.startDate) parseDate(t.startDate);
                if (t.endDate) parseDate(t.endDate);
            });
        }

        // 3. จากระบุปีเจาะจง (projectYear หรือ Tag [YEAR:...])
        if (p.projectYear) {
            const m = String(p.projectYear).match(/(?:25|26)\d{2}/g);
            if (m) m.forEach(y => addYear(y));
        }
        if (p.details && typeof p.details === 'string') {
            const tagM = p.details.match(/\[YEAR:(.*?)\]/);
            if (tagM) {
                const ym = tagM[1].match(/(?:25|26)\d{2}/g);
                if (ym) ym.forEach(y => addYear(y));
            }
        }

        // 4. จากข้อความระยะเวลา duration (เช่น "2568-2569" หรือ "ปี 69")
        if (p.duration && typeof p.duration === 'string') {
            const dm = p.duration.match(/(?:25|26)\d{2}/g);
            if (dm) dm.forEach(y => addYear(y));
            const shortM = p.duration.match(/(?:พ\.ศ\.|ปี|\b)[ ]*(?:25)?([5-9][0-9])\b/g);
            if (shortM && years.size === 0) {
                shortM.forEach(sm => {
                    const nm = sm.match(/([5-9][0-9])/);
                    if (nm) addYear(2500 + parseInt(nm[1], 10));
                });
            }
        }

        // 4.1 จากประวัติการเบิกจ่ายและรูปภาพ Before/After (คงข้อมูลปีเก่าๆ)
        if (Array.isArray(p.disbursements)) {
            p.disbursements.forEach(d => {
                if (d && d.year) addYear(d.year);
            });
        }
        if (Array.isArray(p.beforeAfterPhotos)) {
            p.beforeAfterPhotos.forEach(ba => {
                if (ba && ba.beforeDate) parseDate(ba.beforeDate);
                if (ba && ba.afterDate) parseDate(ba.afterDate);
            });
        }

        // 5. Fallback หากไม่มีระบุเลย ให้ใช้ปีปัจจุบัน
        if (years.size === 0) {
            years.add(currentYear);
        }

        const sorted = Array.from(years).sort((a, b) => a - b);
        const minYear = sorted[0];
        let maxYear = sorted[sorted.length - 1];

        // เงื่อนไขสำคัญ: "หรือ จนกว่างานโครงการจะแล้วเสร็จ"
        // ถ้าสถานะยังไม่ใช่ 'แล้วเสร็จ' และปีปัจจุบันล่วงเลยเกินปีแผนงานเดิม (currentYear > maxYear)
        // ให้ขยายช่วงปีจนถึงปีปัจจุบัน เพื่อให้แสดงผลในปัจจุบันอย่างต่อเนื่อง
        const isCompleted = (p.status === 'แล้วเสร็จ');
        if (!isCompleted && currentYear > maxYear) {
            maxYear = currentYear;
        }

        // สร้างรายการปีแบบต่อเนื่องทุกปี
        const activeYears = [];
        for (let y = minYear; y <= maxYear; y++) {
            activeYears.push(y);
        }
        return activeYears;
    };

    window.isProjectInYear = function (p, targetYear) {
        const pYears = window.getProjectActiveYears(p);
        if (!targetYear || targetYear === 'all') {
            return true;
        }
        const target = parseInt(targetYear, 10);
        if (isNaN(target)) return false;
        if (pYears.includes(target)) return true;
        // Carry forward active/uncompleted projects into current & upcoming operational years ("หรือจนกว่างานโครงการจะแล้วเสร็จ")
        const curYr = window.CURRENT_THAI_YEAR || (new Date().getFullYear() + 543);
        const maxYr = pYears.length > 0 ? Math.max(...pYears) : curYr;
        if (p && p.status !== 'แล้วเสร็จ' && target > maxYr && target >= curYr) {
            return true;
        }
        return false;
    };

    /**
     * ดึงปี พ.ศ. ทั้งหมดที่มีในระบบมาแสดงในตัวเลือก (Dropdown)
     * แสดงปีปัจจุบันเป็นค่าเริ่มต้น (Default), มีปีถัดไปให้เลือก และคงข้อมูลปีเก่าๆ ไว้ทั้งหมด
     */
    window.renderDashboardYearOptions = function () {
        const select = document.getElementById('dashboardYearSelect');
        if (!select) return;

        const currentYear = window.CURRENT_THAI_YEAR || (new Date().getFullYear() + 543);
        const nextYear = currentYear + 1;
        const allYearsSet = new Set([nextYear, currentYear]);

        const list = (window.projects && window.projects.length > 0) ? window.projects : (window.defaultProjects || []);
        list.forEach(p => {
            const pYears = window.getProjectActiveYears(p);
            pYears.forEach(y => {
                if (y >= 2560 && y <= nextYear && y !== 2579) {
                    allYearsSet.add(y);
                }
            });
        });

        // รวมปีจากหน้า PSCTM Dashboard เพื่อให้ตัวเลือกตรงกันทั้ง 2 หน้า
        if (typeof window.extractPsctmYears === 'function') {
            const psctmYears = window.extractPsctmYears();
            if (Array.isArray(psctmYears)) {
                psctmYears.forEach(y => {
                    if (y >= 2560 && y <= nextYear && y !== 2579) allYearsSet.add(y);
                });
            }
        }

        // จัดเรียงปีจากมากไปน้อย (เช่น ปีถัดไป, ปีปัจจุบัน [เลือกเป็น Default], ปีเก่าๆ ..., ทุกปีโครงการ)
        const orderedYears = Array.from(allYearsSet).sort((a, b) => b - a);

        let html = '';
        orderedYears.forEach(yr => {
            let label = `ปี ${yr}`;
            if (yr === currentYear) label = `ปี ${yr} (ปีปัจจุบัน)`;
            else if (yr === nextYear) label = `ปี ${yr} (ปีถัดไป)`;
            html += `<option value="${yr}">${label}</option>`;
        });
        html += `<option value="all">ทุกปีโครงการ (ทั้งหมด)</option>`;

        select.innerHTML = html;

        // ตรวจสอบค่าที่เลือกไว้ (ค่าเริ่มต้นเป็นปีปัจจุบัน)
        if (window.currentYearFilter && (window.currentYearFilter === 'all' || allYearsSet.has(parseInt(window.currentYearFilter, 10)))) {
            select.value = window.currentYearFilter;
        } else {
            select.value = currentYear.toString();
            window.currentYearFilter = currentYear.toString();
        }

        // ปรับ Badge หัวข้อหน้า
        const badge = document.getElementById('titleYearBadge');
        if (badge) {
            badge.innerText = window.currentYearFilter === 'all' ? 'ทุกปีโครงการ (ทั้งหมด)' : `ปี ${window.currentYearFilter}`;
        }
    };

    window.changeDashboardYearFilter = function (yearVal) {
        const currentYear = window.CURRENT_THAI_YEAR || (new Date().getFullYear() + 543);
        if (!yearVal) {
            yearVal = currentYear.toString();
        }
        window.currentYearFilter = yearVal;

        const badge = document.getElementById('titleYearBadge');
        if (badge) {
            badge.innerText = yearVal === 'all' ? 'ทุกปีโครงการ (ทั้งหมด)' : `ปี ${yearVal}`;
        }

        renderTables();

        if (typeof window.renderGisMap === 'function' && window.currentProjectViewMode === 'gis') {
            window.renderGisMap();
        }

        // Two-way synchronization with PSCTM Dashboard Year Selector
        if (typeof window.onPsctmYearChange === 'function') {
            window.onPsctmYearChange(yearVal, false);
        }
    };

    window.switchProjectView = function (mode, fromRenderTables = false) {
        const prevMode = window.currentProjectViewMode;
        window.currentProjectViewMode = mode;
        localStorage.setItem('pcts_project_view_mode', mode);
        if (!fromRenderTables && mode !== prevMode && window._pctsInactiveProjViewDirty && (mode === 'cards' || mode === 'table')) {
            window._pctsInactiveProjViewDirty = false;
            window.renderTables({ filterOnly: true });
            return;
        }

        const cardsSection = document.getElementById('projectCardsContainer');
        const tableContainer = document.getElementById('projectTableContainer');
        const gisContainer = document.getElementById('projectGisContainer');
        const btnCards = document.getElementById('btnViewCards');
        const btnTable = document.getElementById('btnViewTable');
        const btnGis = document.getElementById('btnViewGis');

        // Synchronize sidebar nav active state
        const gisNav = document.getElementById('sidebarNavGis');
        const dashNav = document.querySelector('.sidebar-nav li[data-target="dashboard-view"]');

        if (mode === 'cards') {
            if (cardsSection) cardsSection.style.display = 'block';
            if (tableContainer) tableContainer.style.display = 'none';
            if (gisContainer) gisContainer.style.display = 'none';
            if (btnCards) btnCards.classList.add('active');
            if (btnTable) btnTable.classList.remove('active');
            if (btnGis) btnGis.classList.remove('active');

            if (gisNav && gisNav.classList.contains('active')) {
                gisNav.classList.remove('active');
                if (dashNav) dashNav.classList.add('active');
            }
        } else if (mode === 'table') {
            if (cardsSection) cardsSection.style.display = 'none';
            if (tableContainer) tableContainer.style.display = 'flex';
            if (gisContainer) gisContainer.style.display = 'none';
            if (btnCards) btnCards.classList.remove('active');
            if (btnTable) btnTable.classList.add('active');
            if (btnGis) btnGis.classList.remove('active');

            if (gisNav && gisNav.classList.contains('active')) {
                gisNav.classList.remove('active');
                if (dashNav) dashNav.classList.add('active');
            }
        } else if (mode === 'gis') {
            if (cardsSection) cardsSection.style.display = 'none';
            if (tableContainer) tableContainer.style.display = 'none';
            if (gisContainer) gisContainer.style.display = 'flex';
            if (btnCards) btnCards.classList.remove('active');
            if (btnTable) btnTable.classList.remove('active');
            if (btnGis) btnGis.classList.add('active');

            if (gisNav && dashNav && dashNav.classList.contains('active')) {
                dashNav.classList.remove('active');
                gisNav.classList.add('active');
            }

            if (typeof window.renderGisMap === 'function') {
                window.renderGisMap();
            }
        }
    };

    let _dashSearchRaf = null;
    window.handleDashboardSearch = function (query) {
        window.dashboardSearchQuery = (query || '').trim().toLowerCase();
        const clearBtn = document.getElementById('clearSearchBtn');
        if (clearBtn) {
            clearBtn.style.display = window.dashboardSearchQuery ? 'block' : 'none';
        }
        if (_dashSearchRaf) cancelAnimationFrame(_dashSearchRaf);
        _dashSearchRaf = requestAnimationFrame(() => {
            _dashSearchRaf = null;
            renderTables({ filterOnly: true });
        });
    };

    window.clearDashboardSearch = function () {
        const input = document.getElementById('dashboardSearchInput');
        if (input) input.value = '';
        if (_dashSearchRaf) { cancelAnimationFrame(_dashSearchRaf); _dashSearchRaf = null; }
        window.dashboardSearchQuery = '';
        const clearBtn = document.getElementById('clearSearchBtn');
        if (clearBtn) clearBtn.style.display = 'none';
        renderTables({ filterOnly: true });
    };

    window.currentDashboardFilter = 'all';
    window.currentStatusFilter = 'all';
    window.currentWorkTypeFilter = 'all';

    window.changeDashboardWorkTypeFilter = function (val) {
        window.currentWorkTypeFilter = val || 'all';
        renderTables({ filterOnly: true });
    };

    window.filterByStatus = function (status) {
        window.currentStatusFilter = status;
        document.querySelectorAll('#dashboard-view .stat-card').forEach(card => {
            const cardStatus = card.getAttribute('data-status-filter') || '';
            card.classList.toggle('active', cardStatus === status);
        });
        const title = document.getElementById('dashboardTableTitle');
        if (title) {
            if (status === 'all') {
                title.innerText = window.currentDashboardFilter === 'all' ? 'รายการโครงการทั้งหมด' : 'รายการโครงการ: ' + window.currentDashboardFilter;
            } else {
                title.innerText = `รายการโครงการ (สถานะ: ${status})`;
            }
        }
        renderTables({ filterOnly: true });
    };

    window.filterDashboard = function (type, event) {
        window.currentDashboardFilter = type;

        // Handle tab styles (.filter-tab-btn and legacy .tablinks)
        if (event && event.currentTarget && event.currentTarget.parentElement) {
            const tabs = event.currentTarget.parentElement.querySelectorAll('.filter-tab-btn, .tablinks');
            tabs.forEach(tb => tb.classList.remove('active'));
            event.currentTarget.classList.add('active');
        }

        // Update Title
        const title = document.getElementById('dashboardTableTitle');
        if (title) {
            if (type === 'all') title.innerText = 'รายการโครงการทั้งหมด';
            else title.innerText = 'รายการโครงการ: ' + type;
        }

        renderTables({ filterOnly: true });
    };

    // --- Render Tables & Cards ---
    const PCTS_NUM_FMT = new Intl.NumberFormat();
    window.renderTables = function (opts = {}) {
        const filterOnly = !!(opts && opts.filterOnly);
        const currentThaiYear = window.CURRENT_THAI_YEAR || (new Date().getFullYear() + 543);
        let activeYear = window.currentYearFilter || currentThaiYear.toString();

        // Pre-compute progress cleanly BEFORE KPI counts and status filters so counters, cards, and tables always agree
        projects.forEach(p => {
            const raw = window.computeRawTasksProgress(p);
            if (raw.hasTasks && raw.totalWeight > 0 && parseFloat(raw.actual.toFixed(2)) >= 100 && p.status === 'อยู่ระหว่างก่อสร้าง') {
                p.status = 'แล้วเสร็จ';
            }
            const progress = calculateProjectProgress(p);
            p.plan = progress.plan;
            p.actual = progress.actual;
        });

        // 1. กรองโครงการตามปี พ.ศ. (รองรับปีเก่า, ปีปัจจุบัน [Default], ปีถัดไป และทุกปี)
        let yearFilteredProjects = projects;
        if (activeYear !== 'all') {
            const yr = parseInt(activeYear, 10);
            yearFilteredProjects = projects.filter(p => window.getProjectActiveYears(p).includes(yr));
        }

        // Update Stats based on Year-Filtered Projects
        let total = yearFilteredProjects.length;
        let completed = yearFilteredProjects.filter(p => p.status === 'แล้วเสร็จ').length;
        let active = yearFilteredProjects.filter(p => p.status === 'อยู่ระหว่างก่อสร้าง').length;
        let design = yearFilteredProjects.filter(p => p.status === 'อยู่ระหว่างออกแบบประมาณการ' || p.status === 'ออกแบบประมาณการ').length;
        let budget = yearFilteredProjects.filter(p => p.status === 'รองบประมาณ' || p.status === 'อยู่ระหว่างรองบประมาณ').length;
        let procurement = yearFilteredProjects.filter(p => p.status === 'อยู่ระหว่างจัดจ้าง').length;

        const elTotal = document.getElementById('statTotalProjects');
        const elActive = document.getElementById('statActiveProjects');
        const elDesign = document.getElementById('statDesignProjects');
        const elBudget = document.getElementById('statBudgetProjects');
        const elProcurement = document.getElementById('statProcurementProjects');
        const elCompleted = document.getElementById('statCompletedProjects');

        if (elTotal) elTotal.innerText = `${total} โครงการ`;
        const elSideProjCount = document.getElementById('badgeProjectsCount');
        if (elSideProjCount) elSideProjCount.innerText = String(projects.length || total);
        const elQuickProjCount = document.getElementById('quickModBadgeProjects');
        if (elQuickProjCount) elQuickProjCount.innerText = String(projects.length || total);
        if (elActive) elActive.innerText = `${active} โครงการ`;
        if (elDesign) elDesign.innerText = `${design} โครงการ`;
        if (elBudget) elBudget.innerText = `${budget} โครงการ`;
        if (elProcurement) elProcurement.innerText = `${procurement} โครงการ`;
        if (elCompleted) elCompleted.innerText = `${completed} โครงการ`;

        // Filter projects by type
        let filteredProjects = yearFilteredProjects;
        if (window.currentDashboardFilter && window.currentDashboardFilter !== 'all') {
            filteredProjects = filteredProjects.filter(p => (p.type || 'จ้างเหมา') === window.currentDashboardFilter);
        }

        // Filter projects by work type
        if (window.currentWorkTypeFilter && window.currentWorkTypeFilter !== 'all') {
            filteredProjects = filteredProjects.filter(p => (p.workType || window.inferProjectWorkType(p)) === window.currentWorkTypeFilter);
        }

        // Filter projects by status (from stat cards)
        if (window.currentStatusFilter && window.currentStatusFilter !== 'all') {
            filteredProjects = filteredProjects.filter(p => {
                if (window.currentStatusFilter === 'อยู่ระหว่างออกแบบประมาณการ' || window.currentStatusFilter === 'ออกแบบประมาณการ') {
                    return p.status === 'อยู่ระหว่างออกแบบประมาณการ' || p.status === 'ออกแบบประมาณการ';
                }
                if (window.currentStatusFilter === 'รองบประมาณ' || window.currentStatusFilter === 'อยู่ระหว่างรองบประมาณ') {
                    return p.status === 'รองบประมาณ' || p.status === 'อยู่ระหว่างรองบประมาณ';
                }
                return p.status === window.currentStatusFilter;
            });
        }

        // Instant Search filter
        if (window.dashboardSearchQuery) {
            const q = window.dashboardSearchQuery;
            filteredProjects = filteredProjects.filter(p => {
                const name = (p.name || '').toLowerCase();
                const contractor = (p.contractor || '').toLowerCase();
                const supervisor = (p.supervisor || '').toLowerCase();
                const committee = (p.committee || '').toLowerCase();
                const status = (p.status || '').toLowerCase();
                const type = (p.type || '').toLowerCase();
                const workType = (p.workType || window.inferProjectWorkType(p) || '').toLowerCase();
                return name.includes(q) || contractor.includes(q) || supervisor.includes(q) || committee.includes(q) || status.includes(q) || type.includes(q) || workType.includes(q);
            });
        }

        // Render Project Cards Grid & Table (PERF: build only active view mode via DocumentFragment; mark other dirty)
        const activeMode = window.currentProjectViewMode || 'cards';
        const buildCardsNow = activeMode !== 'table';
        const buildTableNow = activeMode === 'table';
        window._pctsInactiveProjViewDirty = true;

        const cardsGrid = document.getElementById('projectCardsGrid');
        const noFoundMsg = document.getElementById('noProjectFoundMessage');
        if (cardsGrid && buildCardsNow) cardsGrid.innerHTML = '';
        if (noFoundMsg) noFoundMsg.style.display = filteredProjects.length === 0 ? 'block' : 'none';

        const dashboardTbody = document.getElementById('projectTableBody');
        if (dashboardTbody && buildTableNow) dashboardTbody.innerHTML = '';

        const cardsFrag = (cardsGrid && buildCardsNow) ? document.createDocumentFragment() : null;
        const tableFrag = (dashboardTbody && buildTableNow) ? document.createDocumentFragment() : null;

        filteredProjects.forEach(p => {
            const progress = calculateProjectProgress(p);
            p.plan = progress.plan;
            p.actual = progress.actual;

            let disbBudget = (p.disbursement && p.disbursement.budget) ? p.disbursement.budget : 0;
            let disbPaid = (p.disbursement && p.disbursement.totalPaid) ? p.disbursement.totalPaid : 0;

            if (p.disbursement && p.disbursement.monthlyData) {
                const mKeys = Object.keys(p.disbursement.monthlyData);
                if (mKeys.length > 0) {
                    const monthOrder = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
                    mKeys.sort((a, b) => {
                        const partsA = a.split(' ');
                        const partsB = b.split(' ');
                        const mA = partsA[0];
                        const yA = partsA[1] || '0';
                        const mB = partsB[0];
                        const yB = partsB[1] || '0';
                        if (yA !== yB) return parseInt(yA) - parseInt(yB);
                        return monthOrder.indexOf(mA) - monthOrder.indexOf(mB);
                    });
                    const latestKey = mKeys[mKeys.length - 1];
                    const latestData = p.disbursement.monthlyData[latestKey];
                    if (latestData && latestData.budget > 0) {
                        disbBudget = latestData.budget;
                        disbPaid = latestData.totalPaid;
                    }
                }
            }

            let disbPct = 0;
            let budgetFormatted = '-';
            let paidFormatted = '-';
            if (disbBudget > 0) {
                disbPct = ((disbPaid / disbBudget) * 100).toFixed(1);
                budgetFormatted = PCTS_NUM_FMT.format(Number(disbBudget));
                paidFormatted = PCTS_NUM_FMT.format(Number(disbPaid));
            }

            let planCompareTag = '';
            if (p.disbursement && p.disbursement.plan && p.disbursement.plan.length > 0) {
                const planComp = calcDisbursementPlanComparison(p.disbursement);
                if (planComp && planComp.hasPlan && planComp.percentStr !== '-') {
                    planCompareTag = `<span class="card-disb-plan-chip" title="เทียบแผนสะสม (${planComp.monthLabel})" style="color: ${planComp.color}; background: ${planComp.color}18; border-color: ${planComp.color}40;">(${planComp.percentStr})</span>`;
                }
            }

            const statusClass = window.getStatusBadgeClass(p.status);
            const projectType = p.type || 'จ้างเหมา';
            const typeClass = projectType === 'ดำเนินการเอง' ? 'project-type-self' : 'project-type-contract';
            const typeIcon = projectType === 'ดำเนินการเอง' ? 'fa-solid fa-users-gear' : 'fa-solid fa-file-contract';

            // Variance Calculation
            const planNum = parseFloat(p.plan) || 0;
            const actNum = parseFloat(p.actual) || 0;
            const diff = (actNum - planNum).toFixed(1);

            let varianceClass = 'variance-ontrack';
            let varianceIcon = 'fa-solid fa-check';
            let varianceText = 'ตรงตามแผนงาน';

            if (p.status === 'แล้วเสร็จ') {
                varianceClass = 'variance-ahead';
                varianceIcon = 'fa-solid fa-circle-check';
                varianceText = 'แล้วเสร็จ 100%';
            } else if (diff > 0) {
                varianceClass = 'variance-ahead';
                varianceIcon = 'fa-solid fa-arrow-trend-up';
                varianceText = `+${diff}% เร็วกว่าแผน`;
            } else if (diff < 0) {
                varianceClass = 'variance-behind';
                varianceIcon = 'fa-solid fa-arrow-trend-down';
                varianceText = `${diff}% ช้ากว่าแผน`;
            }

            const taskCount = p.tasks ? p.tasks.length : 0;
            const photoCount = p.gallery ? p.gallery.length : 0;
            const rawDuration = p.duration && p.duration !== '-' ? p.duration : (p.startDate && p.endDate ? `${p.startDate} ถึง ${p.endDate}` : '-');
            const durationText = typeof window.formatTextDatesBE === 'function' ? window.formatTextDatesBE(rawDuration) : rawDuration;

            // Multi-Year Badge Calculation
            const pYears = window.getProjectActiveYears(p);
            const isMultiYear = pYears.length > 1;
            let multiYearBadgeHtml = '';
            if (isMultiYear) {
                const minYr = pYears[0];
                const maxYr = pYears[pYears.length - 1];
                const isOngoing = (p.status !== 'แล้วเสร็จ');
                const badgeClass = isOngoing ? 'badge-multi-year badge-multi-year-ongoing' : 'badge-multi-year';
                const badgeTitle = isOngoing
                    ? `โครงการก่อสร้างผูกพันข้ามปี (${minYr} - ${maxYr}) กำลังดำเนินการต่อเนื่องจนกว่าจะแล้วเสร็จ`
                    : `โครงการก่อสร้างผูกพันข้ามปี (${minYr} - ${maxYr})`;
                multiYearBadgeHtml = `
                    <span class="${badgeClass}" title="${badgeTitle}">
                        <i class="fa-solid fa-arrows-split-up-and-left"></i> งานข้ามปี พ.ศ. ${minYr} - ${maxYr}
                    </span>
                `;
            }

            const wtInfo = window.getWorkTypeBadgeInfo(p.workType || window.inferProjectWorkType(p));
            const safeWtLabel = escHtml(wtInfo.label);
            const safeProjType = escHtml(projectType);
            const safeProjStatus = escHtml(p.status);
            const safeProjName = escHtml(p.name);
            const safeContractor = escHtml(p.contractor || '-');
            const safeSupervisor = escHtml(p.supervisor || '-');
            const safeDuration = escHtml(durationText);
            const safeProjId = escHtml(p.id);
            const workTypeBadgeHtml = `
                <span class="project-worktype-badge ${wtInfo.badgeClass}" title="ประเภทของงาน: ${safeWtLabel}">
                    <i class="${wtInfo.icon}"></i> ${safeWtLabel}
                </span>
            `;

            // 1. Build & Append Card
            if (cardsFrag) {
                const card = document.createElement('div');
                card.className = 'project-card';
                card.innerHTML = `
                    <div class="project-card-header">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                            ${workTypeBadgeHtml}
                            <span class="project-type-badge ${typeClass}">
                                <i class="${typeIcon}"></i> ${safeProjType}
                            </span>
                            ${multiYearBadgeHtml}
                        </div>
                        <span class="project-status-pill status-badge ${statusClass}">
                            <span class="status-dot" style="background: currentColor;"></span>
                            ${safeProjStatus}
                        </span>
                    </div>
                    <div class="project-card-body">
                        <h3 class="project-card-title" onclick="viewProjectDetails('${safeProjId}')" title="${safeProjName}">
                            ${safeProjName}
                        </h3>
                        <div class="project-meta-grid">
                            <div class="meta-item">
                                <span class="meta-item-label"><i class="fa-solid fa-building"></i> ผู้รับเหมา</span>
                                <span class="meta-item-value" title="${safeContractor}">${safeContractor}</span>
                            </div>
                            <div class="meta-item">
                                <span class="meta-item-label"><i class="fa-solid fa-user-tie"></i> ผู้ควบคุมงาน</span>
                                <span class="meta-item-value" title="${safeSupervisor}">${safeSupervisor}</span>
                            </div>
                            <div class="meta-item" style="grid-column: span 2;">
                                <span class="meta-item-label"><i class="fa-regular fa-calendar"></i> ระยะเวลา</span>
                                <span class="meta-item-value">${safeDuration}</span>
                            </div>
                        </div>
                        <div class="card-progress-section">
                            <div class="card-progress-header">
                                <span class="progress-title">ความก้าวหน้าโครงการ</span>
                                <span class="variance-badge ${varianceClass}">
                                    <i class="${varianceIcon}"></i> ${escHtml(varianceText)}
                                </span>
                            </div>
                            <div class="card-dual-progress" title="แผนงาน: ${p.plan}% | ผลงานจริง: ${p.actual}%">
                                <div class="card-progress-plan" style="width: ${Math.min(100, planNum)}%;"></div>
                                <div class="card-progress-actual" style="width: ${Math.min(100, actNum)}%;"></div>
                            </div>
                            <div class="card-progress-labels">
                                <span><span class="chip-dash" style="width:8px;height:8px;border-radius:2px;background:#f59e0b;display:inline-block;vertical-align:middle;margin-right:4px;"></span> แผนงาน: <strong>${p.plan}%</strong></span>
                                <span><span class="chip-dot" style="width:8px;height:8px;border-radius:50%;background:var(--pea-purple);display:inline-block;vertical-align:middle;margin-right:4px;"></span> ผลจริง: <strong style="color:var(--pea-purple);">${p.actual}%</strong></span>
                            </div>
                            <div class="card-disb-wrapper">
                                <div class="card-disb-header">
                                    <div class="card-disb-left">
                                        <span class="card-disb-stat"><i class="fa-solid fa-coins" style="color:#10b981;"></i> เบิกจ่าย: <strong>${disbPct}%</strong></span>
                                        ${planCompareTag}
                                    </div>
                                    <span class="card-disb-budget">${budgetFormatted !== '-' ? escHtml(budgetFormatted) + ' บาท' : 'ไม่มีข้อมูลงบ'}</span>
                                </div>
                                <div class="card-disb-track">
                                    <div class="card-disb-fill" style="width: ${Math.min(100, parseFloat(disbPct) || 0)}%;"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="project-card-footer">
                        <div class="footer-meta-chips">
                            <span><i class="fa-solid fa-list-check"></i> ${taskCount} งาน</span>
                            <span><i class="fa-regular fa-images"></i> ${photoCount} รูป</span>
                        </div>
                        <button class="btn-card-details" onclick="viewProjectDetails('${safeProjId}')">
                            ดูรายละเอียด <i class="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>
                `;
                card.style.cursor = 'pointer';
                card.onclick = function (e) {
                    if (e.target.closest('button') || e.target.closest('a')) return;
                    window.viewProjectDetails(p.id);
                };
                cardsFrag.appendChild(card);
            }

            // 2. Build & Append Table Row
            if (tableFrag) {
                const tr = document.createElement('tr');
                const tableTypeClass = projectType === 'ดำเนินการเอง' ? 'color: #2980b9; font-weight: 600;' : 'color: #e67e22; font-weight: 600;';
                tr.innerHTML = `
                    <td onclick="viewProjectDetails('${safeProjId}')" style="cursor: pointer;" title="คลิกเพื่อดูรายละเอียดโครงการ">
                        <strong style="color: var(--pea-purple); cursor: pointer;">${safeProjName}</strong>
                        <div style="margin-top: 4px; display: flex; gap: 4px; flex-wrap: wrap; align-items: center;">
                            ${workTypeBadgeHtml}
                            ${multiYearBadgeHtml}
                        </div>
                    </td>
                    <td><span style="${tableTypeClass}">${safeProjType}</span></td>
                    <td>${safeContractor}</td>
                    <td>${safeSupervisor}</td>
                    <td><span class="status-badge ${statusClass}">${safeProjStatus}</span></td>
                    <td style="min-width: 180px;">
                        <div style="display:flex; justify-content: space-between; font-size: 12px; margin-bottom: 2px;">
                            <span style="color: #7f8c8d;">แผน: ${p.plan}%</span>
                            <span style="color: #3498db; font-weight: 600;">ทำได้: ${p.actual}%</span>
                        </div>
                        <div class="progress-bar-container" style="margin-bottom: 6px;">
                            <div class="progress-bar-plan" style="width: ${p.plan}%;"></div>
                            <div class="progress-bar-actual" style="width: ${p.actual}%;"></div>
                        </div>
                        
                        <div style="display:flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
                            <span style="color: #27ae60; font-weight: 600;">เบิกจ่าย: ${disbPct}%${planCompareTag}</span>
                        </div>
                        <div class="progress-bar-container" style="background-color: #ecf0f1; height: 5px;">
                            <div class="progress-bar-actual" style="width: ${disbPct}%; background-color: #2ecc71;"></div>
                        </div>
                    </td>
                    <td><button class="btn btn-secondary" style="padding: 5px 10px; font-size: 12px;" onclick="viewProjectDetails('${safeProjId}')">ดูรายละเอียด</button></td>
                `;
                tableFrag.appendChild(tr);
            }
        });

        if (cardsGrid && cardsFrag) cardsGrid.appendChild(cardsFrag);
        if (dashboardTbody && tableFrag) dashboardTbody.appendChild(tableFrag);

        // Apply active view mode
        window.switchProjectView(window.currentProjectViewMode, true);
        if (filterOnly) return;

        if (typeof window.syncPsctmWithLiveProjects === 'function') {
            window.syncPsctmWithLiveProjects({ projects: projects, render: true });
        }

        // Render Admin Table (batched via DocumentFragment)
        const adminTbody = document.getElementById('adminProjectTableBody');
        if (adminTbody) {
            adminTbody.innerHTML = '';
            const adminFrag = document.createDocumentFragment();
            projects.forEach(p => {
                const tr = document.createElement('tr');
                const statusClass = window.getStatusBadgeClass(p.status);
                const projectType = p.type || 'จ้างเหมา';
                const typeClass = projectType === 'ดำเนินการเอง' ? 'color: #2980b9; font-weight: 600;' : 'color: #e67e22; font-weight: 600;';
                const pYears = window.getProjectActiveYears(p);
                const yearLabel = pYears.length > 1 ? `งานข้ามปี ${pYears[0]}-${pYears[pYears.length - 1]}` : `ปี ${pYears[0]}`;
                const yearChip = `<span class="badge-multi-year ${pYears.length > 1 ? 'badge-multi-year-ongoing' : ''}" style="margin-top: 3px;"><i class="fa-solid fa-calendar-days"></i> ${escHtml(yearLabel)}</span>`;
                const wtInfoAdmin = window.getWorkTypeBadgeInfo(p.workType || window.inferProjectWorkType(p));
                const adminWorkTypeBadge = `<span class="project-worktype-badge ${wtInfoAdmin.badgeClass}" style="margin-top: 3px;"><i class="${wtInfoAdmin.icon}"></i> ${escHtml(wtInfoAdmin.label)}</span>`;
                const safeAdmId = escHtml(p.id);
                const safeAdmName = escHtml(p.name);
                const safeAdmType = escHtml(projectType);
                const safeAdmContractor = escHtml(p.contractor || '-');
                const safeAdmSupervisor = escHtml(p.supervisor || '-');
                const safeAdmStatus = escHtml(p.status);
                tr.innerHTML = `
                    <td onclick="viewProjectDetails('${safeAdmId}')" style="cursor: pointer;" title="คลิกเพื่อดูรายละเอียดโครงการ">
                        <strong style="color: var(--pea-purple);">${safeAdmName}</strong>
                        <div style="margin-top: 4px; display: flex; gap: 4px; flex-wrap: wrap; align-items: center;">
                            ${adminWorkTypeBadge}
                            ${yearChip}
                        </div>
                    </td>
                    <td><span style="${typeClass}">${safeAdmType}</span></td>
                    <td>${safeAdmContractor}</td>
                    <td>${safeAdmSupervisor}</td>
                    <td><span class="status-badge ${statusClass}">${safeAdmStatus}</span></td>
                    <td style="white-space: nowrap;">
                        <button class="btn btn-outline" style="padding: 5px 10px; font-size: 12px; margin-right: 5px; color: var(--pea-purple); border: 1px solid var(--pea-purple);" onclick="viewProjectDetails('${safeAdmId}')" title="ดูรายละเอียดโครงการ"><i class="fa-solid fa-eye"></i> ดูรายละเอียด</button>
                        <button class="btn btn-secondary" style="padding: 5px 10px; font-size: 12px; margin-right: 5px;" onclick="openProjectModal(${Number(p.id) || `'${safeAdmId}'`})" title="แก้ไขโครงการ"><i class="fa-solid fa-edit"></i></button>
                        <button class="btn btn-primary" style="padding: 5px 10px; font-size: 12px; background-color: #E74C3C;" onclick="deleteProject(${Number(p.id) || `'${safeAdmId}'`})" title="ลบโครงการ"><i class="fa-solid fa-trash"></i></button>
                    </td>
                `;
                adminFrag.appendChild(tr);
            });
            adminTbody.appendChild(adminFrag);
        }

        // Populate Project Selects (preserve active selection so realtime/saves don't blank user's chosen project)
        const adminSelect = document.getElementById('adminProjectSelect');
        const editorSelect = document.getElementById('editorProjectSelect');
        if (adminSelect && editorSelect) {
            const prevAdminVal = adminSelect.value;
            const prevEditorVal = editorSelect.value;
            adminSelect.innerHTML = '<option value="" disabled selected>-- เลือกโครงการ --</option>';
            editorSelect.innerHTML = '<option value="" disabled selected>-- เลือกโครงการ --</option>';
            projects.forEach(p => {
                const opt1 = document.createElement('option');
                opt1.value = p.id;
                opt1.text = p.name;
                adminSelect.appendChild(opt1);

                const opt2 = document.createElement('option');
                opt2.value = p.id;
                opt2.text = p.name;
                editorSelect.appendChild(opt2);
            });
            if (prevAdminVal && projects.some(p => String(p.id) === String(prevAdminVal))) {
                adminSelect.value = prevAdminVal;
                const selAdminProj = projects.find(p => String(p.id) === String(prevAdminVal));
                const hint = document.getElementById('weightHint');
                if (selAdminProj && hint) {
                    const total = (selAdminProj.tasks || []).reduce((sum, t) => sum + (parseFloat(t.weight) || 0), 0);
                    const remain = Math.max(0, 100 - total);
                    hint.innerText = `(รวมแล้ว ${total.toFixed(2)}% เหลือ ${remain.toFixed(2)}%)`;
                    hint.style.color = remain === 0 ? 'red' : 'var(--primary-color)';
                }
                const datalist = document.getElementById('existingTasksList');
                if (datalist && selAdminProj) {
                    datalist.innerHTML = '';
                    (selAdminProj.tasks || []).forEach(t => {
                        const opt = document.createElement('option');
                        opt.value = t.name;
                        datalist.appendChild(opt);
                    });
                }
                if (typeof window.renderAdminWbsTable === 'function') {
                    window.renderAdminWbsTable(prevAdminVal);
                }
            }
            if (prevEditorVal && projects.some(p => String(p.id) === String(prevEditorVal))) {
                editorSelect.value = prevEditorVal;
                const taskSelect = document.getElementById('editorTaskSelect');
                const selEditorProj = projects.find(p => String(p.id) === String(prevEditorVal));
                if (taskSelect && selEditorProj) {
                    const prevTaskVal = taskSelect.value;
                    const searchVal = (document.getElementById('editorTaskSearch')?.value || '').trim().toLowerCase();
                    const countBadge = document.getElementById('editorTaskCountBadge');
                    taskSelect._allTasks = (selEditorProj.tasks || []).map(t => ({
                        id: t.id,
                        name: t.name || '',
                        actual: (t.actual !== undefined && t.actual !== null && t.actual !== '') ? parseFloat(t.actual) : 0
                    }));
                    const matched = taskSelect._allTasks.filter(t => !searchVal || t.name.toLowerCase().includes(searchVal));
                    taskSelect.innerHTML = '<option value="" disabled selected>-- เลือกแผนงานย่อย --</option>';
                    matched.forEach(t => {
                        const opt = document.createElement('option');
                        opt.value = t.id;
                        opt.text = `${t.name} (ปัจจุบัน: ${t.actual.toFixed(2)}%)`;
                        opt.dataset.actual = t.actual;
                        opt.dataset.taskName = t.name;
                        taskSelect.appendChild(opt);
                    });
                    if (prevTaskVal && matched.some(t => String(t.id) === String(prevTaskVal))) {
                        taskSelect.value = prevTaskVal;
                    }
                    if (countBadge) {
                        countBadge.textContent = searchVal ? `พบ ${matched.length} รายการ` : `${taskSelect._allTasks.length} รายการ`;
                    }
                }
            }
        }
    };

    // Instant 0ms local cache pre-hydration so UI paints immediately while Cloud refreshes in background
    try {
        const instantCached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
        if (Array.isArray(instantCached) && instantCached.length > 0 && (!projects || projects.length === 0)) {
            projects = instantCached;
            projects.forEach(proj => {
                if (proj && proj.details) proj.details = window.cleanProjectDetails(proj.details);
            });
            window.projects = projects;
            if (typeof window.renderDashboardYearOptions === 'function') {
                window.renderDashboardYearOptions();
            }
            renderTables();
        }
    } catch (_) { }

    // Load fresh projects from Supabase Cloud
    await window.loadProjects();
    if (Array.isArray(window.projects)) {
        window.projects.forEach(proj => {
            if (proj && proj.details) proj.details = window.cleanProjectDetails(proj.details);
        });
    }
    if (typeof window.renderDashboardYearOptions === 'function') {
        window.renderDashboardYearOptions();
    }
    renderTables();
    if (typeof window.checkDelayedProjectsNotifications === 'function') {
        window.checkDelayedProjectsNotifications();
    }

    // --- S-Curve Chart.js Initialization (Modern & Safe) ---
    try {
        const sCanvas = document.getElementById('sCurveChart');
        if (sCanvas && typeof Chart !== 'undefined') {
            const existingChart = Chart.getChart(sCanvas) || window.sChart;
            if (existingChart && typeof existingChart.destroy === 'function') {
                try { existingChart.destroy(); } catch (_) { }
            }
            const ctx = sCanvas.getContext('2d');
            window.sChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: sCurveData.labels,
                    datasets: [
                        {
                            label: 'แผนงาน (Plan) %',
                            data: sCurveData.plan,
                            borderColor: '#F39C12', // PEA Gold
                            backgroundColor: 'rgba(243, 156, 18, 0.15)',
                            borderWidth: 2.8,
                            borderDash: [5, 4],
                            fill: true,
                            tension: 0.38,
                            pointRadius: 4,
                            pointHoverRadius: 7,
                            pointBackgroundColor: '#F39C12',
                            pointBorderColor: '#ffffff',
                            pointBorderWidth: 2
                        },
                        {
                            label: 'ผลงานจริง (Actual) %',
                            data: sCurveData.actual,
                            borderColor: '#742C81', // PEA Purple
                            backgroundColor: 'rgba(116, 44, 129, 0.15)',
                            borderWidth: 3.2,
                            fill: true,
                            tension: 0.38,
                            pointRadius: 5,
                            pointHoverRadius: 8,
                            pointBackgroundColor: '#742C81',
                            pointBorderColor: '#ffffff',
                            pointBorderWidth: 2
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: {
                        mode: 'index',
                        intersect: false,
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100,
                            grid: {
                                color: 'rgba(226, 232, 240, 0.7)',
                                borderDash: [3, 3]
                            },
                            ticks: {
                                callback: function (val) { return val + '%'; },
                                font: { family: 'Prompt', size: 11 }
                            },
                            title: { display: true, text: 'ความก้าวหน้าสะสม (%)', font: { family: 'Prompt', weight: '500', size: 12 } }
                        },
                        x: {
                            grid: {
                                color: 'rgba(226, 232, 240, 0.4)'
                            },
                            ticks: {
                                font: { family: 'Prompt', size: 11 }
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: false
                        },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.92)',
                            titleFont: { family: 'Prompt', size: 13, weight: '600' },
                            bodyFont: { family: 'Sarabun', size: 12 },
                            padding: 12,
                            cornerRadius: 8,
                            boxPadding: 4,
                            callbacks: {
                                label: function (context) {
                                    let label = context.dataset.label || '';
                                    if (label) label += ': ';
                                    if (context.parsed.y !== null) {
                                        label += context.parsed.y.toFixed(2) + '%';
                                    }
                                    return label;
                                },
                                afterBody: function (contexts) {
                                    if (contexts.length >= 2) {
                                        const planVal = contexts[0].parsed.y;
                                        const actVal = contexts[1].parsed.y;
                                        if (actVal !== null && !isNaN(actVal)) {
                                            const diff = (actVal - planVal).toFixed(2);
                                            const icon = diff >= 0 ? '▲ +' : '▼ ';
                                            const status = diff >= 0 ? 'เร็วกว่าแผน' : 'ล่าช้ากว่าแผน';
                                            return `ผลต่าง: ${icon}${diff}% (${status})`;
                                        }
                                    }
                                    return '';
                                }
                            }
                        }
                    }
                }
            });

            if (typeof window.updateChartsTheme === 'function') {
                const curTheme = document.documentElement.getAttribute('data-theme') || 'light';
                window.updateChartsTheme(curTheme);
            }
        }
    } catch (chartErr) {
        console.warn('sChart init error caught safely:', chartErr);
    }

    // --- FullCalendar Initialization (Lazy-loaded on demand when calendar view/tab opens) ---
    const calendarEl = document.getElementById('calendar');
    if (calendarEl && typeof FullCalendar !== 'undefined') {
        const calendar = new FullCalendar.Calendar(calendarEl, {
            initialView: 'dayGridMonth',
            locale: 'th',
            headerToolbar: {
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek'
            },
            events: function (fetchInfo, successCallback, failureCallback) {
                let dynamicEvents = [];
                projects.forEach(p => {
                    if (p.gallery) {
                        let grouped = {};
                        p.gallery.forEach(g => {
                            if (!grouped[g.date]) {
                                grouped[g.date] = {
                                    title: `อัปเดต: ${p.name}`,
                                    start: g.date,
                                    description: g.desc,
                                    color: '#742C81',
                                    imageUrls: []
                                };
                            } else {
                                if (g.desc && grouped[g.date].description !== g.desc) {
                                    grouped[g.date].description += '<br>' + g.desc;
                                }
                            }
                            if (g.url) {
                                grouped[g.date].imageUrls.push(g.url);
                            }
                        });
                        Object.values(grouped).forEach(ev => dynamicEvents.push(ev));
                    }
                });
                successCallback(dynamicEvents);
            },
            themeSystem: 'standard'
        });
        calendar.render();
    }

    window.openLightbox = function (startIndex) {
        if (!window.currentCalendarImages || window.currentCalendarImages.length === 0) return;
        const w = window.open("");
        const imagesJson = JSON.stringify(window.currentCalendarImages);
        w.document.write(`
            <html>
                <head>
                    <title>Image Viewer</title>
                    <style>
                        body { margin:0; background:#2c3e50; display:flex; justify-content:center; align-items:center; height:100vh; overflow:hidden; font-family: sans-serif; color: white; }
                        img { max-width:90%; max-height:90%; border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); user-select: none; }
                        .nav-btn { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.5); color: white; border: none; padding: 20px 15px; cursor: pointer; font-size: 24px; border-radius: 4px; transition: 0.2s; }
                        .nav-btn:hover { background: rgba(0,0,0,0.8); }
                        .nav-prev { left: 20px; }
                        .nav-next { right: 20px; }
                        .counter { position: absolute; top: 20px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.5); padding: 5px 15px; border-radius: 20px; font-size: 14px; }
                        .close-btn { position: absolute; top: 20px; right: 20px; background: rgba(231, 76, 60, 0.8); color: white; border: none; padding: 8px 15px; border-radius: 4px; cursor: pointer; font-size: 16px; transition: 0.2s; }
                        .close-btn:hover { background: rgba(231, 76, 60, 1); }
                    </style>
                </head>
                <body>
                    <div class="counter" id="counter"></div>
                    <button class="close-btn" onclick="window.close()">ปิดหน้าต่าง (Esc)</button>
                    <button class="nav-btn nav-prev" onclick="changeImage(-1)">&#10094;</button>
                    <img id="mainImage" src="">
                    <button class="nav-btn nav-next" onclick="changeImage(1)">&#10095;</button>
                    
                    <script>
                        const images = ${imagesJson};
                        let currentIndex = ${startIndex};
                        const imgEl = document.getElementById('mainImage');
                        const counterEl = document.getElementById('counter');
                        
                        function updateImage() {
                            imgEl.src = images[currentIndex];
                            counterEl.innerText = (currentIndex + 1) + " / " + images.length;
                        }
                        
                        function changeImage(dir) {
                            currentIndex += dir;
                            if (currentIndex < 0) currentIndex = images.length - 1;
                            if (currentIndex >= images.length) currentIndex = 0;
                            updateImage();
                        }
                        
                        document.addEventListener('keydown', function(e) {
                            if (e.key === 'ArrowLeft') changeImage(-1);
                            if (e.key === 'ArrowRight') changeImage(1);
                            if (e.key === 'Escape') window.close();
                        });
                        
                        updateImage();
                    </script>
                </body>
            </html>
        `);
    };

    // --- Modal Logic ---
    const calModal = document.getElementById('calendarModal');
    const projModal = document.getElementById('projectModal');

    // Close calendar modal
    const calClose = calModal ? calModal.querySelector('.close-modal') : null;
    if (calClose) {
        calClose.onclick = function () {
            calModal.style.display = "none";
        }
    }

    // Global click outside to close
    window.onclick = function (event) {
        if (event.target === calModal) {
            calModal.style.display = "none";
        }
        if (event.target === projModal) {
            projModal.style.display = "none";
        }
        const printModal = document.getElementById('printModal');
        if (event.target === printModal) {
            printModal.style.display = "none";
        }
        const workReportModal = document.getElementById('workReportModal');
        if (event.target === workReportModal) {
            workReportModal.style.display = "none";
        }
    }

});

window.updateSCurve = function (p) {
    if (!window.sChart) return;

    // S-Curve KPI Elements
    const elPlanKpi = document.getElementById('scurvePlanKpi');
    const elActualKpi = document.getElementById('scurveActualKpi');
    const elVarKpi = document.getElementById('scurveVarianceKpi');
    const elHealthKpi = document.getElementById('scurveHealthKpi');
    const elVarIcon = document.getElementById('scurveVarianceIcon');
    const elHealthIcon = document.getElementById('scurveHealthIcon');

    // Find min and max dates
    let minDate = new Date("2099-01-01");
    let maxDate = new Date("2000-01-01");

    if (!p.tasks || p.tasks.length === 0) {
        window.sChart.data.labels = [];
        window.sChart.data.datasets[0].data = [];
        window.sChart.data.datasets[1].data = [];
        window.sChart.update();
        if (elPlanKpi) elPlanKpi.innerText = '0.00%';
        if (elActualKpi) elActualKpi.innerText = '0.00%';
        if (elVarKpi) elVarKpi.innerText = '0.00%';
        if (elHealthKpi) elHealthKpi.innerText = 'ไม่มีข้อมูลแผนงาน';
        return;
    }

    p.tasks.forEach(t => {
        if (t.startDate) {
            let d = new Date(t.startDate);
            if (d < minDate) minDate = d;
        }
        if (t.endDate) {
            let d = new Date(t.endDate);
            if (d > maxDate) maxDate = d;
        }
    });

    if (minDate > maxDate) {
        window.sChart.data.labels = [];
        window.sChart.data.datasets[0].data = [];
        window.sChart.data.datasets[1].data = [];
        window.sChart.update();
        return;
    }

    // Generate months
    let labels = [];
    let planData = [];
    let actualData = [];

    let current = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    const endMonth = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
    const now = new Date();

    let totalWeight = 0;
    p.tasks.forEach(t => totalWeight += parseFloat(t.weight) || 0);
    if (totalWeight === 0) totalWeight = 100;

    let currentActualProj = 0;
    p.tasks.forEach(t => currentActualProj += ((parseFloat(t.actual) || 0) * (parseFloat(t.weight) || 0)) / 100);
    currentActualProj = (currentActualProj / totalWeight) * 100;

    const thaiMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
    let isPastOrCurrentMonth = true;

    while (current <= endMonth) {
        labels.push(thaiMonths[current.getMonth()] + " " + (current.getFullYear() + 543).toString().substring(2));
        let eom = new Date(current.getFullYear(), current.getMonth() + 1, 0);

        let monthPlan = 0;
        p.tasks.forEach(t => {
            if (!t.startDate || !t.endDate) return;
            let start = new Date(t.startDate);
            let end = new Date(t.endDate);
            let w = parseFloat(t.weight) || 0;

            if (eom >= end) monthPlan += w;
            else if (eom > start) monthPlan += ((eom - start) / (end - start)) * w;
        });

        planData.push(((monthPlan / totalWeight) * 100).toFixed(2));

        if (isPastOrCurrentMonth) {
            if (current.getFullYear() === now.getFullYear() && current.getMonth() === now.getMonth()) {
                actualData.push(currentActualProj.toFixed(2));
                isPastOrCurrentMonth = false;
            } else if (current > now) {
                isPastOrCurrentMonth = false;
                actualData.push(null);
            } else {
                let nowPlan = 0;
                p.tasks.forEach(t => {
                    if (!t.startDate || !t.endDate) return;
                    let start = new Date(t.startDate);
                    let end = new Date(t.endDate);
                    let w = parseFloat(t.weight) || 0;
                    if (now >= end) nowPlan += w;
                    else if (now > start) nowPlan += ((now - start) / (end - start)) * w;
                });
                nowPlan = (nowPlan / totalWeight) * 100;
                let ratio = nowPlan > 0 ? currentActualProj / nowPlan : 0;
                let estimatedActual = ((monthPlan / totalWeight) * 100) * ratio;
                if (estimatedActual > currentActualProj) estimatedActual = currentActualProj;
                actualData.push(estimatedActual.toFixed(2));
            }
        } else {
            actualData.push(null);
        }
        current.setMonth(current.getMonth() + 1);
    }

    if (p.status === "แล้วเสร็จ") {
        actualData = planData.map(d => d);
    }

    // Update Chart datasets
    window.sChart.data.labels = labels;
    window.sChart.data.datasets[0].data = planData;
    window.sChart.data.datasets[1].data = actualData;
    window.sChart.update();

    // Update S-Curve KPI Ribbon
    const prog = calculateProjectProgress(p);
    const planVal = parseFloat(prog.plan) || 0;
    const actVal = parseFloat(prog.actual) || 0;
    const diff = (actVal - planVal).toFixed(2);

    if (elPlanKpi) elPlanKpi.innerText = `${planVal.toFixed(2)}%`;
    if (elActualKpi) elActualKpi.innerText = `${actVal.toFixed(2)}%`;
    if (elVarKpi) {
        if (p.status === 'แล้วเสร็จ') {
            elVarKpi.innerText = '100% (แล้วเสร็จ)';
            elVarKpi.style.color = '#27ae60';
        } else if (diff > 0) {
            elVarKpi.innerText = `+${diff}% เร็วกว่าแผน`;
            elVarKpi.style.color = '#27ae60';
        } else if (diff < 0) {
            elVarKpi.innerText = `${diff}% ช้ากว่าแผน`;
            elVarKpi.style.color = '#e74c3c';
        } else {
            elVarKpi.innerText = '0.00% ตรงตามแผน';
            elVarKpi.style.color = '#2980b9';
        }
    }

    if (elHealthKpi) {
        if (p.status === 'แล้วเสร็จ') {
            elHealthKpi.innerText = 'แล้วเสร็จสมบูรณ์';
            elHealthKpi.style.color = '#27ae60';
            if (elHealthIcon) { elHealthIcon.style.background = 'rgba(46, 204, 113, 0.15)'; elHealthIcon.style.color = '#27ae60'; }
            if (elVarIcon) { elVarIcon.style.background = 'rgba(46, 204, 113, 0.15)'; elVarIcon.style.color = '#27ae60'; }
        } else if (diff >= 0) {
            elHealthKpi.innerText = 'ปกติ (ตาม/เร็วกว่าแผน)';
            elHealthKpi.style.color = '#27ae60';
            if (elHealthIcon) { elHealthIcon.style.background = 'rgba(46, 204, 113, 0.15)'; elHealthIcon.style.color = '#27ae60'; }
            if (elVarIcon) { elVarIcon.style.background = 'rgba(46, 204, 113, 0.15)'; elVarIcon.style.color = '#27ae60'; }
        } else if (diff >= -10) {
            elHealthKpi.innerText = 'เฝ้าระวัง (ล่าช้า < 10%)';
            elHealthKpi.style.color = '#f39c12';
            if (elHealthIcon) { elHealthIcon.style.background = 'rgba(243, 156, 18, 0.15)'; elHealthIcon.style.color = '#f39c12'; }
            if (elVarIcon) { elVarIcon.style.background = 'rgba(243, 156, 18, 0.15)'; elVarIcon.style.color = '#f39c12'; }
        } else {
            elHealthKpi.innerText = 'วิกฤต (ล่าช้า > 10%)';
            elHealthKpi.style.color = '#e74c3c';
            if (elHealthIcon) { elHealthIcon.style.background = 'rgba(231, 76, 60, 0.15)'; elHealthIcon.style.color = '#e74c3c'; }
            if (elVarIcon) { elVarIcon.style.background = 'rgba(231, 76, 60, 0.15)'; elVarIcon.style.color = '#e74c3c'; }
        }
    }
};

// Global function to navigate from card/table button
window.viewProjectDetails = function (projectId) {
    const projectList = (window.projects && window.projects.length) ? window.projects : (typeof projects !== 'undefined' ? projects : []);
    let p = projectList.find(proj => String(proj.id) === String(projectId));
    if (!p) {
        p = projectList.find(proj => proj.name === projectId || proj.name?.includes(projectId) || String(projectId).includes(proj.name));
    }
    if (!p && projectList.length > 0) {
        p = projectList[0];
    }

    // Track previous view to return accurately when user clicks back
    const activeSection = document.querySelector('.view-section.active');
    if (activeSection && activeSection.id !== 'project-detail-view') {
        window.lastViewBeforeDetail = activeSection.id;
    }

    // 1. Switch the view manually & immediately so navigation succeeds without waiting
    document.querySelectorAll('.view-section').forEach(section => {
        section.classList.remove('active');
    });
    const detailView = document.getElementById('project-detail-view');
    if (detailView) {
        detailView.classList.add('active');
    }
    document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(nav => nav.classList.remove('active'));
    if (typeof window.syncQuickModulesActiveState === 'function') {
        window.syncQuickModulesActiveState();
    }

    // Critical for mobile & desktop UX: always scroll to top
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const mainContent = document.querySelector('.main-content');
    if (mainContent) mainContent.scrollTop = 0;
    const contentArea = document.querySelector('.content-area');
    if (contentArea) contentArea.scrollTop = 0;

    // Reset default tab to WBS if openProjectTab is available
    try {
        if (typeof window.openProjectTab === 'function') {
            const firstTabBtn = document.querySelector('.project-tabs .tablinks');
            window.openProjectTab({ currentTarget: firstTabBtn }, 'tabWBS');
        }
    } catch (e) {
        console.warn('Tab reset error:', e);
    }

    if (!p) {
        console.warn('viewProjectDetails: Project not found for:', projectId);
        return;
    }

    if (p && p.details) {
        p.details = window.cleanProjectDetails(p.details);
    }
    window.currentProjectViewData = p;

    // Show Pole Matrix tab ONLY for 115 kV Transmission Line Construction projects
    const isTransLineProject = window.isTransmissionLineProject(p);
    const mapTabBtn = document.getElementById('tabBtnMap') || document.querySelector(`.project-tabs .tablinks[onclick*="tabMap"]`);
    if (mapTabBtn) {
        mapTabBtn.innerHTML = isTransLineProject
            ? '<i class="fa-solid fa-route"></i> แนวสายส่ง 115 kV (GIS)'
            : '<i class="fa-solid fa-map-location-dot"></i> ตำแหน่งสถานี';
    }
    const towerTabBtn = document.getElementById('tabBtnTowerMatrix') || document.querySelector(`.project-tabs .tablinks[onclick*="tabTowerMatrix"]`);
    const towerTabPane = document.getElementById('tabTowerMatrix');
    const towerContainer = document.getElementById('towerMatrixContainer');
    if (towerTabBtn) {
        towerTabBtn.style.display = isTransLineProject ? '' : 'none';
    }
    if (!isTransLineProject) {
        if (towerTabPane) {
            towerTabPane.style.display = 'none';
            towerTabPane.classList.remove('active');
        }
        if (towerContainer) {
            towerContainer.innerHTML = '';
        }
    }

    // Set title safely
    const titleEl = document.getElementById('detailProjectTitle');
    if (titleEl) titleEl.innerText = p.name;

    const statusColors = {
        'อยู่ระหว่างก่อสร้าง': { bg: 'rgba(39, 174, 96, 0.12)', color: '#27ae60' },
        'อยู่ระหว่างจัดจ้าง': { bg: 'rgba(212, 172, 13, 0.15)', color: '#d4ac0d' },
        'อยู่ระหว่างออกแบบประมาณการ': { bg: 'rgba(142, 68, 173, 0.12)', color: '#8e44ad' },
        'ออกแบบประมาณการ': { bg: 'rgba(142, 68, 173, 0.12)', color: '#8e44ad' },
        'อยู่ระหว่างรองบประมาณ': { bg: 'rgba(230, 126, 34, 0.12)', color: '#e67e22' },
        'รองบประมาณ': { bg: 'rgba(230, 126, 34, 0.12)', color: '#e67e22' },
        'แล้วเสร็จ': { bg: 'rgba(41, 128, 185, 0.12)', color: '#2980b9' }
    };
    const sColor = statusColors[p.status] || { bg: '#f1f5f9', color: '#64748b' };

    let contractBadgeHtml = '';
    if (typeof window.calculateProjectContractInfo === 'function') {
        try {
            const cInfo = window.calculateProjectContractInfo(p);
            if (cInfo && cInfo.badgeHtml) {
                contractBadgeHtml = cInfo.badgeHtml;
            }
        } catch (_) { }
    }

    const wtInfo = (typeof window.getWorkTypeBadgeInfo === 'function')
        ? window.getWorkTypeBadgeInfo(p.workType || (typeof window.inferProjectWorkType === 'function' ? window.inferProjectWorkType(p) : ''))
        : { bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0', icon: 'fa-solid fa-briefcase', label: p.workType || 'งานก่อสร้าง' };

    // 1. Badges next to title: Status pill, Work Type badge, Contract Type badge
    const badgesEl = document.getElementById('detailProjectBadges');
    if (badgesEl) {
        const contractType = p.type || 'จ้างเหมา';
        const typeBadgeStyle = contractType === 'ดำเนินการเอง'
            ? 'background: rgba(41, 128, 185, 0.12); color: #2980b9; border: 1px solid rgba(41, 128, 185, 0.3);'
            : 'background: rgba(230, 126, 34, 0.12); color: #e67e22; border: 1px solid rgba(230, 126, 34, 0.3);';

        badgesEl.innerHTML = `
            <span class="header-badge status-pill" style="background:${sColor.bg}; color:${sColor.color}; border: 1px solid ${sColor.color}40;">
                <span class="status-dot-pulse" style="background:${sColor.color};"></span>
                <span>${escHtml(p.status)}</span>
            </span>
            <span class="header-badge worktype-pill" style="background:${wtInfo.bg}; color:${wtInfo.color}; border: 1px solid ${wtInfo.border};">
                <i class="${wtInfo.icon}"></i>
                <span>${escHtml(wtInfo.label)}</span>
            </span>
            <span class="header-badge contract-type-pill" style="${typeBadgeStyle}">
                <i class="fa-solid fa-file-contract"></i>
                <span>${escHtml(contractType)}</span>
            </span>
        `;
    }

    // 2. Structured 4-Column Metadata Grid
    const metaGridEl = document.getElementById('detailProjectMetaGrid');
    if (metaGridEl) {
        const committeeFormatted = p.committee ? p.committee.replace(/,/g, ', ') : '-';
        const rawDurationDetail = p.duration && p.duration !== '-' ? p.duration : (p.startDate && p.endDate ? `${p.startDate} ถึง ${p.endDate}` : '-');
        const durationFormatted = typeof window.formatTextDatesBE === 'function' ? window.formatTextDatesBE(rawDurationDetail) : rawDurationDetail;

        const safeSup = escHtml(p.supervisor || '-');
        const safeCon = escHtml(p.contractor || '-');
        const safeCom = escHtml(committeeFormatted);
        const safeDur = escHtml(durationFormatted);
        metaGridEl.innerHTML = `
            <div class="meta-card">
                <div class="meta-card-label">
                    <i class="fa-solid fa-user-tie"></i>
                    <span>ผู้ควบคุมงาน</span>
                </div>
                <div class="meta-card-value" title="${safeSup}">
                    ${safeSup}
                </div>
            </div>
            <div class="meta-card">
                <div class="meta-card-label">
                    <i class="fa-solid fa-building"></i>
                    <span>ผู้รับเหมา</span>
                </div>
                <div class="meta-card-value" title="${safeCon}">
                    ${safeCon}
                </div>
            </div>
            <div class="meta-card">
                <div class="meta-card-label">
                    <i class="fa-solid fa-users"></i>
                    <span>คณะกรรมการตรวจรับ</span>
                </div>
                <div class="meta-card-value" title="${safeCom}">
                    ${safeCom}
                </div>
            </div>
            <div class="meta-card">
                <div class="meta-card-label">
                    <i class="fa-regular fa-calendar-days"></i>
                    <span>ระยะเวลาดำเนินงาน</span>
                </div>
                <div class="meta-card-value" title="${safeDur}">
                    ${safeDur}
                </div>
            </div>
        `;
    }

    // 3. Contract & EOT Countdown Ribbon
    const contractBannerEl = document.getElementById('detailProjectContractBanner');
    if (contractBannerEl) {
        if (contractBadgeHtml) {
            contractBannerEl.innerHTML = contractBadgeHtml;
            contractBannerEl.style.display = 'block';
        } else {
            contractBannerEl.innerHTML = '';
            contractBannerEl.style.display = 'none';
        }
    }

    // Keep hidden fallback populated
    const infoEl = document.getElementById('detailProjectInfo');
    if (infoEl) {
        infoEl.innerHTML = `
            <span class="detail-info-item worktype-chip">${escHtml(wtInfo.label)}</span>
            <span class="detail-info-item">${escHtml(p.type || 'จ้างเหมา')}</span>
            <span class="detail-info-item">${escHtml(p.contractor || '-')}</span>
            <span class="detail-info-item">${escHtml(p.supervisor || '-')}</span>
            <span class="detail-info-item">${escHtml(p.committee || '-')}</span>
            <span class="detail-info-item">${escHtml(p.duration || '-')}</span>
            <span class="detail-info-item status-chip">${escHtml(p.status)}</span>
        `;
    }

    const tbody = document.getElementById('detailTaskTableBody');
    if (tbody) {
        tbody.innerHTML = '';
        if (p.tasks && p.tasks.length > 0) {
            const sortedTasks = [...p.tasks].sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
            const wbsFrag = document.createDocumentFragment();
            sortedTasks.forEach(t => {
                const startTxt = typeof window.formatDateBE === 'function' ? window.formatDateBE(t.startDate) : (t.startDate || '-');
                const endTxt = typeof window.formatDateBE === 'function' ? window.formatDateBE(t.endDate) : (t.endDate || '-');
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${escHtml(t.name)}</strong>${t.description ? `<br><span style="font-size: 12px; color: #7f8c8d;">${escHtml(t.description)}</span>` : ''}</td>
                    <td>${escHtml(startTxt)} ถึง ${escHtml(endTxt)}</td>
                    <td>${escHtml(t.weight)}%</td>
                    <td>
                        <div style="font-size: 12px; margin-bottom: 3px;">${escHtml(t.actual)}%</div>
                        <div class="progress-bar-container" style="height: 6px;">
                            <div class="progress-bar-actual" style="width: ${Math.min(100, Math.max(0, parseFloat(t.actual) || 0))}%;"></div>
                        </div>
                    </td>
                `;
                wbsFrag.appendChild(tr);
            });
            tbody.appendChild(wbsFrag);
        } else {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">ยังไม่มีข้อมูลแผนงานย่อย</td></tr>';
        }
    }

    // --- PERF: Lazy-mount secondary tabs (Gantt, Gallery, S-Curve, Disbursement, PunchList, Map, Towers, Calendar)
    //     on demand when clicked (or when PDF report exports), making opening a project instant (< 8ms)! ---
    window.currentGantt = null;
    window.currentGanttTasks = [];
    window._detailMountedTabs = new Set(['tabWBS']);

    // Pre-populate lightweight Gantt KPI counters immediately
    const allTasks = p.tasks || [];
    const completedTasks = allTasks.filter(t => (parseFloat(t.actual) || 0) >= 100).length;
    const inProgressTasks = allTasks.filter(t => (parseFloat(t.actual) || 0) > 0 && (parseFloat(t.actual) || 0) < 100).length;
    const pendingTasks = allTasks.filter(t => (parseFloat(t.actual) || 0) <= 0).length;
    const elGanttTotal = document.getElementById('ganttTotalTasks');
    const elGanttCompleted = document.getElementById('ganttCompletedTasks');
    const elGanttInProgress = document.getElementById('ganttInProgressTasks');
    const elGanttPending = document.getElementById('ganttPendingTasks');
    if (elGanttTotal) elGanttTotal.innerText = allTasks.length;
    if (elGanttCompleted) elGanttCompleted.innerText = completedTasks;
    if (elGanttInProgress) elGanttInProgress.innerText = inProgressTasks;
    if (elGanttPending) elGanttPending.innerText = pendingTasks;

    window._mountProjectDetailTab = function (tabName, targetProj) {
        const proj = targetProj || window.currentProjectViewData;
        if (!proj) return;
        if (!window._detailMountedTabs) window._detailMountedTabs = new Set();
        if (window._detailMountedTabs.has(tabName)) return;
        window._detailMountedTabs.add(tabName);

        if (tabName === 'tabGantt') {
            try {
                const tasksList = proj.tasks || [];
                const ganttContainer = document.getElementById('ganttChart');
                if (ganttContainer) {
                    if (tasksList.length > 0) {
                        const ganttTasks = tasksList.filter(t => t.startDate && t.endDate).map(t => ({
                            id: `Task_${t.id}`,
                            name: t.name,
                            start: t.startDate,
                            end: t.endDate,
                            progress: t.actual || 0
                        }));
                        const mountGanttInstance = () => {
                            ganttContainer.innerHTML = '';
                            window.currentGantt = new Gantt("#ganttChart", ganttTasks, {
                                header_height: 50,
                                view_modes: ['Quarter Day', 'Half Day', 'Day', 'Week', 'Month'],
                                bar_height: 28,
                                bar_corner_radius: 6,
                                arrow_curve: 5,
                                padding: 18,
                                view_mode: 'Month',
                                date_format: 'YYYY-MM-DD',
                                language: 'en',
                                custom_popup_html: function (task) {
                                    const sDate = new Date(task.start);
                                    const eDate = new Date(task.end);
                                    const durationDays = Math.max(1, Math.round((eDate - sDate) / (1000 * 60 * 60 * 24)) + 1);
                                    const progressColor = task.progress >= 100 ? '#10b981' : (task.progress > 0 ? '#742C81' : '#94a3b8');
                                    const statusText = task.progress >= 100 ? 'เสร็จสิ้น 100%' : (task.progress > 0 ? `กำลังทำ (${task.progress}%)` : 'ยังไม่เริ่ม');
                                    return `
                                        <div style="padding: 12px 14px; border-radius: 10px; background: #ffffff; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px rgba(0,0,0,0.12); font-family: 'Prompt', sans-serif; min-width: 220px;">
                                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                                                <span style="font-size: 10.5px; font-weight: 700; color: ${progressColor}; background: ${progressColor}18; padding: 2px 8px; border-radius: 10px;">${statusText}</span>
                                                <span style="font-size: 11px; color: #64748b;"><i class="fa-regular fa-clock"></i> ${durationDays} วัน</span>
                                            </div>
                                            <strong style="display: block; font-size: 13px; color: #1e293b; margin-bottom: 8px; line-height: 1.35;">${task.name}</strong>
                                            <div style="font-size: 11.5px; color: #64748b; margin-bottom: 8px;">
                                                <div><i class="fa-regular fa-calendar-check" style="color: #3b82f6;"></i> <strong>เริ่ม:</strong> ${typeof window.formatDateBE === 'function' ? window.formatDateBE(task.start) : task.start}</div>
                                                <div><i class="fa-regular fa-calendar-xmark" style="color: #ef4444;"></i> <strong>สิ้นสุด:</strong> ${typeof window.formatDateBE === 'function' ? window.formatDateBE(task.end) : task.end}</div>
                                            </div>
                                            <div style="background: #e2e8f0; height: 6px; border-radius: 4px; overflow: hidden;">
                                                <div style="width: ${task.progress}%; height: 100%; background: ${progressColor}; border-radius: 4px;"></div>
                                            </div>
                                        </div>
                                    `;
                                }
                            });
                            window.currentGanttTasks = ganttTasks;
                            if (typeof adjustGanttDates === 'function') adjustGanttDates(window.currentGantt, ganttTasks);
                            if (typeof stretchGanttNative === 'function') stretchGanttNative(window.currentGantt);
                        };
                        if (ganttTasks.length > 0) {
                            if (typeof Gantt !== 'undefined') {
                                mountGanttInstance();
                            } else if (typeof window.ensureGantt === 'function') {
                                window.ensureGantt().then(() => {
                                    if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(proj.id)) {
                                        mountGanttInstance();
                                    }
                                }).catch(() => { });
                            }
                        } else {
                            ganttContainer.innerHTML = '<text x="20" y="40" fill="#7f8c8d">ต้องระบุวันที่เริ่มต้นและสิ้นสุดของแผนงานย่อย เพื่อแสดงผลในรูปแบบ Gantt Chart</text>';
                        }
                    } else {
                        ganttContainer.innerHTML = '<text x="20" y="40" fill="#7f8c8d">ยังไม่มีแผนงานย่อย</text>';
                    }
                }
            } catch (e) { console.warn('Gantt Chart Render Error:', e); }
        } else if (tabName === 'tabGallery') {
            try { if (typeof window.renderGalleryTab === 'function') window.renderGalleryTab(proj); } catch (e) { console.warn('Gallery render error:', e); }
        } else if (tabName === 'tabSCurve') {
            try { if (typeof window.updateSCurve === 'function') window.updateSCurve(proj); } catch (e) { console.warn('S-Curve update error:', e); }
        } else if (tabName === 'tabDisbursement') {
            try {
                if (proj.disbursement && proj.disbursement.monthlyData && Object.keys(proj.disbursement.monthlyData).length > 0) {
                    const mKeys = Object.keys(proj.disbursement.monthlyData);
                    const monthOrder = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
                    mKeys.sort((a, b) => {
                        const partsA = a.split(' ');
                        const partsB = b.split(' ');
                        const mA = partsA[0];
                        const yA = partsA[1] || '0';
                        const mB = partsB[0];
                        const yB = partsB[1] || '0';
                        if (yA !== yB) return parseInt(yA) - parseInt(yB);
                        return monthOrder.indexOf(mA) - monthOrder.indexOf(mB);
                    });
                    proj.disbursement.currentViewMonth = mKeys[mKeys.length - 1];
                    if (typeof applyDisbursementMonthView === 'function') applyDisbursementMonthView(proj.disbursement);
                }
                if (typeof window.renderDisbursementTab === 'function') window.renderDisbursementTab(proj);
            } catch (e) { console.warn('Disbursement render error:', e); }
        } else if (tabName === 'tabPunchList') {
            try { if (typeof window.renderPunchListTab === 'function') window.renderPunchListTab(proj); } catch (e) { }
        } else if (tabName === 'tabMap') {
            try { if (typeof window.renderSubstationWeatherWidget === 'function') window.renderSubstationWeatherWidget(proj); } catch (e) { }
        } else if (tabName === 'tabTowerMatrix') {
            if (window.isTransmissionLineProject(proj)) {
                try { if (typeof window.initProjectTowers === 'function') window.initProjectTowers(proj); } catch (e) { }
            }
        } else if (tabName === 'tabCalendar') {
            try {
                if (typeof window.refreshProjectCalendar === 'function') {
                    window.refreshProjectCalendar(proj);
                } else if (window.peaCalendar && typeof window.peaCalendar.refetchEvents === 'function') {
                    window.peaCalendar.refetchEvents();
                }
            } catch (_) { }
        }
    };

    window.ensureProjectDetailTabsForReport = function (proj) {
        const target = proj || window.currentProjectViewData;
        if (!target || typeof window._mountProjectDetailTab !== 'function') return;
        ['tabSCurve', 'tabGantt', 'tabDisbursement', 'tabPunchList', 'tabTowerMatrix'].forEach(t => {
            window._mountProjectDetailTab(t, target);
        });
    };
};

// --- Cross-navigation from PSCTM Dashboard to Project Details ---
window.openPsctmItemProjectDetail = function (rawName, expectedCategory, liveProjectId = null) {
    if (!rawName && !liveProjectId) return;
    const nameClean = String(rawName || '').trim();
    const list = (window.projects && window.projects.length) ? window.projects : (typeof projects !== 'undefined' ? projects : []);

    // -1. Direct ID match when linked to a live PCTS project
    let matched = (liveProjectId !== null && liveProjectId !== undefined && String(liveProjectId) !== '')
        ? list.find(p => String(p.id) === String(liveProjectId))
        : null;

    // 0. Exact category-safe facility match (shared with PSCTM Dashboard live progress sync)
    if (!matched && typeof window.findMatchingPctsProject === 'function') {
        matched = window.findMatchingPctsProject(nameClean, expectedCategory, list);
    }

    // 0.5. Direct exact-name fallback (handles newly created protection equipment / custom names)
    if (!matched && nameClean) {
        matched = list.find(p => String(p.name || '').trim() === nameClean);
    }

    // 1. Direct or partial match (only when expectedCategory wasn't specified or still unmatched on non-conflicting names)
    if (!matched && !expectedCategory) {
        matched = list.find(p => p.name === nameClean || p.name?.includes(nameClean) || nameClean.includes(p.name));
    }

    // 2. Keyword match (only when expectedCategory wasn't specified)
    if (!matched && !expectedCategory) {
        const words = nameClean.split(/[\s,()/-]+/).filter(w => w.length >= 3);
        for (const w of words) {
            matched = list.find(p => p.name?.includes(w));
            if (matched) break;
        }
    }

    if (matched && typeof window.viewProjectDetails === 'function') {
        window.viewProjectDetails(matched.id);
    } else {
        // Fallback: switch to dashboard-view and search
        document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
        const dv = document.getElementById('dashboard-view');
        if (dv) dv.classList.add('active');
        document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(n => {
            n.classList.toggle('active', n.getAttribute('data-target') === 'dashboard-view');
        });
        if (typeof window.switchProjectView === 'function') {
            window.switchProjectView('cards');
        }
        const searchInput = document.getElementById('dashboardSearchInput') || document.getElementById('searchProjectInput');
        if (searchInput) {
            searchInput.value = nameClean;
            searchInput.dispatchEvent(new Event('input'));
        }
    }
};

// --- Grouped Progress Gallery Logic ---
window.currentGalleryFilterTaskId = 'all';

window.filterGalleryByTask = function (taskId) {
    window.currentGalleryFilterTaskId = taskId;
    if (window.currentProjectViewData) {
        window.renderGalleryTab(window.currentProjectViewData, taskId);
    }
};

window.renderGalleryTab = function (p, selectedTaskId = 'all') {
    const container = document.getElementById('progressGalleryContainer');
    const filterSelect = document.getElementById('galleryTaskFilterSelect');
    const countBadge = document.getElementById('galleryTotalCountBadge');
    if (!container) return;

    // Event delegation once on container (avoids binding hundreds of click listeners per render)
    if (!container._pctsDelegatedClick) {
        container._pctsDelegatedClick = true;
        container.addEventListener('click', (e) => {
            const wrap = e.target && e.target.closest ? e.target.closest('.gallery-card-img-wrapper') : null;
            if (wrap && container.contains(wrap)) {
                window.openImageModal(wrap.getAttribute('data-photo-url') || '', wrap.getAttribute('data-photo-caption') || '');
            }
        });
    }

    container.innerHTML = '';

    const rawGallery = Array.isArray(p.gallery) ? p.gallery : [];
    const galleryIndexMap = new Map();
    const projGallery = [];
    for (let i = 0; i < rawGallery.length; i++) {
        const it = rawGallery[i];
        if (it && it.url) {
            galleryIndexMap.set(it, i);
            projGallery.push(it);
        }
    }
    if (countBadge) countBadge.innerText = `${projGallery.length} รูปภาพ`;

    if (projGallery.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 50px 20px; background: #f8fafc; border-radius: 12px; border: 1px dashed var(--border-color);">
                <i class="fa-regular fa-image" style="font-size: 40px; color: #cbd5e1; margin-bottom: 12px;"></i>
                <h3 style="font-size: 15px; color: var(--text-secondary); margin-bottom: 5px;">ยังไม่มีรูปภาพความก้าวหน้า</h3>
                <p style="font-size: 12px; color: #94a3b8;">ผู้ควบคุมงานสามารถอัปโหลดภาพรายงานความก้าวหน้าประจำวันได้ที่เมนู "รายงานความก้าวหน้า (Editor)"</p>
            </div>
        `;
        if (filterSelect) filterSelect.innerHTML = '<option value="all">แสดงทุกแผนงานย่อย (0 ภาพ)</option>';
        return;
    }

    // Associate photos with task
    const taskMap = new Map();
    if (p.tasks) {
        p.tasks.forEach(t => {
            taskMap.set(t.id, {
                taskId: t.id,
                taskName: t.name,
                actual: t.actual || 0,
                photos: []
            });
        });
    }

    const generalBucket = {
        taskId: 0,
        taskName: "ภาพหน้างานทั่วไป / ไม่ระบุแผนงานย่อย",
        actual: null,
        photos: []
    };

    projGallery.forEach(item => {
        let assigned = false;
        if (item.taskId && taskMap.has(parseInt(item.taskId))) {
            taskMap.get(parseInt(item.taskId)).photos.push(item);
            assigned = true;
        } else if (p.tasks) {
            // Try to match task name in desc
            const matched = p.tasks.find(t => item.desc && item.desc.toLowerCase().includes(t.name.toLowerCase()));
            if (matched) {
                taskMap.get(matched.id).photos.push(item);
                assigned = true;
            }
        }
        if (!assigned) {
            generalBucket.photos.push(item);
        }
    });

    // Populate filterSelect
    if (filterSelect) {
        let opts = `<option value="all" ${selectedTaskId === 'all' ? 'selected' : ''}>แสดงทุกแผนงานย่อย (${projGallery.length} ภาพ)</option>`;
        taskMap.forEach(grp => {
            if (grp.photos.length > 0) {
                opts += `<option value="${escHtml(grp.taskId)}" ${String(selectedTaskId) === String(grp.taskId) ? 'selected' : ''}>${escHtml(grp.taskName)} (${grp.photos.length} ภาพ)</option>`;
            }
        });
        if (generalBucket.photos.length > 0) {
            opts += `<option value="0" ${String(selectedTaskId) === '0' ? 'selected' : ''}>${escHtml(generalBucket.taskName)} (${generalBucket.photos.length} ภาพ)</option>`;
        }
        filterSelect.innerHTML = opts;
    }

    // Render grouped task sections
    let groupsToRender = [];
    taskMap.forEach(grp => {
        if (grp.photos.length > 0) {
            if (selectedTaskId === 'all' || String(selectedTaskId) === String(grp.taskId)) {
                groupsToRender.push(grp);
            }
        }
    });
    if (generalBucket.photos.length > 0 && (selectedTaskId === 'all' || String(selectedTaskId) === '0')) {
        groupsToRender.push(generalBucket);
    }

    if (groupsToRender.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #94a3b8;">
                <p>ไม่พบรูปภาพในแผนงานย่อยที่เลือก</p>
            </div>
        `;
        return;
    }

    const sectionsHtml = [];
    groupsToRender.forEach(grp => {
        let progressBadgeHTML = '';
        if (grp.actual !== null && grp.actual !== undefined) {
            const isDone = grp.actual >= 100;
            const bg = isDone ? '#ecfdf5' : '#f5f3ff';
            const color = isDone ? '#059669' : '#7c3aed';
            progressBadgeHTML = `<span class="gallery-task-progress-badge" style="background: ${bg}; color: ${color};"><i class="${isDone ? 'fa-solid fa-check-circle' : 'fa-solid fa-spinner'}"></i> ความก้าวหน้า: ${grp.actual}%</span>`;
        }

        const photoChunks = [];
        const sortedPhotos = [...grp.photos].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
        const isAdminView = (window.currentRole === 'admin');
        const safeGrpName = escHtml(grp.taskName);

        for (let pi = 0; pi < sortedPhotos.length; pi++) {
            const item = sortedPhotos[pi];
            const realIndex = galleryIndexMap.has(item) ? galleryIndexMap.get(item) : 0;
            const deleteBtnHTML = isAdminView ? `
                <div style="position: absolute; top: 8px; right: 8px; display: flex; gap: 5px; z-index: 10;">
                    <button class="btn btn-secondary role-admin" style="background: rgba(52, 152, 219, 0.95); color: white; padding: 5px 9px; border-radius: 6px; font-size: 11px; cursor: pointer; border: none; box-shadow: 0 2px 5px rgba(0,0,0,0.2);" onclick="openEditGalleryModal(${p.id}, ${realIndex})" title="แก้ไขรูปภาพ / เลือกแผนงานย่อย">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button class="btn btn-secondary role-admin" style="background: rgba(231, 76, 60, 0.95); color: white; padding: 5px 9px; border-radius: 6px; font-size: 11px; cursor: pointer; border: none; box-shadow: 0 2px 5px rgba(0,0,0,0.2);" onclick="deleteGalleryItem(${p.id}, ${realIndex})" title="ลบรูปภาพ">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            ` : '';

            const uploaderEmp = item.uploaderEmpId || '';
            const uploaderName = item.uploaderName || '';
            const uploaderPos = item.uploaderPosition || '';
            const hasUploader = Boolean(uploaderEmp || uploaderName || uploaderPos);
            const uploaderLabel = hasUploader
                ? `${uploaderName || 'ผู้ตรวจงาน'} (รหัส: ${uploaderEmp || '-'}) • ${uploaderPos || '-'}`
                : '';
            const safeUrl = window.sanitizeUrl(item.url) || 'mascot.jpg';
            const safeDesc = escHtml(item.desc || 'ไม่มีคำบรรยาย');
            const safeDescAttr = escHtml(item.desc || 'ภาพความก้าวหน้า');
            const safeUpName = escHtml(uploaderName || 'ผู้ตรวจงาน');
            const safeUpEmp = escHtml(uploaderEmp || '-');
            const safeUpPos = escHtml(uploaderPos || '-');
            const safeDateTxt = escHtml(typeof window.formatDateBE === 'function' ? window.formatDateBE(item.date) : (item.date || '-'));
            const plainCaption = `${item.desc || 'ภาพความก้าวหน้า'}${uploaderLabel ? ' — 👤 ' + uploaderLabel : ''}`;

            photoChunks.push(`
                <div class="gallery-card">
                    ${deleteBtnHTML}
                    <div class="gallery-card-img-wrapper" data-photo-url="${escHtml(safeUrl)}" data-photo-caption="${escHtml(plainCaption)}">
                        <img src="${safeUrl}" alt="${safeDescAttr}" loading="lazy" decoding="async" onerror="this.src='mascot.jpg'">
                        <div class="gallery-card-date-badge">
                            <i class="fa-regular fa-calendar"></i> ${safeDateTxt}
                        </div>
                    </div>
                    <div class="gallery-card-body">
                        <p class="gallery-card-desc" title="${safeDescAttr}">${safeDesc}</p>
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 6px;">
                            <span class="gallery-card-task-tag"><i class="fa-solid fa-tag"></i> ${safeGrpName}</span>
                            ${hasUploader ? `
                                <span class="gallery-card-uploader-tag" title="ผู้ตรวจงาน: ${safeUpName} | รหัส: ${safeUpEmp} | ตำแหน่ง: ${safeUpPos}">
                                    <i class="fa-solid fa-id-badge" style="color: var(--pea-purple);"></i> ${safeUpName} (${safeUpEmp})
                                </span>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `);
        }

        sectionsHtml.push(`
            <div class="gallery-task-section">
                <div class="gallery-task-header">
                    <div class="gallery-task-title">
                        <i class="fa-solid fa-layer-group" style="color: var(--pea-purple);"></i>
                        <span>${safeGrpName}</span>
                    </div>
                    <div class="gallery-task-meta">
                        ${progressBadgeHTML}
                        <span class="status-badge" style="background: #f1f5f9; color: #475569; font-size: 11px;">
                            <i class="fa-regular fa-image"></i> ${grp.photos.length} รูปภาพ
                        </span>
                    </div>
                </div>
                <div class="gallery-task-grid">
                    ${photoChunks.join('')}
                </div>
            </div>
        `);
    });
    container.innerHTML = sectionsHtml.join('');
};

// --- Admin Edit Gallery Photo Modal Logic ---
window.openEditGalleryModal = function (projectId, photoIndex) {
    const p = projects.find(proj => proj.id === projectId) || window.currentProjectViewData;
    if (!p || !p.gallery || !p.gallery[photoIndex]) {
        alert('ไม่พบข้อมูลรูปภาพที่ต้องการแก้ไข');
        return;
    }

    const photo = p.gallery[photoIndex];
    document.getElementById('editGalleryProjectId').value = projectId;
    document.getElementById('editGalleryPhotoIndex').value = photoIndex;

    const imgPreview = document.getElementById('editGalleryImgPreview');
    if (imgPreview) {
        imgPreview.src = photo.url || 'mascot.jpg';
    }

    // Populate sub-tasks dropdown
    const taskSelect = document.getElementById('editGalleryTaskSelect');
    if (taskSelect) {
        let opts = `<option value="">-- ภาพหน้างานทั่วไป / ไม่ระบุแผนงานย่อย --</option>`;
        if (p.tasks && p.tasks.length > 0) {
            p.tasks.forEach(t => {
                let isSelected = false;
                if (photo.taskId && String(photo.taskId) === String(t.id)) {
                    isSelected = true;
                } else if (!photo.taskId && photo.desc && photo.desc.toLowerCase().includes(t.name.toLowerCase())) {
                    isSelected = true;
                }
                opts += `<option value="${escHtml(t.id)}" ${isSelected ? 'selected' : ''}>${escHtml(t.id)}: ${escHtml(t.name)} (ความก้าวหน้า ${t.actual || 0}%)</option>`;
            });
        }
        taskSelect.innerHTML = opts;
    }

    const descInput = document.getElementById('editGalleryDescInput');
    if (descInput) {
        descInput.value = photo.desc || '';
    }

    const dateInput = document.getElementById('editGalleryDateInput');
    if (dateInput) {
        dateInput.value = photo.date || '';
    }

    const modal = document.getElementById('editGalleryModal');
    if (modal) {
        modal.style.display = 'flex';
    }
};

window.closeEditGalleryModal = function () {
    const modal = document.getElementById('editGalleryModal');
    if (modal) {
        modal.style.display = 'none';
    }
};

window.saveEditGalleryPhoto = async function () {
    const projectId = parseInt(document.getElementById('editGalleryProjectId').value);
    const photoIndex = parseInt(document.getElementById('editGalleryPhotoIndex').value);
    const p = projects.find(proj => proj.id === projectId) || window.currentProjectViewData;

    if (!p || !p.gallery || !p.gallery[photoIndex]) {
        alert('ไม่พบข้อมูลรูปภาพในระบบ');
        return;
    }

    const selectedTaskId = document.getElementById('editGalleryTaskSelect').value;
    const newDesc = document.getElementById('editGalleryDescInput').value.trim();
    const newDate = document.getElementById('editGalleryDateInput').value;

    if (selectedTaskId) {
        const t = p.tasks ? p.tasks.find(tk => String(tk.id) === String(selectedTaskId)) : null;
        p.gallery[photoIndex].taskId = parseInt(selectedTaskId);
        p.gallery[photoIndex].taskName = t ? t.name : '';
    } else {
        p.gallery[photoIndex].taskId = null;
        p.gallery[photoIndex].taskName = null;
    }

    p.gallery[photoIndex].desc = newDesc;
    if (newDate) {
        p.gallery[photoIndex].date = newDate;
    }

    // Save changes to database / localStorage
    window._pctsLastLocalSave = { projectId: p.id, timestamp: Date.now() };
    await saveProjects(p.id);

    closeEditGalleryModal();

    // Re-render gallery view with updated task grouping
    window.renderGalleryTab(p, window.currentGalleryFilterTaskId || 'all');

    alert('บันทึกการแก้ไขรูปภาพและจัดเข้าแผนงานย่อยเรียบร้อยแล้ว');
};

window.editGalleryItemDesc = function (projectId, date, desc) {
    const p = projects.find(proj => proj.id === projectId);
    if (p && p.gallery) {
        const index = p.gallery.findIndex(g => g.date === date && g.desc === desc);
        if (index !== -1) {
            window.openEditGalleryModal(projectId, index);
        }
    }
};

window.deleteGalleryItem = async function (projectId, photoIndexOrDate, desc) {
    if (confirm('คุณต้องการลบรูปภาพความก้าวหน้านี้ใช่หรือไม่?')) {
        const p = projects.find(proj => proj.id === projectId) || window.currentProjectViewData;
        if (p && p.gallery) {
            let index = -1;
            if (typeof photoIndexOrDate === 'number') {
                index = photoIndexOrDate;
            } else {
                index = p.gallery.findIndex(g => g.date === photoIndexOrDate && g.desc === desc);
            }
            if (index !== -1 && index < p.gallery.length) {
                p.gallery.splice(index, 1);
                window._pctsLastLocalSave = { projectId: p.id, timestamp: Date.now() };
                await saveProjects(p.id);
                window.renderGalleryTab(p, window.currentGalleryFilterTaskId || 'all');
                if (window.calendar) {
                    window.calendar.refetchEvents();
                }
            }
        }
    }
};

window.changeGanttMode = function (mode) {
    if (window.currentGantt) {
        window.currentGantt.change_view_mode(mode);
        if (typeof adjustGanttDates === 'function' && window.currentGanttTasks) {
            adjustGanttDates(window.currentGantt, window.currentGanttTasks);
        }
        if (typeof stretchGanttNative === 'function') {
            stretchGanttNative(window.currentGantt);
        }
    }

    // Update active button state
    ['Day', 'Week', 'Month'].forEach(m => {
        const btn = document.getElementById(`btnGantt${m}`);
        if (btn) {
            if (m === mode) btn.classList.add('active');
            else btn.classList.remove('active');
        }
    });
};

window.stretchGanttNative = function (gantt) {
    if (!gantt || !gantt.dates || gantt.dates.length === 0) return;

    const wrapper = document.querySelector('#ganttChart').parentElement;
    if (!wrapper) return;

    // The width of the area we have available
    const containerWidth = wrapper.clientWidth;
    const totalColumns = gantt.dates.length;

    if (totalColumns > 0) {
        // Calculate needed column width to fill the container exactly
        // Subtract a little padding (e.g., 30px) so it doesn't overflow scrollbars
        const minRequiredWidth = (containerWidth - 30) / totalColumns;

        // We restore original column width based on mode first in case it was stretched previously
        let baseWidth = 120; // default for Month/Year
        if (gantt.options.view_mode === 'Day') baseWidth = 38;
        if (gantt.options.view_mode === 'Week') baseWidth = 140;

        // Stretch only if we have empty space
        if (minRequiredWidth > baseWidth) {
            gantt.options.column_width = minRequiredWidth;
        } else {
            gantt.options.column_width = baseWidth;
        }
        gantt.render();
    }
};

window.adjustGanttDates = function (gantt, tasks) {
    if (!tasks || tasks.length === 0) return;

    let minDate = new Date("2099-01-01");
    let maxDate = new Date("2000-01-01");

    tasks.forEach(t => {
        let sd = new Date(t.start);
        let ed = new Date(t.end);
        if (sd < minDate) minDate = sd;
        if (ed > maxDate) maxDate = ed;
    });

    if (gantt.options.view_mode === 'Month') {
        minDate.setDate(1); // Start of month
        maxDate.setMonth(maxDate.getMonth() + 1);
        maxDate.setDate(0); // End of month
    } else {
        minDate.setDate(minDate.getDate() - 3);
        maxDate.setDate(maxDate.getDate() + 3);
    }

    gantt.gantt_start = minDate;
    gantt.gantt_end = maxDate;

    if (typeof gantt.setup_date_values === 'function') {
        gantt.setup_date_values();
        gantt.render();
    }
};

// --- Project CRUD Logic ---
window.toggleProjectDashboardMetaByWorkType = function (workType) {
    const wt = String(workType || '').trim();
    const isTrans = wt === 'งานก่อสร้างระบบสายส่ง 115 kV';
    const wbsWrap = document.getElementById('projectWbsGroupWrap');
    const kmWrap = document.getElementById('projectCircuitKmGroupWrap');
    if (wbsWrap) wbsWrap.style.display = isTrans ? 'none' : 'block';
    if (kmWrap) kmWrap.style.display = isTrans ? 'block' : 'none';
};

window.populateProjectDashboardProgramList = function () {
    const dl = document.getElementById('projectDashboardProgramList');
    if (!dl) return;
    const set = new Set(['คพจ.1', 'คพจ.2', 'งบลงทุน', 'งบลงทุน(เร่งด่วน)']);
    const d = window.appState?.data;
    if (d) {
        (d.transmissionLines || []).forEach(t => { if (t && t.project) set.add(t.project); });
        (d.substationsDetail || []).forEach(s => { if (s && s.project) set.add(s.project); });
        (d.substationsSummary?.programs || []).forEach(p => { if (p && p.name) set.add(p.name); });
    }
    dl.innerHTML = Array.from(set).map(v => `<option value="${escHtml(v)}"></option>`).join('');
};

window.openProjectModal = function (id = null) {
    const modal = document.getElementById('projectModal');
    const form = document.getElementById('projectForm');
    const title = document.getElementById('projectModalTitle');
    const copyGroup = document.getElementById('copyTemplateProjectGroup');
    const copySelect = document.getElementById('copyTemplateProjectSelect');

    form.reset();
    document.getElementById('projectId').value = '';
    window.populateProjectDashboardProgramList();

    if (copySelect) {
        copySelect.innerHTML = '<option value="">-- ไม่คัดลอก (สร้างโครงการเปล่า) --</option>';
        projects.forEach(p => {
            if (p.tasks && p.tasks.length > 0) {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.name} (${p.tasks.length} รายการแผนงาน)`;
                copySelect.appendChild(opt);
            }
        });
    }

    if (id !== null) {
        title.innerText = 'แก้ไขโครงการ';
        if (copyGroup) copyGroup.style.display = 'none';
        const project = projects.find(p => String(p.id) === String(id));
        if (project) {
            document.getElementById('projectId').value = project.id;
            document.getElementById('projectNameInput').value = project.name;
            const resolvedWt = project.workType || window.inferProjectWorkType(project) || 'งานสถานีไฟฟ้าถาวร';
            if (document.getElementById('projectWorkTypeInput')) {
                document.getElementById('projectWorkTypeInput').value = resolvedWt;
            }
            document.getElementById('projectTypeInput').value = project.type || 'จ้างเหมา';
            document.getElementById('projectContractorInput').value = project.contractor;
            document.getElementById('projectSupervisorInput').value = project.supervisor || '';

            // Populate 3 committee fields
            let c1 = project.committee1 || '';
            let c2 = project.committee2 || '';
            let c3 = project.committee3 || '';
            if (!c1 && !c2 && !c3 && project.committee) {
                const parts = project.committee.split(/[,/|\n]+/).map(s => s.trim()).filter(Boolean);
                c1 = parts[0] || '';
                c2 = parts[1] || '';
                c3 = parts[2] || '';
            }
            if (document.getElementById('projectCommittee1Input')) document.getElementById('projectCommittee1Input').value = c1;
            if (document.getElementById('projectCommittee2Input')) document.getElementById('projectCommittee2Input').value = c2;
            if (document.getElementById('projectCommittee3Input')) document.getElementById('projectCommittee3Input').value = c3;
            if (document.getElementById('projectCommitteeInput')) document.getElementById('projectCommitteeInput').value = project.committee || '';

            document.getElementById('projectDurationInput').value = project.duration || '';
            document.getElementById('projectStatusInput').value = project.status;
            if (document.getElementById('projectLatInput')) document.getElementById('projectLatInput').value = (project.latitude !== null && project.latitude !== undefined) ? project.latitude : '';
            if (document.getElementById('projectLngInput')) document.getElementById('projectLngInput').value = (project.longitude !== null && project.longitude !== undefined) ? project.longitude : '';
            if (document.getElementById('projectYearInput')) {
                const pYears = window.getProjectActiveYears(project);
                const yrStr = project.projectYear || (pYears.length > 1 ? `${pYears[0]}-${pYears[pYears.length - 1]}` : `${pYears[0]}`);
                document.getElementById('projectYearInput').value = yrStr;
            }
            if (document.getElementById('projectSyncDashboardCheck')) {
                document.getElementById('projectSyncDashboardCheck').checked = project.syncToDashboard !== false;
            }
            if (document.getElementById('projectDashboardProgramInput')) {
                document.getElementById('projectDashboardProgramInput').value = project.dashboardProgram || '';
            }
            if (document.getElementById('projectWbsInput')) {
                document.getElementById('projectWbsInput').value = project.wbs || '';
            }
            if (document.getElementById('projectCircuitKmInput')) {
                const kmVal = (project.circuitKm !== null && project.circuitKm !== undefined)
                    ? project.circuitKm
                    : (project.lineRoute?.distanceKm || '');
                document.getElementById('projectCircuitKmInput').value = kmVal !== '' ? kmVal : '';
            }
            window.toggleProjectDashboardMetaByWorkType(resolvedWt);
            modal.style.display = 'flex';
            if (typeof window.initOrSyncProjectRouteEditor === 'function') {
                window.initOrSyncProjectRouteEditor(project);
            }
            return;
        }
    } else {
        title.innerText = 'เพิ่มโครงการใหม่';
        if (copyGroup) copyGroup.style.display = 'block';
        if (document.getElementById('projectWorkTypeInput')) {
            document.getElementById('projectWorkTypeInput').value = 'งานสถานีไฟฟ้าถาวร';
        }
        if (document.getElementById('projectCommittee1Input')) document.getElementById('projectCommittee1Input').value = '';
        if (document.getElementById('projectCommittee2Input')) document.getElementById('projectCommittee2Input').value = '';
        if (document.getElementById('projectCommittee3Input')) document.getElementById('projectCommittee3Input').value = '';
        if (document.getElementById('projectCommitteeInput')) document.getElementById('projectCommitteeInput').value = '';
        if (document.getElementById('projectLatInput')) document.getElementById('projectLatInput').value = '';
        if (document.getElementById('projectLngInput')) document.getElementById('projectLngInput').value = '';
        if (document.getElementById('projectYearInput')) {
            document.getElementById('projectYearInput').value = (window.CURRENT_THAI_YEAR || (new Date().getFullYear() + 543)).toString();
        }
        if (document.getElementById('projectSyncDashboardCheck')) document.getElementById('projectSyncDashboardCheck').checked = true;
        if (document.getElementById('projectDashboardProgramInput')) document.getElementById('projectDashboardProgramInput').value = '';
        if (document.getElementById('projectWbsInput')) document.getElementById('projectWbsInput').value = '';
        if (document.getElementById('projectCircuitKmInput')) document.getElementById('projectCircuitKmInput').value = '';
        window.toggleProjectDashboardMetaByWorkType('งานสถานีไฟฟ้าถาวร');
    }

    modal.style.display = 'flex';
    if (typeof window.initOrSyncProjectRouteEditor === 'function') {
        window.initOrSyncProjectRouteEditor(null);
    }
};

window.closeProjectModal = function () {
    document.getElementById('projectModal').style.display = 'none';
};

window.deleteProject = async function (id) {
    if (confirm('คุณต้องการลบโครงการนี้ใช่หรือไม่?')) {
        try {
            const targetProj = projects.find(p => String(p.id) === String(id));
            const deletedName = targetProj ? targetProj.name : '';
            window._pctsLastLocalSave = { projectId: id, timestamp: Date.now() };
            const { error } = await db.from('projects').delete().eq('id', id);
            if (error) throw error;

            projects = projects.filter(p => String(p.id) !== String(id));
            window.projects = projects;
            try {
                localStorage.setItem('pcts_projects_cache', JSON.stringify(projects));
                const syncEvt = { type: 'PCTS_PROJECTS_UPDATED', projectId: id, action: 'delete', timestamp: Date.now() };
                if (window.BroadcastChannel) {
                    const bc = new BroadcastChannel('pea_dashboard_channel');
                    bc.postMessage(syncEvt);
                    bc.close();
                }
                localStorage.setItem('pcts_projects_sync_event', JSON.stringify(syncEvt));
            } catch (_) { }

            if (window.PCTSConstructionManager && typeof window.PCTSConstructionManager.removeProjectFromDashboard === 'function') {
                try {
                    await window.PCTSConstructionManager.removeProjectFromDashboard(id, deletedName);
                } catch (syncDelErr) {
                    console.warn('Dashboard auto-remove warning:', syncDelErr);
                }
            }
            if (typeof window.renderDashboardYearOptions === 'function') {
                window.renderDashboardYearOptions();
            }
            window.renderTables();
            if (typeof window.syncPsctmWithLiveProjects === 'function') {
                window.syncPsctmWithLiveProjects({ projects: projects, render: true, force: true });
            }
            if (typeof window.renderGisMap === 'function') {
                window.renderGisMap();
            }
            if (typeof Toastify === 'function') {
                Toastify({
                    text: `ลบโครงการ "${deletedName || id}" และอัปเดตแดชบอร์ดเรียบร้อยแล้ว`,
                    duration: 3200,
                    close: true,
                    gravity: 'top',
                    position: 'right',
                    style: {
                        background: 'linear-gradient(135deg, #64748b, #475569)',
                        borderRadius: '10px',
                        fontFamily: "'Prompt', 'Sarabun', sans-serif",
                        fontSize: '13px'
                    },
                    stopOnFocus: true
                }).showToast();
            }
        } catch (e) {
            console.error('Delete Error:', e);
            alert('ลบโครงการไม่สำเร็จ: ' + (e.message || ''));
        }
    }
};

document.getElementById('projectForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const idVal = document.getElementById('projectId').value;
    const name = document.getElementById('projectNameInput').value.trim();
    const workType = document.getElementById('projectWorkTypeInput')?.value || 'งานสถานีไฟฟ้าถาวร';
    const type = document.getElementById('projectTypeInput').value;
    const contractor = (document.getElementById('projectContractorInput')?.value || '').trim() || '-';
    const supervisor = (document.getElementById('projectSupervisorInput')?.value || '').trim() || '-';

    if (!name) {
        alert('กรุณาระบุชื่อโครงการ');
        return;
    }

    const c1 = document.getElementById('projectCommittee1Input')?.value.trim() || '';
    const c2 = document.getElementById('projectCommittee2Input')?.value.trim() || '';
    const c3 = document.getElementById('projectCommittee3Input')?.value.trim() || '';
    const committeeList = [c1, c2, c3].filter(Boolean);
    const committee = committeeList.join(', ');
    if (document.getElementById('projectCommitteeInput')) {
        document.getElementById('projectCommitteeInput').value = committee;
    }

    const duration = (document.getElementById('projectDurationInput')?.value || '').trim() || '-';
    const projectYear = document.getElementById('projectYearInput')?.value.trim() || '';
    const status = document.getElementById('projectStatusInput').value;
    const syncToDashboard = document.getElementById('projectSyncDashboardCheck') ? document.getElementById('projectSyncDashboardCheck').checked : true;
    const dashboardProgram = (document.getElementById('projectDashboardProgramInput')?.value || '').trim();
    const wbsVal = (document.getElementById('projectWbsInput')?.value || '').trim();
    const kmRaw = (document.getElementById('projectCircuitKmInput')?.value || '').trim();
    const latRaw = document.getElementById('projectLatInput')?.value.trim();
    const lngRaw = document.getElementById('projectLngInput')?.value.trim();
    const latVal = (latRaw !== undefined && latRaw !== '') ? parseFloat(latRaw) : null;
    const lngVal = (lngRaw !== undefined && lngRaw !== '') ? parseFloat(lngRaw) : null;

    const submitBtn = this.querySelector('button[type="submit"]');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';
    }

    // Ensure transmission line road route is calculated if Start & End coordinates are filled
    let routePayload = { endLatitude: null, endLongitude: null, lineRoute: null };
    if (typeof window.ensureProjectRoadRouteReady === 'function') {
        try {
            routePayload = await window.ensureProjectRoadRouteReady(workType);
        } catch (rtErr) {
            console.warn('Route calculation note:', rtErr);
            if (typeof window.getProjectRouteEditorPayload === 'function') {
                routePayload = window.getProjectRouteEditorPayload();
            }
        }
    }
    const circuitKmVal = kmRaw !== '' && !isNaN(parseFloat(kmRaw))
        ? Math.max(0, parseFloat(kmRaw))
        : (routePayload.lineRoute && routePayload.lineRoute.distanceKm ? Number(routePayload.lineRoute.distanceKm) : null);

    let targetProjectId = idVal ? parseInt(idVal) : null;
    let targetProject = null;

    if (idVal) {
        // Edit
        targetProject = projects.find(p => String(p.id) === String(targetProjectId));
        if (targetProject) {
            targetProject.name = name;
            targetProject.workType = workType;
            targetProject.type = type;
            targetProject.contractor = contractor;
            targetProject.supervisor = supervisor;
            targetProject.committee = committee;
            targetProject.committee1 = c1;
            targetProject.committee2 = c2;
            targetProject.committee3 = c3;
            targetProject.latitude = latVal;
            targetProject.longitude = lngVal;
            targetProject.endLatitude = routePayload.endLatitude;
            targetProject.endLongitude = routePayload.endLongitude;
            targetProject.lineRoute = routePayload.lineRoute;
            targetProject.duration = duration;
            targetProject.projectYear = projectYear;
            targetProject.status = status;
            targetProject.syncToDashboard = syncToDashboard;
            targetProject.dashboardProgram = dashboardProgram;
            targetProject.wbs = wbsVal;
            targetProject.circuitKm = circuitKmVal;
        }
    } else {
        // Add
        const maxId = projects.reduce((mx, p) => {
            const n = parseInt(p.id, 10);
            return (!isNaN(n) && n > mx) ? n : mx;
        }, 0);
        const newId = maxId + 1;
        targetProjectId = newId;
        let initialTasks = [];
        const templateId = document.getElementById('copyTemplateProjectSelect')?.value;
        if (templateId) {
            const templateProj = projects.find(p => String(p.id) === String(templateId));
            if (templateProj && templateProj.tasks) {
                let startTaskId = 101;
                initialTasks = templateProj.tasks.map(t => ({
                    id: startTaskId++,
                    name: t.name,
                    description: t.description || t.desc || '',
                    desc: t.desc || t.description || '',
                    startDate: t.startDate || '',
                    endDate: t.endDate || '',
                    weight: parseFloat(t.weight) || 0,
                    actual: 0
                }));
            }
        }
        targetProject = {
            id: newId,
            name: name,
            workType: workType,
            type: type,
            contractor: contractor,
            supervisor: supervisor,
            committee: committee,
            committee1: c1,
            committee2: c2,
            committee3: c3,
            latitude: latVal,
            longitude: lngVal,
            endLatitude: routePayload.endLatitude,
            endLongitude: routePayload.endLongitude,
            lineRoute: routePayload.lineRoute,
            duration: duration,
            projectYear: projectYear,
            status: status,
            syncToDashboard: syncToDashboard,
            dashboardProgram: dashboardProgram,
            wbs: wbsVal,
            circuitKm: circuitKmVal,
            tasks: initialTasks,
            gallery: [],
            eot: [],
            punchList: [],
            beforeAfter: [],
            towers: []
        };
        projects.push(targetProject);
        window.captureProjectSyncSnapshot(targetProject);
        window.projects = projects;
    }

    // Always update custom coordinates in localStorage immediately
    try {
        const customCoords = JSON.parse(localStorage.getItem('pcts_custom_coords') || '{}');
        if ((latVal !== null && lngVal !== null && !isNaN(latVal) && !isNaN(lngVal)) ||
            (routePayload.endLatitude !== null && !isNaN(routePayload.endLatitude))) {
            customCoords[targetProjectId] = {
                latitude: latVal,
                longitude: lngVal,
                endLatitude: routePayload.endLatitude,
                endLongitude: routePayload.endLongitude,
                lineRoute: routePayload.lineRoute || null
            };
        } else {
            delete customCoords[targetProjectId];
        }
        localStorage.setItem('pcts_custom_coords', JSON.stringify(customCoords));
    } catch (err) {
        console.warn('Error saving pcts_custom_coords:', err);
    }

    const savedOk = await saveProjects(targetProjectId);

    // Automatically add / update this project on PSCTM Dashboard & persist to Cloud
    let dashSyncRes = { synced: false };
    if (targetProject && window.PCTSConstructionManager && typeof window.PCTSConstructionManager.syncProjectToDashboard === 'function') {
        try {
            dashSyncRes = await window.PCTSConstructionManager.syncProjectToDashboard(targetProject, { isNew: !idVal });
        } catch (dashErr) {
            console.warn('Auto-sync project to dashboard warning:', dashErr);
        }
    }

    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-save"></i> บันทึกโครงการ';
    }

    if (!savedOk) {
        if (typeof Toastify === 'function') {
            Toastify({
                text: `บันทึกขึ้นฐานข้อมูล Supabase ไม่สำเร็จ: ${window._pctsLastSaveError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ต'} (บันทึกชั่วคราวในเครื่องแล้ว)`,
                duration: 5500,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px'
                },
                stopOnFocus: true
            }).showToast();
        } else {
            alert('บันทึกขึ้นฐานข้อมูลไม่สำเร็จ: ' + (window._pctsLastSaveError || ''));
        }
    }

    window.closeProjectModal();
    if (typeof window.renderDashboardYearOptions === 'function') {
        window.renderDashboardYearOptions();
    }
    window.renderTables();
    if (typeof window.syncPsctmWithLiveProjects === 'function') {
        window.syncPsctmWithLiveProjects({ projects: projects, render: true, force: true });
    }

    // Re-render GIS map and project detail view ONLY if detail view is currently open
    if (typeof window.renderGisMap === 'function') {
        window.renderGisMap();
    }
    const isDetailActive = document.getElementById('project-detail-view')?.classList.contains('active');
    if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(targetProjectId)) {
        window.currentProjectViewData = targetProject || window.currentProjectViewData;
        if (isDetailActive && typeof window.viewProjectDetails === 'function') {
            window.viewProjectDetails(targetProjectId);
        }
    }

    if (savedOk && typeof Toastify === 'function') {
        const syncedLabel = syncToDashboard ? ' และอัปเดตในแดชบอร์ดอัตโนมัติเรียบร้อยแล้ว' : ' เรียบร้อยแล้ว';
        Toastify({
            text: idVal
                ? `อัปเดตข้อมูลโครงการ "${name}"${syncedLabel}`
                : `สร้างโครงการใหม่ "${name}"${syncedLabel}`,
            duration: 3800,
            close: true,
            gravity: 'top',
            position: 'right',
            style: {
                background: 'linear-gradient(135deg, #10B981, #059669)',
                borderRadius: '10px',
                fontFamily: "'Prompt', 'Sarabun', sans-serif",
                fontSize: '13px'
            },
            stopOnFocus: true
        }).showToast();
    }
});

// Copy Tasks (WBS) Modal Functions
window.openCopyTasksModal = function (defaultTargetId = null) {
    const modal = document.getElementById('copyTasksModal');
    const sourceSelect = document.getElementById('copySourceProjectSelect');
    const targetSelect = document.getElementById('copyTargetProjectSelect');
    if (!modal || !sourceSelect || !targetSelect) return;

    sourceSelect.innerHTML = '<option value="" disabled selected>-- เลือกโครงการต้นทาง --</option>';
    targetSelect.innerHTML = '<option value="" disabled selected>-- เลือกโครงการปลายทาง --</option>';

    let activeDetailId = window.currentProjectViewData ? window.currentProjectViewData.id : null;
    let adminWbsSelectId = document.getElementById('adminProjectSelect')?.value;
    let autoTargetId = defaultTargetId || activeDetailId || (adminWbsSelectId ? parseInt(adminWbsSelectId) : null);

    projects.forEach(p => {
        const taskCount = (p.tasks && p.tasks.length) ? p.tasks.length : 0;

        if (taskCount > 0) {
            const optS = document.createElement('option');
            optS.value = p.id;
            optS.textContent = `${p.name} (${taskCount} รายการแผนงาน)`;
            sourceSelect.appendChild(optS);
        }

        const optT = document.createElement('option');
        optT.value = p.id;
        optT.textContent = `${p.name} (${taskCount} รายการแผนงาน)`;
        if (autoTargetId && p.id === autoTargetId) {
            optT.selected = true;
        }
        targetSelect.appendChild(optT);
    });

    modal.style.display = 'flex';
};

window.closeCopyTasksModal = function () {
    const modal = document.getElementById('copyTasksModal');
    if (modal) modal.style.display = 'none';
};

document.getElementById('copyTasksForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const sourceId = parseInt(document.getElementById('copySourceProjectSelect').value);
    const targetId = parseInt(document.getElementById('copyTargetProjectSelect').value);
    const mode = document.getElementById('copyModeSelect').value;
    const resetActual = document.getElementById('resetActualProgressCheck').checked;

    if (!sourceId || !targetId) {
        alert('กรุณาเลือกโครงการต้นทางและปลายทางให้ถูกต้อง');
        return;
    }

    if (sourceId === targetId) {
        alert('โครงการต้นทางและปลายทางต้องไม่เป็นโครงการเดียวกัน');
        return;
    }

    const sourceProj = projects.find(p => p.id === sourceId);
    const targetProj = projects.find(p => p.id === targetId);

    if (!sourceProj || !sourceProj.tasks || sourceProj.tasks.length === 0) {
        alert('โครงการต้นทางไม่มีรายการแผนงานย่อยให้คัดลอก');
        return;
    }

    if (!targetProj) {
        alert('ไม่พบโครงการปลายทาง');
        return;
    }

    let startTaskId = (targetProj.tasks && targetProj.tasks.length > 0)
        ? Math.max(...targetProj.tasks.map(t => t.id)) + 1
        : 101;

    const clonedTasks = sourceProj.tasks.map(t => ({
        id: startTaskId++,
        name: t.name,
        description: t.description || t.desc || '',
        desc: t.desc || t.description || '',
        startDate: t.startDate || '',
        endDate: t.endDate || '',
        weight: parseFloat(t.weight) || 0,
        actual: resetActual ? 0 : (parseFloat(t.actual) || 0)
    }));

    if (mode === 'replace') {
        targetProj.tasks = clonedTasks;
    } else {
        targetProj.tasks = (targetProj.tasks || []).concat(clonedTasks);
    }

    window.syncProjectStatusFromTasks(targetProj, { promoteToActive: !resetActual });

    if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(targetProj.id)) {
        window.currentProjectViewData.tasks = targetProj.tasks;
        window.currentProjectViewData.status = targetProj.status;
    }

    const savedOk = await saveProjects(targetProj.id);
    if (savedOk && window.PCTSConstructionManager && typeof window.PCTSConstructionManager.syncProjectToDashboard === 'function') {
        try {
            await window.PCTSConstructionManager.syncProjectToDashboard(targetProj, { isNew: false });
        } catch (dashErr) {
            console.warn('Copy tasks dashboard sync warning:', dashErr);
        }
    }
    closeCopyTasksModal();
    if (!savedOk) {
        alert(`คัดลอกแผนงานย่อยในเครื่องแล้ว แต่บันทึกขึ้นฐานข้อมูลไม่สำเร็จ: ${window._pctsLastSaveError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ต'}`);
    } else {
        alert(`คัดลอกแผนงานย่อย ${clonedTasks.length} รายการไปยังโครงการ "${targetProj.name}" เรียบร้อยแล้ว!`);
    }

    window.refreshActivePctsViews(targetProj.id);
    const adminSelect = document.getElementById('adminProjectSelect');
    if (adminSelect && String(adminSelect.value) === String(targetProj.id)) {
        adminSelect.dispatchEvent(new Event('change'));
    }
});

// Dynamic task loading for Editor (with mobile search and count badge support)
document.getElementById('editorProjectSelect')?.addEventListener('change', function (e) {
    const projectId = this.value;
    const p = projects.find(proj => String(proj.id) === String(projectId));
    const taskSelect = document.getElementById('editorTaskSelect');
    const searchInput = document.getElementById('editorTaskSearch');
    const countBadge = document.getElementById('editorTaskCountBadge');
    if (searchInput) searchInput.value = '';
    taskSelect.innerHTML = '<option value="" disabled selected>-- เลือกแผนงานย่อย --</option>';

    // Reset progress badge, warning, and comparison meter
    const badge = document.getElementById('editorCurrentProgressBadge');
    if (badge) badge.style.display = 'none';
    const warn = document.getElementById('editorProgressWarn');
    if (warn) warn.style.display = 'none';
    const meterBox = document.getElementById('progressMeterBox');
    if (meterBox) meterBox.style.display = 'none';

    const actualInput = document.getElementById('taskActualInput');
    if (actualInput) {
        actualInput.dataset.currentActual = '';
        actualInput.value = '';
        actualInput.placeholder = 'เช่น 50.00';
    }

    if (p && p.tasks) {
        taskSelect._allTasks = p.tasks.map(t => ({
            id: t.id,
            name: t.name || '',
            actual: (t.actual !== undefined && t.actual !== null && t.actual !== '') ? parseFloat(t.actual) : 0
        }));
        if (countBadge) countBadge.textContent = `${p.tasks.length} รายการ`;
        taskSelect._allTasks.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.text = `${t.name} (ปัจจุบัน: ${t.actual.toFixed(2)}%)`;
            opt.dataset.actual = t.actual;
            opt.dataset.taskName = t.name;
            taskSelect.appendChild(opt);
        });
    } else {
        taskSelect._allTasks = [];
        if (countBadge) countBadge.textContent = '0 รายการ';
    }
});

// Mobile-compatible task search / filter (rebuilds <option> nodes so iOS Safari & Android Chrome filter properly)
window.filterEditorTasks = function (query) {
    const taskSelect = document.getElementById('editorTaskSelect');
    if (!taskSelect) return;
    const allTasks = Array.isArray(taskSelect._allTasks) ? taskSelect._allTasks : [];
    const q = (query || '').trim().toLowerCase();
    const prevVal = taskSelect.value;

    const matched = allTasks.filter(t => !q || t.name.toLowerCase().includes(q));
    taskSelect.innerHTML = '<option value="" disabled selected>-- เลือกแผนงานย่อย --</option>';

    matched.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.text = `${t.name} (ปัจจุบัน: ${t.actual.toFixed(2)}%)`;
        opt.dataset.actual = t.actual;
        opt.dataset.taskName = t.name;
        taskSelect.appendChild(opt);
    });

    // Auto-select if user searched and narrowed down to 1 exact/unique match (e.g. "cscs")
    if (q && matched.length === 1) {
        taskSelect.value = String(matched[0].id);
        taskSelect.dispatchEvent(new Event('change'));
    } else if (prevVal && matched.some(t => String(t.id) === String(prevVal))) {
        taskSelect.value = prevVal;
    }

    const countBadge = document.getElementById('editorTaskCountBadge');
    if (countBadge) {
        countBadge.textContent = q ? `พบ ${matched.length} รายการ` : `${allTasks.length} รายการ`;
    }
};

// Editor task selection handler to display current progress badge and comparison meter
document.getElementById('editorTaskSelect')?.addEventListener('change', function (e) {
    const selectedOpt = this.options[this.selectedIndex];
    const curAct = selectedOpt && selectedOpt.dataset.actual !== undefined ? parseFloat(selectedOpt.dataset.actual) : 0;
    const actualInput = document.getElementById('taskActualInput');
    const badge = document.getElementById('editorCurrentProgressBadge');
    const curValEl = document.getElementById('editorCurrentVal');
    const warn = document.getElementById('editorProgressWarn');
    const warnValEl = document.getElementById('editorWarnPrevVal');

    if (actualInput) {
        actualInput.dataset.currentActual = curAct;
        actualInput.placeholder = `ปัจจุบัน ${curAct.toFixed(2)}% (กรอก % ใหม่)`;
    }
    if (curValEl) curValEl.innerText = `${curAct.toFixed(2)}%`;
    if (badge) badge.style.display = 'inline-flex';

    window.updateProgressMeter();

    // Check if input already has a value and if it's less than current
    if (actualInput && actualInput.value !== '') {
        const inputVal = parseFloat(actualInput.value);
        if (!isNaN(inputVal) && inputVal < curAct) {
            if (warnValEl) warnValEl.innerText = `${curAct.toFixed(2)}%`;
            if (warn) warn.style.display = 'flex';
        } else {
            if (warn) warn.style.display = 'none';
        }
    } else {
        if (warn) warn.style.display = 'none';
    }
});

// Live comparison meter update function
window.updateProgressMeter = function () {
    const meterBox = document.getElementById('progressMeterBox');
    const oldText = document.getElementById('meterOldText');
    const newText = document.getElementById('meterNewText');
    const barOld = document.getElementById('meterBarOld');
    const barNew = document.getElementById('meterBarNew');
    const actualInput = document.getElementById('taskActualInput');
    if (!actualInput) return;

    const prevStr = actualInput.dataset.currentActual;
    const hasPrev = prevStr !== undefined && prevStr !== '';
    const prevVal = hasPrev ? parseFloat(prevStr) : null;
    const curVal = actualInput.value !== '' ? parseFloat(actualInput.value) : null;

    if (prevVal === null && curVal === null) {
        if (meterBox) meterBox.style.display = 'none';
        return;
    }

    if (meterBox) meterBox.style.display = 'block';
    const displayOld = prevVal !== null ? Math.min(100, Math.max(0, prevVal)) : 0;
    const displayNew = curVal !== null ? Math.min(100, Math.max(0, curVal)) : displayOld;

    if (oldText) oldText.textContent = `${displayOld.toFixed(2)}%`;
    if (newText) newText.textContent = curVal !== null ? `${displayNew.toFixed(2)}%` : '--';
    if (barOld) barOld.style.width = `${displayOld}%`;
    if (barNew) barNew.style.width = `${displayNew}%`;
};

// Quick progress increment buttons for mobile
window.addProgressActual = function (delta) {
    const actualInput = document.getElementById('taskActualInput');
    if (!actualInput) return;
    const prevStr = actualInput.dataset.currentActual;
    const baseline = actualInput.value !== ''
        ? parseFloat(actualInput.value)
        : (prevStr !== undefined && prevStr !== '' ? parseFloat(prevStr) : 0);
    const newVal = Math.min(100, Math.max(0, (isNaN(baseline) ? 0 : baseline) + delta));
    actualInput.value = newVal.toFixed(2);
    actualInput.dispatchEvent(new Event('input'));
};

window.setProgressActual = function (val) {
    const actualInput = document.getElementById('taskActualInput');
    if (!actualInput) return;
    actualInput.value = parseFloat(val).toFixed(2);
    actualInput.dispatchEvent(new Event('input'));
};

// Date presets for mobile
window.setEditorDatePreset = function (preset) {
    const dateInput = document.getElementById('reportDate');
    const btnToday = document.getElementById('btnDatePresetToday');
    const btnYesterday = document.getElementById('btnDatePresetYesterday');
    if (!dateInput) return;

    const now = new Date();
    if (preset === 'today') {
        dateInput.value = now.toLocaleDateString('en-CA');
        btnToday?.classList.add('active');
        btnYesterday?.classList.remove('active');
    } else if (preset === 'yesterday') {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        dateInput.value = y.toLocaleDateString('en-CA');
        btnToday?.classList.remove('active');
        btnYesterday?.classList.add('active');
    }
};

// Quick note appending for mobile
window.appendEditorNote = function (noteText) {
    const descArea = document.getElementById('editorTaskDesc') || document.querySelector('#editorForm textarea');
    if (!descArea) return;
    if (descArea.value && descArea.value.trim().length > 0) {
        descArea.value = descArea.value.trim() + '\n' + noteText;
    } else {
        descArea.value = noteText;
    }
    descArea.focus();
};

// Real-time listener for Editor Actual Progress Input
document.getElementById('taskActualInput')?.addEventListener('input', function (e) {
    const prevActStr = this.dataset.currentActual;
    const warn = document.getElementById('editorProgressWarn');
    const warnValEl = document.getElementById('editorWarnPrevVal');
    window.updateProgressMeter();

    if (prevActStr !== undefined && prevActStr !== '' && this.value !== '') {
        const prevAct = parseFloat(prevActStr);
        const curInput = parseFloat(this.value);
        if (!isNaN(prevAct) && !isNaN(curInput) && curInput < prevAct) {
            if (warnValEl) warnValEl.innerText = `${prevAct.toFixed(2)}%`;
            if (warn) warn.style.display = 'flex';
        } else {
            if (warn) warn.style.display = 'none';
        }
    } else {
        if (warn) warn.style.display = 'none';
    }
});

// Update weight hint and WBS table when admin project is selected
function renderAdminWbsTable(projectId) {
    const tbody = document.getElementById('adminWbsTableBody');
    if (!tbody) return;
    const p = projects.find(proj => String(proj.id) === String(projectId));
    if (!p || !p.tasks || p.tasks.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">ยังไม่มีแผนงานย่อย</td></tr>';
        return;
    }
    tbody.innerHTML = '';
    const sortedAdminTasks = [...p.tasks].sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
    sortedAdminTasks.forEach(t => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${escHtml(t.name)}</td>
            <td>${escHtml(typeof window.formatDateBE === 'function' ? window.formatDateBE(t.startDate) : (t.startDate || '-'))}</td>
            <td>${escHtml(typeof window.formatDateBE === 'function' ? window.formatDateBE(t.endDate) : (t.endDate || '-'))}</td>
            <td>${escHtml(t.weight)}%</td>
            <td>${escHtml(t.actual || 0)}%</td>
            <td style="display:flex; gap:5px;">
                <button class="btn btn-secondary" style="color:var(--primary-color); padding: 5px 10px;" onclick="editWbsTask(${Number(p.id) || `'${escHtml(p.id)}'`}, ${Number(t.id) || `'${escHtml(t.id)}'`})">
                    <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button class="btn btn-secondary" style="color:var(--danger-color); padding: 5px 10px;" onclick="deleteWbsTask(${Number(p.id) || `'${escHtml(p.id)}'`}, ${Number(t.id) || `'${escHtml(t.id)}'`})">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}
window.renderAdminWbsTable = renderAdminWbsTable;

window.editWbsTask = function (projectId, taskId) {
    const p = projects.find(proj => String(proj.id) === String(projectId));
    if (!p || !p.tasks) return;
    const t = p.tasks.find(tk => String(tk.id) === String(taskId));
    if (!t) return;

    const adminFormEl = document.getElementById('adminForm');
    if (adminFormEl) {
        adminFormEl.dataset.editingTaskId = String(t.id);
    }
    document.getElementById('taskNameInput').value = t.name || '';
    document.getElementById('taskDescInput').value = t.description || t.desc || '';
    document.getElementById('taskStartDate').value = t.startDate || '';
    document.getElementById('taskEndDate').value = t.endDate || '';
    document.getElementById('taskWeightInput').value = t.weight || '';

    const curAct = (t.actual !== undefined && t.actual !== null && t.actual !== '') ? parseFloat(t.actual) : 0;
    const adminInput = document.getElementById('taskActualAdminInput');
    adminInput.value = curAct;
    adminInput.dataset.currentActual = curAct;

    const badge = document.getElementById('adminCurrentProgressBadge');
    const valEl = document.getElementById('adminCurrentVal');
    if (valEl) valEl.innerText = `${curAct.toFixed(2)}%`;
    if (badge) badge.style.display = 'inline-flex';

    const warn = document.getElementById('adminProgressWarn');
    if (warn) warn.style.display = 'none';

    document.getElementById('adminForm').scrollIntoView({ behavior: 'smooth' });
};

window.deleteWbsTask = async function (projectId, taskId) {
    if (confirm('คุณต้องการลบแผนงานย่อยนี้ใช่หรือไม่? (ความก้าวหน้าของงานนี้จะถูกลบด้วย)')) {
        const p = projects.find(proj => String(proj.id) === String(projectId));
        if (p) {
            p.tasks = (p.tasks || []).filter(t => String(t.id) !== String(taskId));
            window.syncProjectStatusFromTasks(p, { promoteToActive: false });
            if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(p.id)) {
                window.currentProjectViewData.tasks = p.tasks;
                window.currentProjectViewData.status = p.status;
            }
            window._pctsLastLocalSave = { projectId: p.id, timestamp: Date.now() };
            const savedOk = await saveProjects(p.id);
            if (savedOk && window.PCTSConstructionManager && typeof window.PCTSConstructionManager.syncProjectToDashboard === 'function') {
                try {
                    await window.PCTSConstructionManager.syncProjectToDashboard(p, { isNew: false });
                } catch (dashErr) {
                    console.warn('Delete task dashboard sync warning:', dashErr);
                }
            }
            if (!savedOk) {
                alert(`ลบในหน้าจอแล้ว แต่บันทึกขึ้นฐานข้อมูลไม่สำเร็จ: ${window._pctsLastSaveError || ''}`);
            }
            renderAdminWbsTable(p.id);
            // Trigger change event to update weight hint
            const adminSel = document.getElementById('adminProjectSelect');
            if (adminSel) {
                adminSel.value = String(p.id);
                adminSel.dispatchEvent(new Event('change'));
            }
            const adminFormEl = document.getElementById('adminForm');
            if (adminFormEl && String(adminFormEl.dataset.editingTaskId || '') === String(taskId)) {
                adminFormEl.dataset.editingTaskId = '';
            }
            window.refreshActivePctsViews(p.id);
        }
    }
};

document.getElementById('adminProjectSelect')?.addEventListener('change', function (e) {
    const projectId = this.value;
    const p = projects.find(proj => String(proj.id) === String(projectId));
    const adminFormEl = document.getElementById('adminForm');
    if (adminFormEl) adminFormEl.dataset.editingTaskId = '';
    const hint = document.getElementById('weightHint');
    if (p && hint) {
        let total = 0;
        if (p.tasks) {
            total = p.tasks.reduce((sum, t) => sum + (parseFloat(t.weight) || 0), 0);
        }
        let remain = Math.max(0, 100 - total);
        hint.innerText = `(รวมแล้ว ${total.toFixed(2)}% เหลือ ${remain.toFixed(2)}%)`;
        hint.style.color = remain === 0 ? 'red' : 'var(--primary-color)';
    }

    // Reset admin badge & warning
    const adminInput = document.getElementById('taskActualAdminInput');
    if (adminInput) adminInput.dataset.currentActual = '';
    const badge = document.getElementById('adminCurrentProgressBadge');
    if (badge) badge.style.display = 'none';
    const warn = document.getElementById('adminProgressWarn');
    if (warn) warn.style.display = 'none';

    const datalist = document.getElementById('existingTasksList');
    if (datalist) {
        datalist.innerHTML = '';
        if (p && p.tasks) {
            p.tasks.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.name;
                datalist.appendChild(opt);
            });
        }
    }

    renderAdminWbsTable(projectId);
});

document.getElementById('taskNameInput')?.addEventListener('input', function (e) {
    const projectId = document.getElementById('adminProjectSelect').value;
    const p = projects.find(proj => String(proj.id) === String(projectId));
    const adminFormEl = document.getElementById('adminForm');
    const editingId = adminFormEl?.dataset?.editingTaskId || '';
    const adminInput = document.getElementById('taskActualAdminInput');
    const badge = document.getElementById('adminCurrentProgressBadge');
    const valEl = document.getElementById('adminCurrentVal');
    const warn = document.getElementById('adminProgressWarn');
    const warnValEl = document.getElementById('adminWarnPrevVal');

    if (p && p.tasks) {
        if (editingId) {
            return;
        }
        const typedName = (this.value || '').trim();
        const existingTask = p.tasks.find(t => (t.name || '').trim() === typedName);
        if (existingTask) {
            document.getElementById('taskDescInput').value = existingTask.description || existingTask.desc || '';
            document.getElementById('taskStartDate').value = existingTask.startDate || '';
            document.getElementById('taskEndDate').value = existingTask.endDate || '';
            document.getElementById('taskWeightInput').value = existingTask.weight || '';

            const curAct = (existingTask.actual !== undefined && existingTask.actual !== null && existingTask.actual !== '') ? parseFloat(existingTask.actual) : 0;
            if (adminInput) {
                adminInput.dataset.currentActual = curAct;
                if (adminInput.value === '') adminInput.value = curAct;
            }
            if (valEl) valEl.innerText = `${curAct.toFixed(2)}%`;
            if (badge) badge.style.display = 'inline-flex';

            if (adminInput && adminInput.value !== '') {
                const inVal = parseFloat(adminInput.value);
                if (!isNaN(inVal) && inVal < curAct) {
                    if (warnValEl) warnValEl.innerText = `${curAct.toFixed(2)}%`;
                    if (warn) warn.style.display = 'flex';
                } else {
                    if (warn) warn.style.display = 'none';
                }
            } else {
                if (warn) warn.style.display = 'none';
            }
            return;
        }
    }
    // If not matching an existing task
    if (adminInput) adminInput.dataset.currentActual = '';
    if (badge) badge.style.display = 'none';
    if (warn) warn.style.display = 'none';
});

// Real-time listener for Admin Actual Progress Input
document.getElementById('taskActualAdminInput')?.addEventListener('input', function (e) {
    const prevActStr = this.dataset.currentActual;
    const warn = document.getElementById('adminProgressWarn');
    const warnValEl = document.getElementById('adminWarnPrevVal');
    if (prevActStr !== undefined && prevActStr !== '' && this.value !== '') {
        const prevAct = parseFloat(prevActStr);
        const curInput = parseFloat(this.value);
        if (!isNaN(prevAct) && !isNaN(curInput) && curInput < prevAct) {
            if (warnValEl) warnValEl.innerText = `${prevAct.toFixed(2)}%`;
            if (warn) warn.style.display = 'flex';
        } else {
            if (warn) warn.style.display = 'none';
        }
    } else {
        if (warn) warn.style.display = 'none';
    }
});

// Admin Form (WBS Entry)
document.getElementById('adminForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const projectId = document.getElementById('adminProjectSelect').value;
    const taskName = (document.getElementById('taskNameInput').value || '').trim();
    const taskDesc = (document.getElementById('taskDescInput')?.value || '').trim();
    const startDate = document.getElementById('taskStartDate').value;
    const endDate = document.getElementById('taskEndDate').value;
    const weight = parseFloat(document.getElementById('taskWeightInput').value);
    const actualVal = document.getElementById('taskActualAdminInput').value;
    const actual = actualVal !== "" ? parseFloat(actualVal) : 0;

    if (!projectId || !taskName || !startDate || !endDate || isNaN(weight) || weight <= 0) {
        alert('กรุณากรอกข้อมูลให้ครบถ้วน (และระบุน้ำหนักงานมากกว่า 0%)');
        return;
    }

    if (new Date(endDate) < new Date(startDate)) {
        alert("ข้อผิดพลาด: วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น");
        return;
    }

    const p = projects.find(proj => String(proj.id) === String(projectId));
    if (!p) {
        alert('ไม่พบข้อมูลโครงการที่เลือกในระบบ');
        return;
    }

    const editingTaskId = this.dataset.editingTaskId || '';
    let existingTaskIndex = -1;
    if (editingTaskId && Array.isArray(p.tasks)) {
        existingTaskIndex = p.tasks.findIndex(t => String(t.id) === String(editingTaskId));
    }
    if (existingTaskIndex === -1 && Array.isArray(p.tasks)) {
        existingTaskIndex = p.tasks.findIndex(t => (t.name || '').trim() === taskName);
    }

    let currentTotal = 0;
    if (p.tasks) {
        currentTotal = p.tasks.reduce((sum, t, idx) => {
            // If editing, exclude the old weight of this task from the check
            if (idx === existingTaskIndex) return sum;
            return sum + (parseFloat(t.weight) || 0);
        }, 0);
    }

    if (currentTotal + weight > 100.01) {
        alert(`ข้อผิดพลาด: ค่าน้ำหนักรวมจะเกิน 100% (ปัจจุบัน ${currentTotal.toFixed(2)}%, ใส่เพิ่มได้อีก ${Math.max(0, 100 - currentTotal).toFixed(2)}%)`);
        return;
    }

    const isEditingTask = existingTaskIndex !== -1;
    if (isEditingTask) {
        // Check if new actual is less than previous actual
        const oldActual = (p.tasks[existingTaskIndex].actual !== undefined && p.tasks[existingTaskIndex].actual !== null && p.tasks[existingTaskIndex].actual !== "")
            ? parseFloat(p.tasks[existingTaskIndex].actual)
            : 0;
        if (actual < oldActual) {
            const confirmed = confirm(`⚠️ คำเตือน: เปอร์เซ็นต์ความก้าวหน้าน้อยกว่าเดิม!\n\nแผนงาน: "${taskName}"\nความก้าวหน้าปัจจุบัน: ${oldActual.toFixed(2)}%\nค่าใหม่ที่ระบุ: ${actual.toFixed(2)}%\n\nคุณแน่ใจหรือไม่ว่าต้องการปรับลด % ความก้าวหน้าลง?`);
            if (!confirmed) {
                return;
            }
        }

        // Update existing task
        p.tasks[existingTaskIndex].name = taskName;
        p.tasks[existingTaskIndex].description = taskDesc;
        p.tasks[existingTaskIndex].startDate = startDate;
        p.tasks[existingTaskIndex].endDate = endDate;
        p.tasks[existingTaskIndex].weight = weight;
        p.tasks[existingTaskIndex].actual = actual;
        p.tasks[existingTaskIndex].updatedAt = new Date().toISOString();
    } else {
        // Add new task
        if (!Array.isArray(p.tasks)) p.tasks = [];
        const newTaskId = p.tasks.length > 0 ? Math.max(...p.tasks.map(t => parseInt(t.id, 10) || 0)) + 1 : 1;
        p.tasks.push({
            id: newTaskId,
            name: taskName,
            description: taskDesc,
            startDate: startDate,
            endDate: endDate,
            weight: weight,
            actual: actual,
            updatedAt: new Date().toISOString()
        });
    }

    // Automatically synchronize project status from updated WBS sub-tasks BEFORE saving to Cloud
    window.syncProjectStatusFromTasks(p, { promoteToActive: actual > 0 });

    // Keep currentProjectViewData synchronized before saving so saveProjects never sees stale tasks or status
    if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(p.id)) {
        window.currentProjectViewData.tasks = p.tasks;
        window.currentProjectViewData.status = p.status;
    }

    const submitBtn = this.querySelector('button[type="submit"]');
    const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึกแผนงานย่อย...';
    }

    window._pctsLastLocalSave = { projectId: p.id, timestamp: Date.now() };
    const savedOk = await saveProjects(p.id);

    // Persist updated WBS progress & project status to PSCTM Dashboard Cloud immediately (critical for mobile sync)
    if (savedOk && window.PCTSConstructionManager && typeof window.PCTSConstructionManager.syncProjectToDashboard === 'function') {
        try {
            await window.PCTSConstructionManager.syncProjectToDashboard(p, { isNew: false });
        } catch (dashErr) {
            console.warn('Admin WBS dashboard sync warning:', dashErr);
        }
    }

    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origBtnHtml || '<i class="fa-solid fa-save"></i> บันทึกแผนงานย่อย';
    }

    if (!savedOk) {
        const errMsg = `บันทึกแผนงานย่อยขึ้นฐานข้อมูลไม่สำเร็จ: ${window._pctsLastSaveError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ต'}`;
        if (typeof Toastify === 'function') {
            Toastify({
                text: errMsg,
                duration: 5500,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px'
                },
                stopOnFocus: true
            }).showToast();
        } else {
            alert(errMsg);
        }
    } else {
        const okMsg = isEditingTask
            ? `แก้ไขข้อมูลแผนงานย่อย "${taskName}" (สถานะโครงการ: ${p.status}) เรียบร้อยแล้ว!`
            : `เพิ่มแผนงานย่อย "${taskName}" ให้โครงการ "${p.name}" (สถานะโครงการ: ${p.status}) เรียบร้อยแล้ว!`;
        if (typeof Toastify === 'function') {
            Toastify({
                text: okMsg,
                duration: 3500,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: 'linear-gradient(135deg, #10B981, #059669)',
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px'
                },
                stopOnFocus: true
            }).showToast();
        } else {
            alert(okMsg);
        }
    }

    window.refreshActivePctsViews(p.id);
    // Preserve selected project while clearing task inputs so user can add more tasks seamlessly
    this.dataset.editingTaskId = '';
    this.reset();
    const adminSel = document.getElementById('adminProjectSelect');
    if (adminSel) {
        adminSel.value = String(p.id);
        adminSel.dispatchEvent(new Event('change'));
    } else {
        renderAdminWbsTable(p.id);
    }

    const adminInput = document.getElementById('taskActualAdminInput');
    if (adminInput) adminInput.dataset.currentActual = '';
    const badge = document.getElementById('adminCurrentProgressBadge');
    if (badge) badge.style.display = 'none';
    const warn = document.getElementById('adminProgressWarn');
    if (warn) warn.style.display = 'none';
});

document.getElementById('adminForm')?.addEventListener('reset', function () {
    this.dataset.editingTaskId = '';
});

// Editor Form (Actual Progress Entry & Mobile Multi-Photo Watermark Engine)
document.getElementById('editorForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const projectId = document.getElementById('editorProjectSelect')?.value;
    const taskId = document.getElementById('editorTaskSelect')?.value;
    const actualVal = document.getElementById('taskActualInput')?.value;
    const reportDate = document.getElementById('reportDate')?.value;
    const desc = (document.getElementById('editorTaskDesc')?.value || document.querySelector('#editorForm textarea')?.value || '').trim();
    const fileInput = document.querySelector('#editorForm .file-input');
    const submitBtn = document.getElementById('btnEditorSubmit') || document.querySelector('#editorForm button[type="submit"]');

    if (!projectId) {
        alert("⚠️ กรุณาเลือกโครงการก่อสร้าง");
        document.getElementById('editorProjectSelect')?.focus();
        return;
    }
    if (!taskId) {
        alert("⚠️ กรุณาเลือกแผนงานย่อย (Task)");
        document.getElementById('editorTaskSelect')?.focus();
        return;
    }
    if (!reportDate) {
        alert("⚠️ กรุณาระบุวันที่รายงาน");
        document.getElementById('reportDate')?.focus();
        return;
    }

    const p = projects.find(proj => String(proj.id) === String(projectId));
    if (!p) {
        alert("⚠️ ไม่พบข้อมูลโครงการก่อสร้างที่เลือกในระบบ");
        return;
    }
    const t = p.tasks ? p.tasks.find(tk => String(tk.id) === String(taskId)) : null;
    if (!t) {
        alert("⚠️ ไม่พบข้อมูลแผนงานย่อย (Task) ที่เลือกในโครงการนี้");
        return;
    }

    // Check if new actual is less than current actual
    const prevActStr = document.getElementById('taskActualInput')?.dataset.currentActual;
    if (actualVal !== "" && prevActStr !== undefined && prevActStr !== "") {
        const prevAct = parseFloat(prevActStr);
        const newAct = parseFloat(actualVal);
        if (!isNaN(prevAct) && !isNaN(newAct) && newAct < prevAct) {
            const confirmed = confirm(`⚠️ คำเตือน: เปอร์เซ็นต์ความก้าวหน้าน้อยกว่าเดิม!\n\nแผนงาน: "${t.name}"\nความก้าวหน้าปัจจุบัน: ${prevAct.toFixed(2)}%\nค่าใหม่ที่ระบุ: ${newAct.toFixed(2)}%\n\nคุณแน่ใจหรือไม่ว่าต้องการปรับลด % ความก้าวหน้าลง?`);
            if (!confirmed) {
                return;
            }
        }
    }

    // Show loading state
    const originalBtnText = submitBtn ? submitBtn.innerHTML : '<i class="fa-solid fa-paper-plane"></i> บันทึกและส่งรายงานความก้าวหน้า';
    if (submitBtn) {
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึกรายงาน...';
        submitBtn.disabled = true;
    }

    try {
        const editorFormEl = this;
        const batchId = editorFormEl.dataset.pendingBatchId || (`edbatch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        const prevTaskActual = editorFormEl.dataset.pendingPrevActual !== undefined && editorFormEl.dataset.pendingPrevActual !== ''
            ? (parseFloat(editorFormEl.dataset.pendingPrevActual) || 0)
            : (parseFloat(t.actual) || 0);
        if (actualVal !== "") {
            t.actual = parseFloat(actualVal);
        }
        t.updatedAt = new Date().toISOString();

        if (!p.gallery) p.gallery = [];
        // If retrying a previously unsynced form batch, strip its prior pending gallery entries to prevent duplicates
        if (editorFormEl.dataset.pendingBatchId) {
            p.gallery = p.gallery.filter(g => !(g && typeof g.clientEntryId === 'string' && g.clientEntryId.startsWith(batchId)));
        }

        let queuedOfflinePhotoCount = 0;

        const processUpdate = async () => {
            p.gallery.sort((a, b) => new Date(b.date) - new Date(a.date));

            // Sync project status automatically from WBS sub-tasks (100% -> แล้วเสร็จ, <100% -> อยู่ระหว่างก่อสร้าง, >0% promotes pre-construction status)
            window.syncProjectStatusFromTasks(p, { promoteToActive: true });

            // Always cache locally (quota-safe) to prevent data loss under any network condition
            try {
                window.saveProjectsLocalCache(projects);
            } catch (lsErr) {
                console.warn('localStorage save warning:', lsErr);
            }

            // Keep currentProjectViewData synchronized and refresh detail view ONLY if active
            if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(p.id)) {
                window.currentProjectViewData.gallery = p.gallery;
                window.currentProjectViewData.tasks = p.tasks;
                window.currentProjectViewData.status = p.status;
                if (document.getElementById('project-detail-view')?.classList.contains('active') && typeof window.viewProjectDetails === 'function') {
                    window.viewProjectDetails(p.id);
                }
            }

            if (submitBtn) {
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังซิงค์ขึ้น Cloud...';
            }

            let cloudSavedOk = false;
            try {
                cloudSavedOk = await saveProjects(p.id);
            } catch (saveErr) {
                cloudSavedOk = false;
                console.warn('Cloud sync note in editor submit:', saveErr);
            }

            // Persist updated progress & status to PSCTM Dashboard Cloud so mobile & all devices see the same status immediately
            if (cloudSavedOk && window.PCTSConstructionManager && typeof window.PCTSConstructionManager.syncProjectToDashboard === 'function') {
                try {
                    await window.PCTSConstructionManager.syncProjectToDashboard(p, { isNew: false });
                } catch (dashErr) {
                    console.warn('Editor progress dashboard sync warning:', dashErr);
                }
            }

            window.refreshActivePctsViews(p.id);

            // แจ้งเตือนความสำเร็จด้วย Toastify สวยงาม ไม่ขัดจังหวะหน้าจอ (พร้อมรองรับโหมดคิวออฟไลน์ภาคสนามเต็มรูปแบบ)
            const cloudReason = window._pctsLastSaveError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ต';
            const isOfflineQueued = !cloudSavedOk && (
                navigator.onLine === false ||
                queuedOfflinePhotoCount > 0 ||
                /ออฟไลน์|เครือข่าย|เชื่อมต่อ|timeout|fetch|network|load failed/i.test(String(cloudReason))
            );
            const toastMsg = cloudSavedOk
                ? `✅ บันทึกรายงาน "${t.name}" (${(parseFloat(t.actual) || 0).toFixed(2)}%) เรียบร้อยแล้ว!`
                : (isOfflineQueued
                    ? `📦 บันทึกออฟไลน์เรียบร้อย${queuedOfflinePhotoCount > 0 ? ` (คิวรูปถ่าย ${queuedOfflinePhotoCount} ภาพ)` : ''} — จะอัปโหลดขึ้น Cloud อัตโนมัติเมื่อมีสัญญาณ`
                    : `⚠️ บันทึกในเครื่องแล้ว แต่ซิงค์ Cloud ไม่สำเร็จ: ${cloudReason}`);
            if (typeof Toastify === 'function') {
                Toastify({
                    text: toastMsg,
                    duration: cloudSavedOk ? 3500 : 6000,
                    close: true,
                    gravity: 'top',
                    position: 'right',
                    style: {
                        background: cloudSavedOk
                            ? 'linear-gradient(135deg, #10B981, #059669)'
                            : 'linear-gradient(135deg, #F59E0B, #D97706)',
                        borderRadius: '10px',
                        fontFamily: "'Prompt', 'Sarabun', sans-serif",
                        fontSize: '13px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                    }
                }).showToast();
            } else {
                alert(toastMsg);
            }
            addAppNotification(`🔔 มีการรายงานความก้าวหน้าโครงการ "${p.name}" แผนงาน "${t.name}" (Actual: ${t.actual}%)`, 'success', p.id);

            const curUserObj = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
            const repEmpId = document.getElementById('uploaderEmpId')?.value.trim() || curUserObj.employee_id || window.currentUserEmpId || '';
            const repName = document.getElementById('uploaderFullName')?.value.trim() || curUserObj.name || window.currentUserName || '';
            const repPos = document.getElementById('uploaderPosition')?.value.trim() || curUserObj.position || window.currentUserPosition || '';
            const todayPhotos = (p.gallery || [])
                .filter(g => g && g.date === reportDate && String(g.taskId) === String(t.id) && g.url && String(g.url).startsWith('http'))
                .slice(0, 12)
                .map((g, idx) => ({
                    id: `pcts_att_${Date.now()}_${idx}`,
                    url: g.url,
                    name: `ภาพหน้างาน_${t.name}_${idx + 1}.jpg`,
                    type: 'image/jpeg',
                    fileCategory: 'image'
                }));

            // Calculate latest overall weighted progress of the project
            let overallProgressPct = 0;
            if (Array.isArray(p.tasks) && p.tasks.length > 0) {
                let tw = 0, ta = 0;
                p.tasks.forEach(tk => {
                    const w = parseFloat(tk.weight) || 0;
                    tw += w;
                    ta += ((parseFloat(tk.actual) || 0) * w) / 100;
                });
                overallProgressPct = tw > 0 ? (ta / tw) * 100 : 0;
            }

            // Only sync side-effects (Employee Work & LINE) when Cloud save succeeded so failed/unauth writes don't fire cascading 401s
            if (cloudSavedOk) {
                // Auto-record work performance for the reporting employee in Employee Work Performance module
                if (window.EmployeeWork && typeof window.EmployeeWork.recordActivityFromSystem === 'function') {
                    window.EmployeeWork.recordActivityFromSystem({
                        source: 'progress_report',
                        projectId: p.id,
                        projectName: p.name,
                        workType: p.workType || '',
                        taskId: t.id,
                        taskName: t.name,
                        workDate: reportDate,
                        empId: repEmpId,
                        reporterName: repName,
                        reporterPosition: repPos,
                        email: curUserObj.email || window.currentUserEmail || '',
                        title: `ควบคุมและรายงานความก้าวหน้างาน ${p.name} (${t.name})`,
                        location: p.name,
                        description: `${desc ? desc + ' • ' : ''}ความก้าวหน้าสะสมแผนงาน "${t.name}": ${(parseFloat(t.actual) || 0).toFixed(2)}%${todayPhotos.length ? ` (แนบภาพถ่าย ${todayPhotos.length} ภาพ)` : ''}`,
                        attachments: todayPhotos
                    });
                }

                // Dispatch LINE notification for Construction Progress recording
                if (window.PEALineNotifier && typeof window.PEALineNotifier.notifyConstructionProgress === 'function') {
                    window.PEALineNotifier.notifyConstructionProgress({
                        kind: 'wbs_progress',
                        projectName: p.name,
                        workType: p.workType || (typeof window.inferProjectWorkType === 'function' ? window.inferProjectWorkType(p) : ''),
                        taskName: t.name,
                        prevTaskActual: prevTaskActual,
                        newTaskActual: parseFloat(t.actual) || 0,
                        overallProgress: overallProgressPct,
                        projectStatus: p.status,
                        description: desc,
                        photoCount: todayPhotos.length,
                        photoUrl: todayPhotos.length > 0 ? todayPhotos[0].url : '',
                        reporterName: repName,
                        empId: repEmpId,
                        workDate: reportDate
                    });
                }
            }

            if (!cloudSavedOk && !isOfflineQueued) {
                // Keep typed text, % progress, and queued photos intact on screen when rejected due to auth/permission so engineer can log in & retry
                editorFormEl.dataset.pendingBatchId = batchId;
                editorFormEl.dataset.pendingPrevActual = String(prevTaskActual);
                return;
            }
            if (!cloudSavedOk && isOfflineQueued && window.PCTSOfflineOutbox) {
                try { await window.PCTSOfflineOutbox.saveDirtyProject(p, 'บันทึกรายงานภาคสนามขณะออฟไลน์'); } catch (_) { }
            }

            editorFormEl.dataset.pendingBatchId = '';
            editorFormEl.dataset.pendingPrevActual = '';

            if (typeof window.clearPhotoQueue === 'function') {
                window.clearPhotoQueue();
            } else {
                const prevArea = document.getElementById('imagePreviewArea');
                if (prevArea) prevArea.innerHTML = '';
            }

            const lastProjectId = projectId;
            if (window.PCTSDraftManager && typeof window.PCTSDraftManager.clearEditorDraft === 'function') {
                window.PCTSDraftManager.clearEditorDraft(false);
            }
            document.getElementById('editorForm').reset();
            if (typeof window.syncUploaderIdentityFields === 'function') {
                window.syncUploaderIdentityFields(true);
            }
            if (typeof window.setEditorDatePreset === 'function') {
                window.setEditorDatePreset('today');
            }
            // Keep project selected and refresh task dropdown with updated % values
            const projSelAfter = document.getElementById('editorProjectSelect');
            if (projSelAfter && lastProjectId) {
                projSelAfter.value = lastProjectId;
                projSelAfter.dispatchEvent(new Event('change'));
            }

            const edInput = document.getElementById('taskActualInput');
            if (edInput) {
                edInput.dataset.currentActual = '';
                edInput.placeholder = 'เช่น 50.00';
            }
            const edBadge = document.getElementById('editorCurrentProgressBadge');
            if (edBadge) edBadge.style.display = 'none';
            const edWarn = document.getElementById('editorProgressWarn');
            if (edWarn) edWarn.style.display = 'none';
            const meterBox = document.getElementById('progressMeterBox');
            if (meterBox) meterBox.style.display = 'none';
        };

        // รองรับรูปภาพจากคิวบนมือถือ (window.mobileReportPhotos) และ fallback input file พร้อมตัดรูปซ้ำ (Deduplication)
        const rawPhotos = (window.mobileReportPhotos && window.mobileReportPhotos.length > 0)
            ? [...window.mobileReportPhotos]
            : (fileInput?.files && fileInput.files.length > 0 ? Array.from(fileInput.files).map(f => ({ file: f, dataUrl: '' })) : []);

        const photosToProcess = [];
        const seenPhotoKeys = new Set();
        for (const itm of rawPhotos) {
            const key = itm.fileKey || (itm.file ? `${itm.file.name}_${itm.file.size}_${itm.file.lastModified}` : (itm.dataUrl ? itm.dataUrl.slice(0, 100) : itm.id));
            if (key && !seenPhotoKeys.has(key)) {
                seenPhotoKeys.add(key);
                photosToProcess.push(itm);
            }
        }

        if (photosToProcess.length > 0) {
            // ดึงข้อมูลตัวตนผู้ตรวจงาน / ผู้อัปโหลดภาพ (รหัสพนักงาน, ชื่อ-นามสกุล, ตำแหน่ง)
            const curInfo = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
            const uploaderEmpId = document.getElementById('uploaderEmpId')?.value.trim() || curInfo.employee_id || window.currentUserEmpId || '';
            const uploaderName = document.getElementById('uploaderFullName')?.value.trim() || curInfo.name || window.currentUserName || 'ผู้ตรวจงาน กฟภ.';
            const uploaderPosition = document.getElementById('uploaderPosition')?.value.trim() || curInfo.position || window.currentUserPosition || 'วิศวกรควบคุมงาน';

            // ตรวจสอบการเปิดใช้งานลายน้ำ (ไม่ระบุ GPS)
            const isWatermarkEnabled = document.getElementById('enableGpsWatermark') ? document.getElementById('enableGpsWatermark').checked : true;

            // ตรวจสอบเซสชัน Cloud ล่วงหน้าเพื่อลดการส่ง Storage upload ที่จะติด 400/401 ซ้ำซ้อน
            const photoAuthCheck = (typeof window.ensureCloudAuthSession === 'function')
                ? await window.ensureCloudAuthSession()
                : { hasSession: true };
            let canUploadStorage = Boolean(photoAuthCheck.hasSession && window.db && window.db.storage);

            for (let photoIdx = 0; photoIdx < photosToProcess.length; photoIdx++) {
                const item = photosToProcess[photoIdx];
                if (submitBtn) {
                    submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> กำลังอัปโหลดรูปที่ ${photoIdx + 1}/${photosToProcess.length}...`;
                }
                try {
                    let sourceDataUrl = item.dataUrl;
                    if (!sourceDataUrl && item.file) {
                        sourceDataUrl = await new Promise((resolve) => {
                            const r = new FileReader();
                            r.onload = e => resolve(e.target?.result || '');
                            r.onerror = () => resolve('');
                            r.readAsDataURL(item.file);
                        });
                    }
                    if (!sourceDataUrl) continue;

                    // Load image into canvas
                    const img = await new Promise((resolve) => {
                        const im = new Image();
                        im.onload = () => resolve(im);
                        im.onerror = () => resolve(null);
                        im.src = sourceDataUrl;
                    });
                    if (!img) continue;

                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 900;
                    const MAX_HEIGHT = 900;
                    let width = img.width || 800;
                    let height = img.height || 600;
                    if (width > height) {
                        if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
                    } else {
                        if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
                    }
                    canvas.width = Math.round(width);
                    canvas.height = Math.round(height);
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                    // ประทับลายน้ำ กฟภ. วันที่ เวลา และ ข้อมูลผู้ตรวจงาน (ไม่ระบุ GPS เพื่อความยืดหยุ่น)
                    if (isWatermarkEnabled && typeof window.applyGpsWatermark === 'function') {
                        try {
                            await window.applyGpsWatermark(canvas, {
                                projectName: p.name,
                                taskName: t.name,
                                reportDate: reportDate,
                                empId: uploaderEmpId,
                                uploaderName: uploaderName,
                                uploaderPosition: uploaderPosition
                            });
                        } catch (wmErr) {
                            console.warn('[Watermark] Notice:', wmErr);
                        }
                    }

                    const fallbackDataUrl = canvas.toDataURL('image/jpeg', 0.65);
                    let finalPhotoUrl = fallbackDataUrl;
                    let queuedOfflinePhotoId = null;
                    const clientEntryId = `${batchId}_ph_${photoIdx}`;
                    const fileName = `${Date.now()}_${Math.floor(Math.random() * 1000)}.jpg`;
                    const folderDate = new Date().toISOString().split('T')[0];
                    const filePath = `${folderDate}/${fileName}`;

                    // อัปโหลดเข้า Supabase Storage (upsert: false ใช้ INSERT policy โดยตรง) พร้อม Timeout 12 วินาที หรือเก็บลงคิว IndexedDB เมื่อออฟไลน์
                    try {
                        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.65));
                        let uploadedPublicUrl = null;

                        if (blob && canUploadStorage && navigator.onLine !== false) {
                            const uploadPromise = (async () => {
                                try {
                                    const { error: uploadError } = await window.db.storage
                                        .from('project-images')
                                        .upload(filePath, blob, { contentType: 'image/jpeg', upsert: false });
                                    if (uploadError) {
                                        console.warn('[Storage] project-images upload warning:', uploadError.message || uploadError);
                                        if (/row-level security|unauthorized|jwt/i.test(String(uploadError.message || ''))) {
                                            canUploadStorage = false;
                                        }
                                        return null;
                                    }
                                    const { data: { publicUrl } } = window.db.storage
                                        .from('project-images')
                                        .getPublicUrl(filePath);
                                    return publicUrl;
                                } catch (_) {
                                    return null;
                                }
                            })();

                            const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(null), 12000));
                            uploadedPublicUrl = await Promise.race([uploadPromise, timeoutPromise]);
                        }

                        if (uploadedPublicUrl) {
                            finalPhotoUrl = uploadedPublicUrl;
                        } else if (blob && window.PCTSOfflineOutbox && typeof window.PCTSOfflineOutbox.enqueueOfflinePhoto === 'function') {
                            const outboxId = `offph_${Date.now()}_${photoIdx}_${Math.random().toString(36).slice(2, 6)}`;
                            const enqueued = await window.PCTSOfflineOutbox.enqueueOfflinePhoto({
                                id: outboxId,
                                projectId: p.id,
                                clientEntryId,
                                blob,
                                filePath,
                                projectName: p.name,
                                taskId: t.id,
                                taskName: t.name,
                                reportDate
                            });
                            if (enqueued) {
                                queuedOfflinePhotoId = outboxId;
                                queuedOfflinePhotoCount++;
                            }
                        }
                    } catch (stErr) {
                        console.warn('[Storage] Used fallback dataURL:', stErr);
                    }

                    const uploaderTag = ` [ผู้ตรวจ: ${uploaderName} | รหัส: ${uploaderEmpId} | ตำแหน่ง: ${uploaderPosition}]`;
                    const baseDesc = desc || `อัปเดตงาน: ${t.name}`;
                    const fullDesc = baseDesc.includes('รหัส:') ? baseDesc : (baseDesc + uploaderTag);

                    const galleryEntry = {
                        clientEntryId,
                        url: finalPhotoUrl,
                        date: reportDate,
                        desc: fullDesc,
                        taskId: t.id,
                        taskName: t.name,
                        uploaderEmpId: uploaderEmpId,
                        uploaderName: uploaderName,
                        uploaderPosition: uploaderPosition,
                        uploaderRole: window.currentRole || 'editor'
                    };
                    if (queuedOfflinePhotoId) {
                        galleryEntry.offlinePhotoId = queuedOfflinePhotoId;
                    }
                    p.gallery.push(galleryEntry);
                } catch (itemErr) {
                    console.error('Error processing photo item:', itemErr);
                }
            }

            await processUpdate();
        } else {
            const curInfo = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
            const uploaderEmpId = document.getElementById('uploaderEmpId')?.value.trim() || curInfo.employee_id || window.currentUserEmpId || '';
            const uploaderName = document.getElementById('uploaderFullName')?.value.trim() || curInfo.name || window.currentUserName || 'ผู้ตรวจงาน กฟภ.';
            const uploaderPosition = document.getElementById('uploaderPosition')?.value.trim() || curInfo.position || window.currentUserPosition || 'วิศวกรควบคุมงาน';

            if (desc || actualVal !== "") {
                const uploaderTag = ` [ผู้ตรวจ: ${uploaderName} | รหัส: ${uploaderEmpId} | ตำแหน่ง: ${uploaderPosition}]`;
                const baseDesc = desc || (actualVal !== "" ? `อัปเดตความก้าวหน้าเป็น ${actualVal}%` : `อัปเดตงาน: ${t.name}`);
                const fullDesc = baseDesc.includes('รหัส:') ? baseDesc : (baseDesc + uploaderTag);

                p.gallery.push({
                    clientEntryId: `${batchId}_note`,
                    url: null,
                    date: reportDate,
                    desc: fullDesc,
                    taskId: t.id,
                    taskName: t.name,
                    uploaderEmpId: uploaderEmpId,
                    uploaderName: uploaderName,
                    uploaderPosition: uploaderPosition,
                    uploaderRole: window.currentRole || 'editor'
                });
            }
            await processUpdate();
        }
    } catch (submitErr) {
        console.error('Error in editor form submit:', submitErr);
        alert('เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + (submitErr.message || submitErr));
    } finally {
        if (submitBtn) {
            submitBtn.innerHTML = originalBtnText;
            submitBtn.disabled = false;
        }
    }
});

// Quick action to jump directly to editor view for a project
window.openEditorForCurrentProject = function (projectId, taskId = null) {
    const projId = projectId || window.currentProjectViewData?.id;
    if (!projId) {
        alert('กรุณาเลือกโครงการก่อน');
        return;
    }

    // Switch to editor view
    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
    document.getElementById('editor-view')?.classList.add('active');

    // Synchronize uploader identity fields with current logged-in user
    if (typeof window.syncUploaderIdentityFields === 'function') {
        window.syncUploaderIdentityFields(true);
    }

    // Update active nav in sidebar
    document.querySelectorAll('.sidebar-nav li').forEach(li => {
        li.classList.toggle('active', li.getAttribute('data-target') === 'editor-view');
    });

    // Close mobile sidebar if open
    if (typeof window.toggleSidebar === 'function') {
        window.toggleSidebar(false);
    }

    // Pre-select project in editor
    const select = document.getElementById('editorProjectSelect');
    if (select) {
        select.value = projId;
        select.dispatchEvent(new Event('change'));

        // If taskId provided, select it after tasks populate
        if (taskId) {
            setTimeout(() => {
                const taskSelect = document.getElementById('editorTaskSelect');
                if (taskSelect) {
                    taskSelect.value = taskId;
                    taskSelect.dispatchEvent(new Event('change'));
                }
            }, 100);
        }
    }

    // Ensure date defaults to today
    if (typeof window.setEditorDatePreset === 'function') {
        window.setEditorDatePreset('today');
    }

    // Smooth scroll to form top
    document.getElementById('editor-view')?.scrollIntoView({ behavior: 'smooth' });
};

// --- Data Import ---
document.getElementById('importExcelInput')?.addEventListener('change', async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
        if (typeof window.ensureXLSX === 'function') {
            await window.ensureXLSX();
        }
    } catch (_) { }

    if (typeof XLSX === 'undefined') {
        alert('ไม่พบไลบรารี SheetJS กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
        return;
    }

    const reader = new FileReader();
    reader.onload = function (event) {
        try {
            const data = new Uint8Array(event.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const importedData = XLSX.utils.sheet_to_json(worksheet);

            if (importedData && importedData.length > 0) {
                const formattedProjects = importedData.map(row => {
                    let tasks = [];
                    let gallery = [];

                    try { if (row.tasks_json) tasks = JSON.parse(row.tasks_json); } catch (e) { }
                    try { if (row.gallery_json) gallery = JSON.parse(row.gallery_json); } catch (e) { }

                    // Allow both Thai and English column names
                    return {
                        id: row.id || row.ID || row['รหัส'] || (Math.floor(Math.random() * 1000000)),
                        name: row.name || row.Name || row['ชื่อโครงการ'] || 'ไม่ระบุชื่อ',
                        contractor: row.contractor || row.Contractor || row['ผู้รับเหมา'] || '',
                        supervisor: row.supervisor || row.Supervisor || row['ผู้ควบคุมงาน'] || '',
                        committee: row.committee || row.Committee || row['กรรมการตรวจรับ'] || '',
                        duration: row.duration || row.Duration || row['ระยะเวลา'] || '',
                        status: row.status || row.Status || row['สถานะ'] || 'อยู่ระหว่างก่อสร้าง',
                        tasks: tasks,
                        gallery: gallery
                    };
                });

                projects = formattedProjects;
                saveProjects();
                alert('นำเข้าข้อมูล Excel เรียบร้อยแล้ว ระบบจะโหลดหน้าจอใหม่');
                location.reload();
            } else {
                alert('ไม่พบข้อมูลในไฟล์ Excel หรือรูปแบบไม่ถูกต้อง');
            }
        } catch (err) {
            console.error(err);
            alert('เกิดข้อผิดพลาดในการอ่านไฟล์ Excel');
        }

        // Reset file input so same file can be selected again
        e.target.value = '';
    };
    reader.readAsArrayBuffer(file);
});

// Optimize Gantt Chart for printing by setting viewBox right before print
window.addEventListener('beforeprint', () => {
    const svg = document.querySelector('#ganttChart');
    if (svg) {
        const w = svg.getAttribute('width');
        const h = svg.getAttribute('height');
        if (w && h && !svg.getAttribute('viewBox')) {
            svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        }
    }
});

// --- Report Export Functions ---
window.downloadPDFReport = function () {
    if (typeof window.downloadSelectedReportPDF === 'function' && window.currentProjectViewData) {
        window.downloadSelectedReportPDF();
        return;
    }
    if (typeof window.openPrintModal === 'function') {
        window.openPrintModal();
    }
};

window.downloadExcelReport = async function () {
    try {
        if (typeof window.ensureXLSX === 'function') {
            await window.ensureXLSX();
        }
    } catch (_) { }

    if (typeof XLSX === 'undefined') {
        alert('กำลังโหลดไลบรารีสำหรับสร้าง Excel กรุณารอสักครู่');
        return;
    }

    const activeProjectName = document.getElementById('detailProjectTitle').innerText;
    // Find project by matching name exactly
    const p = projects.find(proj => activeProjectName === proj.name) || projects[0];

    if (!p) {
        alert("ไม่พบข้อมูลโครงการ");
        return;
    }

    const { plan, actual } = calculateProjectProgress(p);

    // Create Summary Data
    const summaryData = [
        { "A": "ชื่อโครงการ", "B": p.name },
        { "A": "ผู้รับเหมา", "B": p.contractor || "-" },
        { "A": "ผู้ควบคุมงาน", "B": p.supervisor || "-" },
        { "A": "แผนงานสะสม (%)", "B": plan + "%" },
        { "A": "ผลงานจริงสะสม (%)", "B": actual + "%" },
        { "A": "สถานะ", "B": p.status },
        { "A": "", "B": "" } // Blank row
    ];

    // Create Task Data
    const taskData = (p.tasks || []).map(t => ({
        "ชื่องาน (Task)": t.name,
        "วันที่เริ่ม": t.startDate,
        "วันที่สิ้นสุด": t.endDate,
        "น้ำหนัก (%)": t.weight,
        "ความก้าวหน้าจริง (%)": t.actual
    }));

    const wb = XLSX.utils.book_new();

    // Insert into worksheet
    const ws = XLSX.utils.json_to_sheet(summaryData, { skipHeader: true });
    XLSX.utils.sheet_add_json(ws, taskData, { origin: "A8" });

    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `${p.name}_WBS_Report.xlsx`);
};

// --- App Notifications System ---
let appNotifications = JSON.parse(localStorage.getItem('pcts_notifications')) || [];

// คลีนข้อมูลแจ้งเตือนที่ซ้ำซ้อนจากบั๊กเดิมออก เพื่อให้ระบบสะอาดขึ้นทันที
if (Array.isArray(appNotifications)) {
    const seenMsgs = new Set();
    appNotifications = appNotifications.filter(n => {
        if (!n || !n.msg) return false;
        const key = `${n.msg}_${n.read}`;
        if (seenMsgs.has(key)) return false;
        seenMsgs.add(key);
        return true;
    });
    localStorage.setItem('pcts_notifications', JSON.stringify(appNotifications));
}

function addAppNotification(msg, type = 'info', projectId = null) {
    if (!msg) return;
    // ป้องกันการแจ้งเตือนซ้ำ: หากมีข้อความเดียวกันที่ยังไม่ได้อ่านอยู่แล้ว ไม่ต้องเพิ่มซ้ำ
    const isDuplicate = appNotifications.some(n => !n.read && n.msg === msg);
    if (isDuplicate) return;

    appNotifications.unshift({ msg, type, projectId, date: new Date().toISOString(), read: false });
    if (appNotifications.length > 30) appNotifications.pop();
    localStorage.setItem('pcts_notifications', JSON.stringify(appNotifications));
    if (typeof renderAppNotifications === 'function') renderAppNotifications();
}
window.addAppNotification = addAppNotification;

window.renderAppNotifications = function () {
    const list = document.getElementById('notifList');
    const badge = document.getElementById('notifBadge');
    if (!list || !badge) return;

    list.innerHTML = '';
    let unreadCount = 0;

    if (appNotifications.length === 0) {
        list.innerHTML = '<div style="padding: 15px; text-align: center; color: #777;">ไม่มีการแจ้งเตือน</div>';
    } else {
        appNotifications.forEach((n, idx) => {
            if (!n.read) unreadCount++;
            const item = document.createElement('div');
            item.style.padding = '10px 15px';
            item.style.borderBottom = '1px solid var(--border-color)';
            item.style.fontSize = '13px';
            item.style.backgroundColor = n.read ? '#fff' : '#fef9e7';
            item.style.cursor = 'pointer';
            item.innerHTML = `
                <div style="color: ${n.type === 'danger' ? '#e74c3c' : '#27ae60'}">${escHtml(n.msg)}</div>
                <div style="font-size: 11px; color: #999; margin-top: 5px;">${escHtml(typeof window.formatDateTimeBE === 'function' ? window.formatDateTimeBE(n.date) : new Date(n.date).toLocaleString('th-TH'))}</div>
            `;
            item.onclick = (e) => {
                e.stopPropagation();
                if (!n.read) {
                    n.read = true;
                    localStorage.setItem('pcts_notifications', JSON.stringify(appNotifications));
                    renderAppNotifications();
                }
            };
            list.appendChild(item);
        });
    }

    if (unreadCount > 0) {
        badge.innerText = unreadCount > 99 ? '99+' : unreadCount;
        badge.style.display = 'block';
    } else {
        badge.style.display = 'none';
    }
}

window.toggleNotifications = function () {
    const dd = document.getElementById('notifDropdown');
    if (dd) dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
};

window.clearNotifications = function (e) {
    if (e) e.stopPropagation();
    appNotifications = [];
    localStorage.removeItem('pcts_notifications');
    renderAppNotifications();
};

document.addEventListener('click', (e) => {
    const wrapper = document.querySelector('.notification-wrapper');
    const dd = document.getElementById('notifDropdown');
    if (wrapper && dd && !wrapper.contains(e.target)) {
        dd.style.display = 'none';
    }
});

// --- Project Tabs ---
window.openProjectTab = function (evt, tabName) {
    if (tabName === 'tabTowerMatrix' && typeof window.isTransmissionLineProject === 'function' && !window.isTransmissionLineProject(window.currentProjectViewData)) {
        tabName = 'tabWBS';
        const wbsBtn = document.querySelector('.project-tabs .tablinks[onclick*="tabWBS"]');
        if (wbsBtn) evt = { currentTarget: wbsBtn };
    }
    let i, tabcontent, tablinks;

    // Hide all tab content
    tabcontent = document.getElementsByClassName("tabcontent");
    for (i = 0; i < tabcontent.length; i++) {
        tabcontent[i].style.display = "none";
        tabcontent[i].classList.remove("active");
    }

    // Remove active class from all tab links
    tablinks = document.getElementsByClassName("tablinks");
    for (i = 0; i < tablinks.length; i++) {
        tablinks[i].classList.remove("active");
    }

    // Show current tab, add active class to button
    const activeTab = document.getElementById(tabName);
    if (activeTab) {
        activeTab.style.display = "block";
        activeTab.classList.add("active");
    }

    if (evt && evt.currentTarget) {
        evt.currentTarget.classList.add("active");
    }

    // Lazy-mount tab content on first visit for the active project
    if (typeof window._mountProjectDetailTab === 'function' && tabName !== 'tabWBS') {
        window._mountProjectDetailTab(tabName);
    }

    if (tabName === 'tabSCurve' && window.sChart) {
        requestAnimationFrame(() => { try { window.sChart.resize(); } catch (_) { } });
    }
    if (tabName === 'tabDisbursement' && window.disbChartInstance) {
        requestAnimationFrame(() => { try { window.disbChartInstance.resize(); } catch (_) { } });
    }

    // Fix FullCalendar and Chart rendering issues when tab becomes visible
    if (tabName === 'tabCalendar') {
        setTimeout(() => {
            if (typeof window.refreshProjectCalendar === 'function') {
                window.refreshProjectCalendar(window.currentProjectViewData);
            } else if (window.peaCalendar) {
                window.peaCalendar.refetchEvents();
                window.peaCalendar.updateSize();
            }
        }, 50);
    }

    if (tabName === 'tabGantt') {
        const refreshGantt = () => {
            if (!window.currentGantt && typeof window._mountProjectDetailTab === 'function') {
                window._detailMountedTabs?.delete('tabGantt');
                window._mountProjectDetailTab('tabGantt');
            }
            if (window.currentGantt) {
                changeGanttMode('Month');
                window.currentGantt.render();
            }
        };
        if (typeof Gantt === 'undefined' && typeof window.ensureGantt === 'function') {
            window.ensureGantt().then(() => setTimeout(refreshGantt, 50)).catch(() => { });
        } else {
            setTimeout(refreshGantt, 50);
        }
    }

    if (tabName === 'tabMap') {
        setTimeout(() => {
            if (typeof window.renderProjectDetailMap === 'function') {
                window.renderProjectDetailMap(window.currentProjectViewData);
            }
        }, 40);
    }
};

// --- User Manual Lazy Loader, Tabs & A4 Document Engine ---
window.currentManualTab = 'mCoverPage';
window._pctsManualLoadPromise = null;

window.ensureManualLoaded = function () {
    const mount = document.getElementById('manualLazyMount');
    if (!mount || mount.getAttribute('data-loaded') === 'true') {
        return Promise.resolve(true);
    }
    if (window._pctsManualLoadPromise) {
        return window._pctsManualLoadPromise;
    }

    // 1. Lazy-load dedicated manual.css stylesheet once
    const cssPromise = new Promise((resolve) => {
        if (document.getElementById('pctsManualStylesheet')) {
            resolve();
            return;
        }
        const link = document.createElement('link');
        link.id = 'pctsManualStylesheet';
        link.rel = 'stylesheet';
        link.href = 'manual.css?v=3';
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
    });

    // 2. Lazy-load manual-content.html once
    const htmlPromise = fetch('manual-content.html?v=4', { cache: 'no-cache' })
        .then((res) => {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.text();
        })
        .then((html) => {
            mount.innerHTML = html;
            mount.setAttribute('data-loaded', 'true');
            return true;
        })
        .catch((err) => {
            console.error('[Manual] Lazy load error:', err);
            window._pctsManualLoadPromise = null;
            mount.innerHTML = `
                <div class="card" style="padding: 36px 24px; text-align: center; color: var(--text-secondary);">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 28px; color: #f59e0b; margin-bottom: 10px;"></i>
                    <div style="font-weight: 600; margin-bottom: 8px;">ไม่สามารถโหลดคู่มือการใช้งานได้ชั่วคราว</div>
                    <button type="button" class="btn btn-primary" onclick="window.ensureManualLoaded()">ลองโหลดใหม่อีกครั้ง</button>
                </div>
            `;
            return false;
        });

    window._pctsManualLoadPromise = Promise.all([cssPromise, htmlPromise]).then(([, ok]) => ok);
    return window._pctsManualLoadPromise;
};

window.openManualTab = async function (evt, tabId) {
    await window.ensureManualLoaded();
    const tabs = document.querySelectorAll('.manual-tabcontent');
    const btns = document.querySelectorAll('.manual-nav-btn');
    btns.forEach(b => b.classList.remove('active'));

    if (tabId === 'all') {
        tabs.forEach(t => t.style.display = 'block');
        if (evt && evt.currentTarget) {
            evt.currentTarget.classList.add('active');
        } else {
            const allBtn = Array.from(btns).find(b => b.getAttribute('onclick') && b.getAttribute('onclick').includes("'all'"));
            if (allBtn) allBtn.classList.add('active');
        }
        window.currentManualTab = 'all';
    } else {
        tabs.forEach(t => t.style.display = 'none');
        const target = document.getElementById(tabId);
        if (target) {
            target.style.display = 'block';
            target.scrollTop = 0;
        }
        if (evt && evt.currentTarget) {
            evt.currentTarget.classList.add('active');
        } else {
            const matchBtn = Array.from(btns).find(b => b.getAttribute('onclick') && b.getAttribute('onclick').includes(tabId));
            if (matchBtn) matchBtn.classList.add('active');
        }
        window.currentManualTab = tabId;
    }

    // Auto scroll view smoothly to top of manual content
    const manualView = document.getElementById('manual-view');
    if (manualView) {
        const topPos = manualView.getBoundingClientRect().top + window.pageYOffset - 60;
        window.scrollTo({ top: Math.max(0, topPos), behavior: 'smooth' });
    }
};

window.buildManualPrintDocument = async function (mode = 'all') {
    await window.ensureManualLoaded();
    const tabs = Array.from(document.querySelectorAll('#manualLazyMount .manual-tabcontent'));
    if (tabs.length === 0) return null;

    let selectedTabs = [];
    let scopeTitle = 'คู่มือการใช้งานฉบับสมบูรณ์ (หน้าปก + บทที่ 1–6)';
    if (mode === 'current') {
        let activeTab = null;
        if (window.currentManualTab && window.currentManualTab !== 'all') {
            activeTab = document.getElementById(window.currentManualTab);
        } else {
            activeTab = tabs.find(t => t.style.display !== 'none') || tabs[0];
        }
        if (window.currentManualTab === 'all') {
            selectedTabs = tabs.slice();
        } else if (activeTab) {
            selectedTabs = [activeTab];
            const h2 = activeTab.querySelector('h2, h1');
            if (h2 && h2.textContent.trim()) scopeTitle = h2.textContent.trim();
        }
    } else {
        selectedTabs = tabs.slice();
    }

    const bodyBlocksHtml = selectedTabs.map((tabEl, idx) => {
        const clone = tabEl.cloneNode(true);
        clone.style.display = clone.classList.contains('manual-cover-page') ? 'flex' : 'block';
        if (idx === selectedTabs.length - 1) {
            clone.classList.add('manual-print-last');
        } else {
            clone.classList.remove('manual-print-last');
        }
        return clone.outerHTML;
    }).join('\n');

    const baseHref = window.location.href.replace(/[^/]*([?#].*)?$/, '');
    const verTag = window.PCTS_APP_VERSION || 'v8.33';
    const fullDocHtml = `<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <base href="${escHtml(baseHref)}">
    <title>คู่มือการใช้งานระบบ PCTS (${escHtml(verTag)}) - ${escHtml(scopeTitle)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700;800&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="stylesheet" href="manual.css?v=3">
    <style>
        @page {
            size: A4 portrait;
            margin: 11mm 13mm 13mm 13mm;
        }
        :root {
            --pea-purple: #742C81;
            --pea-purple-dark: #531B5E;
            --pea-gold: #F39C12;
            --text-primary: #0f172a;
            --text-secondary: #475569;
            --border-color: #cbd5e1;
        }
        * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
        body {
            margin: 0;
            font-family: 'Sarabun', 'Prompt', sans-serif;
            background: #e2e8f0;
            color: #0f172a;
            line-height: 1.55;
        }
        .print-action-bar {
            position: fixed;
            top: 0; left: 0; right: 0;
            background: linear-gradient(135deg, #742C81 0%, #531B5E 100%);
            color: #ffffff;
            padding: 10px 22px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 14px;
            z-index: 9999;
            box-shadow: 0 4px 16px rgba(15, 23, 42, 0.24);
        }
        .print-action-bar strong {
            font-family: 'Prompt', sans-serif;
            font-size: 14px;
        }
        .print-action-bar button {
            border: none;
            border-radius: 7px;
            padding: 7px 15px;
            font-family: 'Prompt', sans-serif;
            font-size: 12.5px;
            font-weight: 600;
            cursor: pointer;
            margin-left: 8px;
        }
        .manual-standalone-wrap {
            max-width: 820px;
            margin: 68px auto 32px auto;
            padding: 0 12px;
        }
        .manual-standalone-wrap .manual-tabcontent {
            background: #ffffff;
            border-radius: 10px;
            box-shadow: 0 8px 26px rgba(15, 23, 42, 0.12);
            margin-bottom: 22px;
            padding: 26px 28px;
        }
        .manual-standalone-wrap .user-role-badge {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 3px 9px;
            border-radius: 999px;
            font-size: 10.5px;
            font-weight: 700;
            white-space: nowrap;
        }
        .manual-standalone-wrap .role-badge-viewer { background: #e0f2fe; color: #0369a1; }
        .manual-standalone-wrap .role-badge-editor { background: #fef3c7; color: #92400e; }
        .manual-standalone-wrap .role-badge-admin { background: #f3e8ff; color: #6b21a8; }
        .manual-standalone-wrap code {
            background: #f1f5f9;
            color: #6b21a8;
            padding: 1px 5px;
            border-radius: 4px;
            font-size: 0.92em;
        }
        @media print {
            .print-action-bar { display: none !important; }
            body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
            .manual-standalone-wrap {
                max-width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
            }
            .manual-standalone-wrap .manual-tabcontent {
                border-radius: 0 !important;
                box-shadow: none !important;
                margin-bottom: 0 !important;
            }
        }
    </style>
</head>
<body class="manual-printing-a4">
    <div class="print-action-bar">
        <div>
            <strong><i class="fa-solid fa-book-open"></i> คู่มือการใช้งานระบบ PCTS (${escHtml(verTag)})</strong>
            <span style="font-size:12px;opacity:0.9;margin-left:8px;">${escHtml(scopeTitle)}</span>
        </div>
        <div>
            <button style="background:#f59e0b;color:#1e1e2d;" onclick="window.print()"><i class="fa-solid fa-print"></i> พิมพ์ (Print)</button>
            <button style="background:rgba(255,255,255,0.2);color:#fff;border:1px solid rgba(255,255,255,0.35);" onclick="window.close()"><i class="fa-solid fa-xmark"></i> ปิดหน้าต่าง</button>
        </div>
    </div>
    <div class="manual-standalone-wrap manual-a4-container">
        ${bodyBlocksHtml}
    </div>
    <script>
        (function() {
            var imgs = Array.prototype.slice.call(document.images || []);
            var waitImgs = Promise.all(imgs.map(function(im) {
                if (im.complete && im.naturalWidth > 0) return Promise.resolve();
                return new Promise(function(res) { im.onload = res; im.onerror = res; setTimeout(res, 3500); });
            }));
            var waitFonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
            Promise.all([waitImgs, waitFonts]).then(function() {
                setTimeout(function() { window.print(); }, 300);
            });
        })();
    <\/script>
</body>
</html>`;

    return { scopeTitle, chapterCount: selectedTabs.length, fullDocHtml };
};

window.printManualA4 = async function (mode = 'all') {
    // Open popup synchronously on user click gesture so browser does not block it
    let printWin = null;
    try { printWin = window.open('', '_blank', 'width=980,height=880'); } catch (_) { printWin = null; }

    const docObj = await window.buildManualPrintDocument(mode);
    if (!docObj || !docObj.fullDocHtml) {
        if (printWin && !printWin.closed) try { printWin.close(); } catch (_) { }
        alert('ไม่สามารถโหลดคู่มือสำหรับพิมพ์ได้ กรุณาลองใหม่อีกครั้ง');
        return;
    }

    if (typeof window.openPctsPrintDocument === 'function') {
        window.openPctsPrintDocument(docObj.fullDocHtml, `คู่มือการใช้งาน PCTS — ${docObj.scopeTitle}`, printWin);
    } else if (printWin && !printWin.closed) {
        printWin.document.open();
        printWin.document.write(docObj.fullDocHtml);
        printWin.document.close();
        printWin.focus();
    }
};

// --- Admin Tabs ---
window.openAdminTab = function (evt, tabName) {
    // 1. Guard check: only Admin can access
    if (window.authenticatedRole !== 'admin') {
        alert('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเข้าถึงส่วนนี้ได้');
        return;
    }

    // 2. Ensure admin-view section is displayed
    const adminView = document.getElementById('admin-view');
    if (adminView && !adminView.classList.contains('active')) {
        document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
        adminView.classList.add('active');
    }

    let i, tabcontent, tablinks;

    // 3. Hide all tab content
    tabcontent = document.getElementsByClassName("admin-tabcontent");
    for (i = 0; i < tabcontent.length; i++) {
        tabcontent[i].style.display = "none";
    }

    // 4. Remove active class from all admin tab links inside admin-view
    tablinks = document.getElementsByClassName("admin-tablinks");
    for (i = 0; i < tablinks.length; i++) {
        tablinks[i].classList.remove("active");
    }

    // 5. Show current tab, add active class to button
    const activeTab = document.getElementById(tabName);
    if (activeTab) {
        activeTab.style.display = "flex";
        activeTab.style.flexDirection = "column";
        activeTab.style.flex = "1";
        activeTab.style.overflow = (tabName === 'adminTabUser' || tabName === 'adminTabWBS') ? "auto" : "hidden";
    }

    if (evt && evt.currentTarget) {
        evt.currentTarget.classList.add("active");
    } else {
        const matchingBtn = document.querySelector(`.admin-tablinks[onclick*="${tabName}"]`);
        if (matchingBtn) matchingBtn.classList.add("active");
    }

    // 6. Synchronize active state for Admin items in left sidebar
    document.querySelectorAll('.sidebar-nav li[data-target="admin-view"]').forEach(li => {
        if (li.getAttribute('data-admin-tab') === tabName) {
            li.classList.add('active');
        } else {
            li.classList.remove('active');
        }
    });

    // Update page header title according to the active tab
    const adminPageTitle = document.getElementById('adminPageTitle');
    if (adminPageTitle) {
        if (tabName === 'adminTabProject') {
            adminPageTitle.textContent = 'จัดการโครงการ (Admin)';
        } else if (tabName === 'adminTabWBS') {
            adminPageTitle.textContent = 'เพิ่ม/แก้ไขแผนงานย่อย (Admin)';
        } else if (tabName === 'adminTabUser') {
            adminPageTitle.textContent = 'จัดการสิทธิ์ผู้ใช้งาน (Admin)';
        }
    }

    // 7. Load or refresh data specific to the active tab
    if (tabName === 'adminTabUser') {
        if (typeof window.loadAdminUsers === 'function') {
            window.loadAdminUsers();
        }
    } else if (tabName === 'adminTabWBS') {
        const adminSelect = document.getElementById('adminProjectSelect');
        if (adminSelect && adminSelect.value) {
            adminSelect.dispatchEvent(new Event('change'));
        }
    }
};

// Call on load
document.addEventListener('DOMContentLoaded', () => {
    renderAppNotifications();

    // Load Settings
    const savedKey = localStorage.getItem('geminiApiKey');
    if (savedKey && document.getElementById('geminiApiKey')) {
        document.getElementById('geminiApiKey').value = savedKey;
    }

    let savedModel = localStorage.getItem('geminiModel');
    if (!savedModel || ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.6-flash'].includes(savedModel)) {
        savedModel = 'gemini-3-flash-preview';
        localStorage.setItem('geminiModel', 'gemini-3-flash-preview');
    }
    if (document.getElementById('geminiModelSelect')) {
        document.getElementById('geminiModelSelect').value = savedModel;
    }
});

// --- Settings ---
// --- AI Analysis Logic ---
window.aiBase64Image = null;

const aiImageInput = document.getElementById('aiImageInput');
if (aiImageInput) {
    aiImageInput.addEventListener('change', function (e) {
        const file = e.target.files[0];
        if (!file) {
            window.aiBase64Image = null;
            document.getElementById('btnAnalyzeAI').style.display = 'none';
            document.getElementById('aiImagePreview').innerHTML = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = function (event) {
            window.aiBase64Image = event.target.result;
            document.getElementById('aiImagePreview').innerHTML = `<img src="${window.aiBase64Image}" style="max-width:100%; max-height:300px; border-radius:8px; margin-top:15px; display:block;">`;
            document.getElementById('btnAnalyzeAI').style.display = 'block';
        };
        reader.readAsDataURL(file);
    });
}

window.analyzeImageWithAI = async function () {
    if (!window.aiBase64Image) {
        alert('กรุณาอัปโหลดรูปภาพก่อน');
        return;
    }

    const projectId = document.getElementById('editorProjectSelect').value;
    if (!projectId) {
        alert('กรุณาเลือกโครงการในหน้ารายงานความก้าวหน้า (Editor) ก่อนใช้ AI ประเมิน');
        document.getElementById('aiModal').style.display = 'none';
        return;
    }

    document.getElementById('aiLoading').style.display = 'block';
    document.getElementById('btnAnalyzeAI').disabled = true;

    try {
        const base64Data = window.aiBase64Image.split(',')[1];
        const mimeType = window.aiBase64Image.split(';')[0].split(':')[1];

        let modelName = localStorage.getItem('geminiModel') || 'gemini-3-flash-preview';
        if (!modelName || ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.6-flash'].includes(modelName)) {
            modelName = 'gemini-3-flash-preview';
            localStorage.setItem('geminiModel', 'gemini-3-flash-preview');
        }

        const payload = {
            model: modelName,
            contents: [{
                parts: [
                    {
                        text: `นี่คือภาพหน้างานก่อสร้างสถานีไฟฟ้าย่อย (PEA Substation)
กรุณาวิเคราะห์ภาพนี้และประเมินเปอร์เซ็นต์ความก้าวหน้าของงาน (เฉพาะงานที่เห็นในภาพเทียบกับความสมบูรณ์ของงานนั้นๆ) 
และอธิบายว่ากำลังทำอะไรอยู่ มีปัญหาอะไรที่สังเกตเห็นหรือไม่

ให้ตอบกลับมาเป็น JSON format ตามโครงสร้างนี้เท่านั้น (ห้ามใส่ Markdown หรือตัวอักษรอื่น):
{
  "percent": number,
  "details": "string"
}`
                    },
                    {
                        inline_data: {
                            mime_type: mimeType,
                            data: base64Data
                        }
                    }
                ]
            }]
        };

        const { data, error } = await db.functions.invoke('gemini-proxy', {
            body: payload
        });

        if (error) {
            let errMsg = error.message;
            if (error.context && typeof error.context.json === 'function') {
                try {
                    const errData = await error.context.json();
                    if (errData && errData.error) errMsg = errData.error;
                } catch (_) { }
            }
            throw new Error(errMsg);
        }
        if (data && data.error) throw new Error(data.error);

        let aiText = data.candidates[0].content.parts[0].text;

        // Clean up markdown block if API returned it
        aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim();

        const result = JSON.parse(aiText);

        // Populate the editor form
        if (result.percent) {
            document.getElementById('taskActualInput').value = result.percent;
        }
        if (result.details) {
            document.querySelector('#editorForm textarea').value = result.details;
        }

        // Transfer the file to the editor form so it saves properly
        const editorFileInput = document.querySelector('#editorForm input[type="file"]');
        const aiFileInput = document.getElementById('aiImageInput');
        if (editorFileInput && aiFileInput && aiFileInput.files.length > 0) {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(aiFileInput.files[0]);
            editorFileInput.files = dataTransfer.files;

            // Trigger change event to show preview in editor
            const event = new Event('change', { bubbles: true });
            editorFileInput.dispatchEvent(event);
        }

        alert('AI ประเมินผลสำเร็จ! ตรวจสอบข้อมูลในแบบฟอร์มและกด "ส่งรายงาน" เพื่อยืนยัน');
        document.getElementById('aiModal').style.display = 'none';

    } catch (error) {
        console.error("AI Analysis Error:", error);
        alert('เกิดข้อผิดพลาดในการวิเคราะห์ (ตรวจสอบ API Key หรืออินเทอร์เน็ต): ' + error.message);
    } finally {
        document.getElementById('aiLoading').style.display = 'none';
        document.getElementById('btnAnalyzeAI').disabled = false;
    }
};

// --- Home Navigation ---
window.goHome = function () {
    const target = window.lastViewBeforeDetail || 'dashboard-view';
    document.querySelectorAll('.view-section').forEach(section => {
        section.classList.remove('active');
    });
    const targetEl = document.getElementById(target);
    if (targetEl) {
        targetEl.classList.add('active');
    } else {
        document.getElementById('dashboard-view')?.classList.add('active');
    }
    document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(nav => nav.classList.remove('active'));
    document.querySelectorAll(`[data-target="${target}"]`).forEach(el => el.classList.add('active'));
    if (target === 'dashboard-view' && typeof window.switchProjectView === 'function') {
        window.switchProjectView(window.currentProjectViewMode || 'cards');
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const mainContent = document.querySelector('.main-content');
    if (mainContent) mainContent.scrollTop = 0;
};

// [Modularized] Project Print & PDF Report Engine extracted to pdf-report.js


// [Modularized] Disbursement (092 & Plan) extracted to disbursement.js
// [Modularized] AI Chatbox Assistant extracted to ai-chat.js

window.openImageModal = function (url, caption = '') {
    const modal = document.getElementById('imageViewerModal');
    if (!modal || !url) return;

    const imgEl = document.getElementById('imageViewerSrc');
    if (imgEl) imgEl.src = url;

    const capEl = document.getElementById('imageViewerCaption');
    if (capEl) {
        if (caption) {
            capEl.textContent = String(caption);
            capEl.style.display = 'block';
        } else {
            capEl.style.display = 'none';
            capEl.textContent = '';
        }
    }
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
};

window.closeImageModal = function () {
    const modal = document.getElementById('imageViewerModal');
    if (modal) {
        modal.style.display = 'none';
        const imgEl = document.getElementById('imageViewerSrc');
        if (imgEl) imgEl.src = '';
        const capEl = document.getElementById('imageViewerCaption');
        if (capEl) {
            capEl.style.display = 'none';
            capEl.innerHTML = '';
        }
    }
    document.body.style.overflow = '';
};

// Global escape key listener to close image modal
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.key === 'Esc') {
        const modal = document.getElementById('imageViewerModal');
        if (modal && modal.style.display !== 'none') {
            window.closeImageModal();
        }
    }
});

window.getStatusBadgeClass = function (status) {
    if (status === 'แล้วเสร็จ') return 'status-completed';
    if (status === 'อยู่ระหว่างจัดจ้าง') return 'status-procurement';
    if (status === 'อยู่ระหว่างออกแบบประมาณการ') return 'status-design';
    if (status === 'อยู่ระหว่างรองบประมาณ') return 'status-budget';
    return 'status-active';
};

// [Modularized] Work Operations & Photo Report extracted to work-report.js
// [Modularized] Mobile Bottom Navigation & Profile Controller extracted to mobile-nav.js

// ==============================================================================
// Global Anti-Autofill Shield for ALL static & dynamic Search Inputs (v8.39)
// Blocks browser Password Managers from injecting saved email into search boxes
// ==============================================================================
(function initGlobalSearchAutofillShield() {
    const AUTH_IDS = new Set(['loginEmail', 'forgotEmail', 'regEmail', 'permModalEmail']);
    const isLikelyEmail = (val) => {
        const v = String(val || '').trim().toLowerCase();
        if (!v) return false;
        const userEmail = String(window.currentUserEmail || window.currentUser?.email || '').trim().toLowerCase();
        return (!!userEmail && v === userEmail) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    };
    const isSearchBox = (el) => {
        if (!el || el.tagName !== 'INPUT') return false;
        if (AUTH_IDS.has(el.id)) return false;
        const t = (el.type || 'text').toLowerCase();
        if (t === 'search') return true;
        if (t !== 'text') return false;
        const idCls = `${el.id || ''} ${el.className || ''} ${el.placeholder || ''}`.toLowerCase();
        return idCls.includes('search') || idCls.includes('ค้นหา');
    };
    const protectEl = (el) => {
        if (!isSearchBox(el) || el.dataset.pctsGlobalShield === '1') return;
        el.dataset.pctsGlobalShield = '1';
        el.setAttribute('autocomplete', 'off');
        el.setAttribute('data-lpignore', 'true');
        el.setAttribute('data-1p-ignore', 'true');
        el.setAttribute('data-form-type', 'other');
        const markTyped = () => { el.dataset.userTyped = '1'; };
        el.addEventListener('keydown', markTyped, true);
        el.addEventListener('paste', markTyped, true);
        el.addEventListener('input', (e) => {
            if (el.dataset.userTyped !== '1' && isLikelyEmail(el.value)) {
                e.stopImmediatePropagation();
                el.value = '';
                if (el.id === 'towerSearchInput') window.currentTowerSearch = '';
            }
        }, true);
        if (el.dataset.userTyped !== '1' && isLikelyEmail(el.value)) {
            el.value = '';
        }
    };
    const sweepAll = () => {
        document.querySelectorAll('input[type="search"], input[type="text"]').forEach(el => {
            protectEl(el);
            if (isSearchBox(el) && el.dataset.userTyped !== '1' && isLikelyEmail(el.value)) {
                el.value = '';
                if (el.id === 'towerSearchInput' && window.currentTowerSearch) {
                    window.currentTowerSearch = '';
                    if (typeof window.renderTowerMatrixTab === 'function') window.renderTowerMatrixTab();
                }
            }
        });
    };
    const startObserver = () => {
        sweepAll();
        setTimeout(sweepAll, 400);
        setTimeout(sweepAll, 1400);
        if (typeof MutationObserver !== 'undefined' && document.body) {
            // PERF: batch added nodes and scan only new subtrees once per frame
            // (previously re-scanned every input in the whole document on every DOM change)
            let pending = [];
            let scheduled = false;
            const SEL = 'input[type="search"], input[type="text"]';
            const flush = () => {
                scheduled = false;
                const nodes = pending;
                pending = [];
                for (const node of nodes) {
                    if (!node.isConnected) continue;
                    if (node.matches && node.matches(SEL)) protectEl(node);
                    if (node.querySelectorAll && node.firstElementChild) node.querySelectorAll(SEL).forEach(protectEl);
                }
            };
            const mo = new MutationObserver((muts) => {
                for (const m of muts) {
                    const added = m.addedNodes;
                    for (let i = 0; i < added.length; i++) {
                        if (added[i].nodeType === 1) pending.push(added[i]);
                    }
                }
                if (pending.length && !scheduled) {
                    scheduled = true;
                    requestAnimationFrame(flush);
                }
            });
            mo.observe(document.body, { childList: true, subtree: true });
        }
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startObserver);
    } else {
        startObserver();
    }
})();

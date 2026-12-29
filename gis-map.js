/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: gis-map.js - Substation & 115 kV Transmission Line GIS Map Engine
 * Supports Substation Pins, Transmission Line Start/End Coordinates,
 * Road-Network Alignment Picker (OSRM Alternatives + Via-Road Waypoints),
 * and Full Corridor Rendering on Overview & Project Detail Maps
 * ==============================================================================
 */

(function () {
    'use strict';

    let map = null;
    let markersLayer = null;
    let detailMap = null;
    let detailMarkerLayer = null;
    const stationMarkersMap = {};
    const stationCoordsMap = {};
    const autoRouteHydrationSet = new Set();

    // Interactive Route Picker state inside #projectModal
    let pickerMap = null;
    let pickerLayer = null;
    let routeCalcDebounceTimer = null;
    let routeFetchSeq = 0;
    let activeRoutePromise = null;

    const routeEditorState = {
        mode: 'road',          // 'road' | 'straight'
        clickMode: 'start',    // 'start' | 'end' | 'waypoint'
        waypoints: [],         // [[lat, lng], ...]
        alternatives: [],      // [{ path: [[lat,lng],...], distanceKm, roadSummary }]
        selectedIndex: 0,
        savedPath: null,       // [[lat, lng], ...]
        savedDistanceKm: null,
        savedRoadSummary: '',
        lastCoordSig: ''
    };

    // พิกัดจริง/แม่นยำสำหรับสถานีไฟฟ้าในระบบ PCTS
    const fallbackCoordinates = {
        1: { lat: 13.547530, lng: 100.274410 }, // สถานีไฟฟ้าสมุทรสาคร 18 (ชั่วคราว)
        2: { lat: 14.022780, lng: 99.532810 },  // สถานีไฟฟ้ากาญจนบุรี 5 (ชั่วคราว)
        3: { lat: 14.020500, lng: 100.170600 }, // งานติดตั้ง LBS 115 kV สฟ.บางเลน จ.นครปฐม
        4: { lat: 13.819600, lng: 100.044300 }, // สถานีไฟฟ้านครปฐม 5 (ชั่วคราว)
        7: { lat: 14.053200, lng: 99.498100 }   // สถานีไฟฟ้ากาญจนบุรี 6 (ชั่วคราว)
    };

    function isValidLatLng(lat, lng) {
        return typeof lat === 'number' && typeof lng === 'number' &&
            !isNaN(lat) && !isNaN(lng) &&
            lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    function round5(n) {
        return Math.round(Number(n) * 100000) / 100000;
    }

    function isTransLineWorkType(wtOrProj) {
        if (!wtOrProj) return false;
        if (typeof wtOrProj === 'string') {
            const s = wtOrProj.trim();
            return s === 'งานก่อสร้างระบบสายส่ง 115 kV' || s === 'ก่อสร้างระบบสายส่ง 115 kV';
        }
        if (typeof window.isTransmissionLineProject === 'function') {
            return window.isTransmissionLineProject(wtOrProj);
        }
        const wt = String(wtOrProj.workType || '').trim();
        return wt === 'งานก่อสร้างระบบสายส่ง 115 kV' || wt === 'ก่อสร้างระบบสายส่ง 115 kV';
    }

    /**
     * คำนวณระยะทาง Haversine รวมของแนวสายส่ง (กม.)
     */
    function calcPolylineDistanceKm(coords) {
        if (!Array.isArray(coords) || coords.length < 2) return 0;
        const R = 6371;
        let total = 0;
        for (let i = 1; i < coords.length; i++) {
            const lat1 = coords[i - 1][0] * Math.PI / 180;
            const lat2 = coords[i][0] * Math.PI / 180;
            const dLat = (coords[i][0] - coords[i - 1][0]) * Math.PI / 180;
            const dLng = (coords[i][1] - coords[i - 1][1]) * Math.PI / 180;
            const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
            total += R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        }
        return Math.round(total * 100) / 100;
    }
    window.calcPolylineDistanceKm = calcPolylineDistanceKm;

    /**
     * ลดจำนวนจุดพิกัดด้วย Ramer-Douglas-Peucker เพื่อให้บันทึกในฐานข้อมูลได้เบาและรวดเร็วโดยยังคงโค้งถนนคมชัด
     */
    function simplifyPolylineRDP(points, epsilon = 0.00007) {
        if (!Array.isArray(points) || points.length <= 2) {
            return (points || []).map(pt => [round5(pt[0]), round5(pt[1])]);
        }

        function perpDist(pt, lineStart, lineEnd) {
            const dx = lineEnd[1] - lineStart[1];
            const dy = lineEnd[0] - lineStart[0];
            if (dx === 0 && dy === 0) {
                return Math.hypot(pt[1] - lineStart[1], pt[0] - lineStart[0]);
            }
            const t = ((pt[1] - lineStart[1]) * dx + (pt[0] - lineStart[0]) * dy) / (dx * dx + dy * dy);
            const clamped = Math.max(0, Math.min(1, t));
            const projX = lineStart[1] + clamped * dx;
            const projY = lineStart[0] + clamped * dy;
            return Math.hypot(pt[1] - projX, pt[0] - projY);
        }

        function rdp(pts, tol) {
            let maxD = 0;
            let idx = 0;
            const end = pts.length - 1;
            for (let i = 1; i < end; i++) {
                const d = perpDist(pts[i], pts[0], pts[end]);
                if (d > maxD) {
                    maxD = d;
                    idx = i;
                }
            }
            if (maxD > tol) {
                const left = rdp(pts.slice(0, idx + 1), tol);
                const right = rdp(pts.slice(idx), tol);
                return left.slice(0, -1).concat(right);
            }
            return [pts[0], pts[end]];
        }

        let simplified = rdp(points, epsilon);
        // If route is very long (> 220 points), tighten tolerance slightly to keep DB payload compact
        if (simplified.length > 220) {
            simplified = rdp(points, epsilon * 2.2);
        }
        return simplified.map(pt => [round5(pt[0]), round5(pt[1])]);
    }

    /**
     * ดึงเส้นทางตามแนวถนนจาก OSRM (พร้อมเซิร์ฟเวอร์สำรองอัตโนมัติ และทางเลือกหลายเส้นทาง)
     */
    async function fetchRoadRoutesOSRM(points) {
        if (!Array.isArray(points) || points.length < 2) return [];
        const coordParam = points.map(pt => `${Number(pt[1]).toFixed(6)},${Number(pt[0]).toFixed(6)}`).join(';');
        const allowAlt = points.length === 2 ? '3' : 'true';
        const endpoints = [
            `https://router.project-osrm.org/route/v1/driving/${coordParam}?overview=full&geometries=geojson&alternatives=${allowAlt}&steps=false`,
            `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordParam}?overview=full&geometries=geojson&alternatives=${allowAlt}&steps=false`
        ];

        for (const url of endpoints) {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timer = ctrl ? setTimeout(() => ctrl.abort(), 6500) : null;
            try {
                const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
                if (timer) clearTimeout(timer);
                if (!resp.ok) continue;
                const json = await resp.json();
                if (json && json.code === 'Ok' && Array.isArray(json.routes) && json.routes.length > 0) {
                    const seenSigs = new Set();
                    const parsed = [];
                    json.routes.forEach((rt) => {
                        const rawCoords = rt?.geometry?.coordinates;
                        if (!Array.isArray(rawCoords) || rawCoords.length < 2) return;
                        const latLngs = rawCoords.map(c => [c[1], c[0]]);
                        const simplified = simplifyPolylineRDP(latLngs, 0.00007);
                        const distKm = Math.round(((rt.distance || 0) / 1000) * 100) / 100;
                        const summaries = [];
                        (rt.legs || []).forEach(leg => {
                            const s = String(leg?.summary || '').trim();
                            if (s && !summaries.includes(s)) summaries.push(s);
                        });
                        const roadSummary = summaries.join(', ');
                        const sig = `${distKm}|${roadSummary}|${simplified.length}`;
                        if (!seenSigs.has(sig)) {
                            seenSigs.add(sig);
                            parsed.push({
                                path: simplified,
                                distanceKm: distKm || calcPolylineDistanceKm(simplified),
                                roadSummary: roadSummary
                            });
                        }
                    });
                    if (parsed.length > 0) return parsed;
                }
            } catch (err) {
                if (timer) clearTimeout(timer);
                console.warn('[GIS OSRM] Endpoint fallback:', err?.message || err);
            }
        }
        return [];
    }
    window.fetchRoadRoutesOSRM = fetchRoadRoutesOSRM;

    /**
     * ประมาณการพิกัดตำแหน่งสถานีไฟฟ้าจากชื่อหรือจังหวัดกรณีไม่มีในระบบ
     */
    function estimateCoordinatesByName(name) {
        if (!name) return null;
        const n = name.trim();
        if (n.includes('สมุทรสาคร') || n.includes('กระทุ่มแบน') || n.includes('บ้านแพ้ว')) {
            return { lat: 13.547530, lng: 100.274410, province: 'สมุทรสาคร' };
        }
        if (n.includes('กาญจนบุรี') || n.includes('ท่าม่วง') || n.includes('พนมทวน') || n.includes('ไทรโยค')) {
            return { lat: 14.022780, lng: 99.532810, province: 'กาญจนบุรี' };
        }
        if (n.includes('บางเลน')) {
            return { lat: 14.020500, lng: 100.170600, province: 'นครปฐม' };
        }
        if (n.includes('นครปฐม') || n.includes('กำแพงแสน') || n.includes('นครชัยศรี') || n.includes('สามพราน')) {
            return { lat: 13.819600, lng: 100.044300, province: 'นครปฐม' };
        }
        if (n.includes('ราชบุรี') || n.includes('บ้านโป่ง') || n.includes('โพธาราม')) {
            return { lat: 13.535800, lng: 99.816400, province: 'ราชบุรี' };
        }
        if (n.includes('สุพรรณบุรี') || n.includes('สองพี่น้อง') || n.includes('อู่ทอง')) {
            return { lat: 14.474500, lng: 100.117700, province: 'สุพรรณบุรี' };
        }
        if (n.includes('เพชรบุรี') || n.includes('ชะอำ') || n.includes('ท่ายาง')) {
            return { lat: 13.111900, lng: 99.939200, province: 'เพชรบุรี' };
        }
        if (n.includes('ประจวบ') || n.includes('หัวหิน') || n.includes('ปราณบุรี')) {
            return { lat: 11.812400, lng: 99.797200, province: 'ประจวบคีรีขันธ์' };
        }
        if (n.includes('นนทบุรี') || n.includes('บางบัวทอง') || n.includes('ปากเกร็ด')) {
            return { lat: 13.862100, lng: 100.514400, province: 'นนทบุรี' };
        }
        if (n.includes('ปทุมธานี') || n.includes('คลองหลวง') || n.includes('ธัญบุรี')) {
            return { lat: 14.020800, lng: 100.525000, province: 'ปทุมธานี' };
        }
        if (n.includes('อยุธยา') || n.includes('เสนา') || n.includes('บางปะอิน')) {
            return { lat: 14.353200, lng: 100.568400, province: 'พระนครศรีอยุธยา' };
        }
        return null;
    }

    /**
     * แปลงพิกัดโครงการโดยลำดับความสำคัญ (Database > Fallback > Name Estimation > Deterministic default)
     */
    function resolveProjectCoordinates(p, index = 0) {
        let lat = (p.latitude !== undefined && p.latitude !== null && p.latitude !== '') ? parseFloat(p.latitude) : null;
        let lng = (p.longitude !== undefined && p.longitude !== null && p.longitude !== '') ? parseFloat(p.longitude) : null;

        if (isValidLatLng(lat, lng)) {
            return { lat, lng, source: 'database' };
        }
        if (!isTransLineWorkType(p) && fallbackCoordinates[p.id]) {
            return { ...fallbackCoordinates[p.id], source: 'known' };
        }
        const est = estimateCoordinatesByName(p.name);
        if (est) {
            const jitterLat = ((index % 5) - 2) * 0.012;
            const jitterLng = (((index * 3) % 5) - 2) * 0.012;
            return { lat: est.lat + jitterLat, lng: est.lng + jitterLng, source: 'estimated' };
        }
        return {
            lat: 13.7563 + ((index * 0.035) - 0.05),
            lng: 100.5018 + ((index * 0.045) - 0.03),
            source: 'default'
        };
    }

    /**
     * ดึงข้อมูลแนวสายส่ง 115 kV (จุดเริ่มต้น จุดสิ้นสุด และพิกัดเส้นทางตามแนวถนน)
     */
    function resolveTransmissionLineData(p, index = 0) {
        if (!isTransLineWorkType(p)) return null;

        const hasExplicitStart = p.latitude !== undefined && p.latitude !== null && p.latitude !== '' &&
            p.longitude !== undefined && p.longitude !== null && p.longitude !== '' &&
            isValidLatLng(parseFloat(p.latitude), parseFloat(p.longitude));
        const hasExplicitEnd = p.endLatitude !== undefined && p.endLatitude !== null && p.endLatitude !== '' &&
            p.endLongitude !== undefined && p.endLongitude !== null && p.endLongitude !== '' &&
            isValidLatLng(parseFloat(p.endLatitude), parseFloat(p.endLongitude));

        const startCoord = hasExplicitStart
            ? { lat: parseFloat(p.latitude), lng: parseFloat(p.longitude), source: 'database' }
            : resolveProjectCoordinates(p, index);

        const endCoord = hasExplicitEnd
            ? { lat: parseFloat(p.endLatitude), lng: parseFloat(p.endLongitude), source: 'database' }
            : null;

        const lr = (p.lineRoute && typeof p.lineRoute === 'object') ? p.lineRoute : null;
        const mode = lr?.mode === 'straight' ? 'straight' : 'road';
        const waypoints = Array.isArray(lr?.waypoints)
            ? lr.waypoints.filter(w => Array.isArray(w) && isValidLatLng(Number(w[0]), Number(w[1]))).map(w => [Number(w[0]), Number(w[1])])
            : [];

        let path = [];
        if (lr && Array.isArray(lr.path) && lr.path.length >= 2) {
            path = lr.path
                .filter(pt => Array.isArray(pt) && isValidLatLng(Number(pt[0]), Number(pt[1])))
                .map(pt => [Number(pt[0]), Number(pt[1])]);
        }

        if (path.length < 2 && hasExplicitStart && endCoord) {
            path = [[startCoord.lat, startCoord.lng], ...waypoints, [endCoord.lat, endCoord.lng]];

            // หากโหมดตามแนวถนนและยังไม่มี path ที่คำนวณไว้ ให้ดึงเส้นทางถนนอัตโนมัติ 1 ครั้งในเบื้องหลัง
            const hydrateKey = `${p.id}|${startCoord.lat.toFixed(5)},${startCoord.lng.toFixed(5)}|${endCoord.lat.toFixed(5)},${endCoord.lng.toFixed(5)}`;
            if (mode === 'road' && !autoRouteHydrationSet.has(hydrateKey)) {
                autoRouteHydrationSet.add(hydrateKey);
                fetchRoadRoutesOSRM(path).then(routes => {
                    if (routes && routes.length > 0) {
                        p.lineRoute = {
                            mode: 'road',
                            routeIndex: 0,
                            distanceKm: routes[0].distanceKm,
                            roadSummary: routes[0].roadSummary || '',
                            waypoints: waypoints,
                            path: routes[0].path
                        };
                        if (window.currentProjectViewMode === 'gis') {
                            window.renderGisMap();
                        }
                        if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(p.id) &&
                            document.getElementById('tabMap')?.style.display !== 'none') {
                            window.renderProjectDetailMap(p);
                        }
                    }
                }).catch(() => {});
            }
        }

        const hasFullRoute = path.length >= 2 && (hasExplicitEnd || (lr && Array.isArray(lr.path) && lr.path.length >= 2));
        const resolvedEnd = endCoord || (path.length >= 2 ? { lat: path[path.length - 1][0], lng: path[path.length - 1][1], source: 'route' } : null);
        const resolvedStart = hasExplicitStart
            ? startCoord
            : (path.length >= 2 ? { lat: path[0][0], lng: path[0][1], source: 'route' } : startCoord);
        const distanceKm = (lr && lr.distanceKm) ? Number(lr.distanceKm) : (hasFullRoute ? calcPolylineDistanceKm(path) : 0);

        return {
            hasFullRoute,
            hasExplicitStart,
            hasExplicitEnd: Boolean(resolvedEnd),
            start: resolvedStart,
            end: resolvedEnd,
            mode,
            waypoints,
            path,
            distanceKm,
            roadSummary: lr?.roadSummary || ''
        };
    }

    /**
     * แปลงชื่อสถานีหรือสายส่งให้กระชับสำหรับแสดงเป็นป้ายชื่อบนแผนที่
     */
    function cleanStationShortName(fullName, isTLine = false) {
        if (!fullName) return isTLine ? 'สายส่ง 115 kV' : 'สถานีไฟฟ้า';
        let n = fullName.trim();
        n = n.replace(/^โครงการก่อสร้าง\s*/i, '');
        n = n.replace(/^งานก่อสร้าง\s*/i, '');
        n = n.replace(/^งาน\s*/i, '');
        n = n.replace(/สถานีไฟฟ้า/g, 'สฟ.');
        if (!isTLine && !n.includes('สฟ.') && !/สายส่ง|tap\s*line|cut/i.test(n)) {
            n = 'สฟ. ' + n;
        }
        if (n.length > 36) {
            return n.substring(0, 34) + '...';
        }
        return n;
    }

    /**
     * ดึงพิกัดปัจจุบันใส่ในฟอร์มแก้ไขโครงการ (รองรับทั้ง 'start' และ 'end')
     */
    window.getCurrentLocationForProject = async function (evt, targetPoint = 'start') {
        const e = evt || window.event;
        const btn = e ? e.currentTarget : null;
        const origText = btn ? btn.innerHTML : '';
        if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังดึงพิกัด...';

        try {
            if (!('geolocation' in navigator)) {
                alert('เบราว์เซอร์ของคุณไม่รองรับการระบุตำแหน่ง GPS');
                return;
            }
            const coords = await new Promise((resolve) => {
                navigator.geolocation.getCurrentPosition(
                    (pos) => resolve({
                        lat: pos.coords.latitude,
                        lng: pos.coords.longitude,
                        accuracy: pos.coords.accuracy
                    }),
                    (err) => {
                        console.warn('Geolocation error:', err.message);
                        resolve(null);
                    },
                    { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
                );
            });
            if (coords && coords.lat && coords.lng) {
                const latId = targetPoint === 'end' ? 'projectEndLatInput' : 'projectLatInput';
                const lngId = targetPoint === 'end' ? 'projectEndLngInput' : 'projectLngInput';
                const latInput = document.getElementById(latId);
                const lngInput = document.getElementById(lngId);
                if (latInput) latInput.value = coords.lat.toFixed(6);
                if (lngInput) lngInput.value = coords.lng.toFixed(6);
                if (typeof window.onTransmissionCoordInputChange === 'function') {
                    window.onTransmissionCoordInputChange();
                }
                const ptLabel = targetPoint === 'end' ? 'จุดสิ้นสุด (B)' : 'จุดเริ่มต้น / หน้างาน';
                alert(`ดึงพิกัด ${ptLabel} สำเร็จ:\nละติจูด: ${coords.lat.toFixed(6)}\nลองจิจูด: ${coords.lng.toFixed(6)}`);
            } else {
                alert('ไม่สามารถดึงพิกัด GPS ได้ โปรดตรวจสอบว่าเบราว์เซอร์อนุญาตการเข้าถึงตำแหน่งหรือไม่');
            }
        } catch (err) {
            alert('เกิดข้อผิดพลาดในการดึงพิกัด: ' + err.message);
        } finally {
            if (btn) btn.innerHTML = origText;
        }
    };

    /**
     * สร้าง Custom SVG Marker Pin ตามสถานะโครงการ (รองรับตัวอักษร A/B สำหรับจุดเริ่ม-สิ้นสุดสายส่ง)
     */
    function createCustomMarkerIcon(statusColor, isCompleted, isSelected = false, badgeLetter = '') {
        if (typeof L === 'undefined') return null;

        const size = isSelected ? 40 : 34;
        const height = isSelected ? 48 : 42;

        const innerGlyph = badgeLetter
            ? `<span style="font-family:'Prompt',sans-serif; font-weight:800; font-size:${isSelected ? 14 : 12.5}px; line-height:1;">${badgeLetter}</span>`
            : `<i class="fa-solid ${isCompleted ? 'fa-check' : 'fa-bolt'}"></i>`;

        const iconHtml = `
            <div class="gis-marker-pin ${isSelected ? 'is-selected' : ''}" style="
                position: relative;
                width: ${size}px;
                height: ${height}px;
                display: flex;
                align-items: center;
                justify-content: center;
                filter: drop-shadow(0 4px 8px rgba(0,0,0,0.35));
                cursor: pointer;
                transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
            ">
                <svg viewBox="0 0 36 44" width="${size}" height="${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M18 0C8.05888 0 0 8.05888 0 18C0 27.5 14.5 41.5 17.15 43.85C17.65 44.25 18.35 44.25 18.85 43.85C21.5 41.5 36 27.5 36 18C36 8.05888 27.9411 0 18 0Z" fill="${statusColor}"/>
                    <circle cx="18" cy="18" r="13" fill="#FFFFFF"/>
                </svg>
                <div style="
                    position: absolute;
                    top: ${isSelected ? 9 : 7}px;
                    left: 50%;
                    transform: translateX(-50%);
                    color: ${statusColor};
                    font-size: ${isSelected ? 15 : 13}px;
                    font-weight: bold;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                ">
                    ${innerGlyph}
                </div>
            </div>
        `;

        return L.divIcon({
            html: iconHtml,
            className: 'gis-custom-div-icon',
            iconSize: [size, height],
            iconAnchor: [size / 2, height],
            popupAnchor: [0, -height + 2]
        });
    }

    function createWaypointMarkerIcon(num) {
        if (typeof L === 'undefined') return null;
        return L.divIcon({
            html: `<div style="width:22px;height:22px;border-radius:50%;background:#742C81;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:800;font-family:'Prompt',sans-serif;">${num}</div>`,
            className: 'gis-custom-div-icon',
            iconSize: [22, 22],
            iconAnchor: [11, 11]
        });
    }

    /**
     * วาดแนวการก่อสร้างสายส่ง 115 kV (Casing + Status Core + Overhead Conductor Dash) ลงบน LayerGroup
     */
    function addTransmissionCorridorPolylines(targetLayer, path, color, options = {}) {
        if (!targetLayer || typeof L === 'undefined' || !Array.isArray(path) || path.length < 2) return null;

        const weightCore = options.weightCore || 5;
        const weightCasing = weightCore + 3.5;

        const casing = L.polyline(path, {
            color: '#ffffff',
            weight: weightCasing,
            opacity: 0.92,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false
        });
        const core = L.polyline(path, {
            color: color,
            weight: weightCore,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
        });
        const conductorDash = L.polyline(path, {
            color: '#ffffff',
            weight: 1.8,
            opacity: 0.65,
            dashArray: '7, 10',
            lineCap: 'round',
            interactive: false
        });

        targetLayer.addLayer(casing);
        targetLayer.addLayer(core);
        targetLayer.addLayer(conductorDash);
        return core;
    }

    /**
     * =========================================================================
     * Interactive Transmission Line Start/End & Road Route Picker (#projectModal)
     * =========================================================================
     */
    function readModalStartEndCoords() {
        const sLatRaw = document.getElementById('projectLatInput')?.value.trim();
        const sLngRaw = document.getElementById('projectLngInput')?.value.trim();
        const eLatRaw = document.getElementById('projectEndLatInput')?.value.trim();
        const eLngRaw = document.getElementById('projectEndLngInput')?.value.trim();

        const sLat = (sLatRaw !== undefined && sLatRaw !== '') ? parseFloat(sLatRaw) : null;
        const sLng = (sLngRaw !== undefined && sLngRaw !== '') ? parseFloat(sLngRaw) : null;
        const eLat = (eLatRaw !== undefined && eLatRaw !== '') ? parseFloat(eLatRaw) : null;
        const eLng = (eLngRaw !== undefined && eLngRaw !== '') ? parseFloat(eLngRaw) : null;

        return {
            hasStart: isValidLatLng(sLat, sLng),
            hasEnd: isValidLatLng(eLat, eLng),
            start: isValidLatLng(sLat, sLng) ? [sLat, sLng] : null,
            end: isValidLatLng(eLat, eLng) ? [eLat, eLng] : null
        };
    }

    function computeCurrentCoordSignature() {
        const c = readModalStartEndCoords();
        const sPart = c.hasStart ? `${c.start[0].toFixed(5)},${c.start[1].toFixed(5)}` : '-';
        const ePart = c.hasEnd ? `${c.end[0].toFixed(5)},${c.end[1].toFixed(5)}` : '-';
        const wPart = routeEditorState.waypoints.map(w => `${w[0].toFixed(5)},${w[1].toFixed(5)}`).join(';');
        return `${routeEditorState.mode}|${sPart}|${wPart}|${ePart}`;
    }

    function ensurePickerMapInitialized() {
        const container = document.getElementById('projectRoutePickerMap');
        if (!container || typeof L === 'undefined') return null;

        if (!pickerMap) {
            pickerMap = L.map('projectRoutePickerMap', {
                center: [13.8196, 100.0443],
                zoom: 10,
                zoomControl: true
            });
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap | PEA 115 kV Route Picker'
            }).addTo(pickerMap);
            pickerLayer = L.layerGroup().addTo(pickerMap);

            pickerMap.on('click', function (ev) {
                const lat = Number(ev.latlng.lat.toFixed(6));
                const lng = Number(ev.latlng.lng.toFixed(6));
                if (routeEditorState.clickMode === 'start') {
                    const latIn = document.getElementById('projectLatInput');
                    const lngIn = document.getElementById('projectLngInput');
                    if (latIn) latIn.value = lat.toFixed(6);
                    if (lngIn) lngIn.value = lng.toFixed(6);
                    const coords = readModalStartEndCoords();
                    if (!coords.hasEnd) {
                        window.setRouteMapClickMode('end');
                    }
                    window.recalculateTransmissionRoadRoute(true);
                } else if (routeEditorState.clickMode === 'end') {
                    const eLatIn = document.getElementById('projectEndLatInput');
                    const eLngIn = document.getElementById('projectEndLngInput');
                    if (eLatIn) eLatIn.value = lat.toFixed(6);
                    if (eLngIn) eLngIn.value = lng.toFixed(6);
                    window.setRouteMapClickMode('waypoint');
                    window.recalculateTransmissionRoadRoute(true);
                } else if (routeEditorState.clickMode === 'waypoint') {
                    routeEditorState.waypoints.push([lat, lng]);
                    if (routeEditorState.mode !== 'road') {
                        routeEditorState.mode = 'road';
                    }
                    window.recalculateTransmissionRoadRoute(true);
                }
            });
        }
        return pickerMap;
    }

    function renderRouteEditorControlsAndMap(fitToRoute = false) {
        const btnRoad = document.getElementById('btnRouteModeRoad');
        const btnStraight = document.getElementById('btnRouteModeStraight');
        const altWrap = document.getElementById('routeAlternativesWrap');
        const altBar = document.getElementById('routeAlternativesBar');
        const wpWrap = document.getElementById('routeWaypointsWrap');
        const wpBar = document.getElementById('routeWaypointsBar');
        const summaryEl = document.getElementById('routeSummaryBadge');

        if (btnRoad) btnRoad.classList.toggle('active', routeEditorState.mode === 'road');
        if (btnStraight) btnStraight.classList.toggle('active', routeEditorState.mode === 'straight');

        ['start', 'end', 'waypoint'].forEach(m => {
            const btnId = m === 'start' ? 'btnMapClickStart' : (m === 'end' ? 'btnMapClickEnd' : 'btnMapClickWaypoint');
            const el = document.getElementById(btnId);
            if (el) el.classList.toggle('active', routeEditorState.clickMode === m);
        });

        // Render Waypoint chips
        if (wpWrap && wpBar) {
            if (routeEditorState.waypoints.length > 0) {
                wpWrap.style.display = 'block';
                let wpHtml = `<span style="font-size:11px;color:var(--text-secondary);font-weight:600;"><i class="fa-solid fa-road"></i> จุดบังคับผ่านถนน (${routeEditorState.waypoints.length}):</span>`;
                routeEditorState.waypoints.forEach((wp, idx) => {
                    wpHtml += `
                        <span class="tline-wp-chip" title="${wp[0].toFixed(5)}, ${wp[1].toFixed(5)}">
                            จุดผ่าน #${idx + 1} (${wp[0].toFixed(4)}, ${wp[1].toFixed(4)})
                            <button type="button" onclick="window.removeTransmissionRouteWaypoint(${idx})" title="ลบจุดผ่านนี้">&times;</button>
                        </span>
                    `;
                });
                wpHtml += `
                    <button type="button" class="btn-subtle" onclick="window.clearTransmissionRouteWaypoints()" style="font-size:10.5px;padding:2px 7px;color:#ef4444;background:rgba(239,68,68,0.08);border-radius:999px;">
                        ล้างทั้งหมด
                    </button>
                `;
                wpBar.innerHTML = wpHtml;
            } else {
                wpWrap.style.display = 'none';
                wpBar.innerHTML = '';
            }
        }

        const coords = readModalStartEndCoords();

        // Render Road Alternatives Bar
        if (altWrap && altBar) {
            altWrap.style.display = routeEditorState.mode === 'road' ? 'block' : 'none';
            if (routeEditorState.mode === 'road') {
                if (!coords.hasStart || !coords.hasEnd) {
                    altBar.innerHTML = `<span class="tline-route-hint">ระบุพิกัดจุดเริ่มต้น (A) และจุดสิ้นสุด (B) หรือคลิกปักหมุดบนแผนที่ด้านล่างเพื่อค้นหาเส้นทางตามแนวถนน</span>`;
                } else if (routeEditorState.alternatives.length > 0) {
                    altBar.innerHTML = routeEditorState.alternatives.map((alt, idx) => {
                        const isAct = idx === routeEditorState.selectedIndex;
                        const roadTxt = alt.roadSummary ? ` • ${alt.roadSummary}` : '';
                        return `
                            <button type="button" class="tline-alt-route-chip ${isAct ? 'active' : ''}" onclick="window.selectTransmissionRouteAlternative(${idx})">
                                <i class="fa-solid ${isAct ? 'fa-circle-check' : 'fa-road'}"></i>
                                <span>เส้นทางถนน #${idx + 1}: <strong>${alt.distanceKm.toFixed(2)} กม.</strong>${roadTxt}</span>
                            </button>
                        `;
                    }).join('');
                } else if (routeEditorState.savedPath && routeEditorState.savedPath.length >= 2) {
                    const dKm = routeEditorState.savedDistanceKm || calcPolylineDistanceKm(routeEditorState.savedPath);
                    const rSum = routeEditorState.savedRoadSummary ? ` • ${routeEditorState.savedRoadSummary}` : '';
                    altBar.innerHTML = `
                        <button type="button" class="tline-alt-route-chip active">
                            <i class="fa-solid fa-circle-check"></i>
                            <span>แนวถนนที่บันทึกไว้: <strong>${Number(dKm).toFixed(2)} กม.</strong>${rSum}</span>
                        </button>
                    `;
                } else {
                    altBar.innerHTML = `<span class="tline-route-hint">กดปุ่ม "คำนวณเส้นทางตามถนนใหม่" เพื่อดึงเส้นทางถนนระหว่างจุดเริ่มต้นและจุดสิ้นสุด</span>`;
                }
            }
        }

        // Determine active path & summary
        let activePath = [];
        let activeDistKm = 0;
        if (coords.hasStart && coords.hasEnd) {
            if (routeEditorState.mode === 'straight') {
                activePath = [coords.start, ...routeEditorState.waypoints, coords.end];
                activeDistKm = calcPolylineDistanceKm(activePath);
            } else if (routeEditorState.alternatives[routeEditorState.selectedIndex]) {
                const chosen = routeEditorState.alternatives[routeEditorState.selectedIndex];
                activePath = chosen.path;
                activeDistKm = chosen.distanceKm;
            } else if (Array.isArray(routeEditorState.savedPath) && routeEditorState.savedPath.length >= 2) {
                activePath = routeEditorState.savedPath;
                activeDistKm = routeEditorState.savedDistanceKm || calcPolylineDistanceKm(activePath);
            } else {
                activePath = [coords.start, ...routeEditorState.waypoints, coords.end];
                activeDistKm = calcPolylineDistanceKm(activePath);
            }
        }

        if (summaryEl) {
            if (activePath.length >= 2) {
                const modeLabel = routeEditorState.mode === 'road' ? 'ตามแนวถนน' : 'แนวเส้นตรง';
                summaryEl.innerHTML = `<i class="fa-solid fa-bolt"></i> ${modeLabel}: ${Number(activeDistKm).toFixed(2)} กม.`;
            } else if (coords.hasStart) {
                summaryEl.textContent = 'รอระบุจุดสิ้นสุด (B)';
            } else {
                summaryEl.textContent = 'รอระบุพิกัด A → B';
            }
        }

        // Draw on Picker Map (lazy-load Leaflet on demand if not yet loaded)
        if (typeof L === 'undefined') {
            if (typeof window.ensureLeaflet === 'function') {
                window.ensureLeaflet().then(() => renderRouteEditorControlsAndMap(fitToRoute)).catch(() => { });
            }
            return;
        }
        const pMap = ensurePickerMapInitialized();
        if (!pMap || !pickerLayer) return;
        pickerLayer.clearLayers();

        const mapBounds = [];

        // 1. Draw unselected alternative road lines first (clickable!)
        if (routeEditorState.mode === 'road' && routeEditorState.alternatives.length > 1) {
            routeEditorState.alternatives.forEach((alt, idx) => {
                if (idx === routeEditorState.selectedIndex) return;
                const altLine = L.polyline(alt.path, {
                    color: '#64748b',
                    weight: 5,
                    opacity: 0.55,
                    dashArray: '6, 6'
                });
                altLine.bindTooltip(`คลิกเพื่อเลือกเส้นทางถนน #${idx + 1} (${alt.distanceKm.toFixed(2)} กม.${alt.roadSummary ? ' • ' + alt.roadSummary : ''})`, {
                    sticky: true
                });
                altLine.on('click', function (ev) {
                    L.DomEvent.stopPropagation(ev);
                    window.selectTransmissionRouteAlternative(idx);
                });
                pickerLayer.addLayer(altLine);
            });
        }

        // 2. Draw active selected transmission line alignment
        if (activePath.length >= 2) {
            const activePoly = addTransmissionCorridorPolylines(pickerLayer, activePath, '#2563eb', { weightCore: 5 });
            if (activePoly) {
                activePoly.bindTooltip(`แนวการก่อสร้างสายส่ง 115 kV (${Number(activeDistKm).toFixed(2)} กม.)`, { sticky: true });
            }
            activePath.forEach(pt => mapBounds.push(pt));
        }

        // 3. Draw draggable Waypoint markers
        routeEditorState.waypoints.forEach((wp, idx) => {
            const wpMarker = L.marker(wp, {
                icon: createWaypointMarkerIcon(idx + 1),
                draggable: true
            });
            wpMarker.bindTooltip(`จุดผ่านถนน #${idx + 1} (ลากเพื่อย้ายถนนได้)`, { direction: 'top' });
            wpMarker.on('dragend', function (ev) {
                const pos = ev.target.getLatLng();
                routeEditorState.waypoints[idx] = [Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))];
                window.recalculateTransmissionRoadRoute(false);
            });
            pickerLayer.addLayer(wpMarker);
            mapBounds.push(wp);
        });

        // 4. Draw draggable Start (A) and End (B) markers
        if (coords.hasStart) {
            const startMarker = L.marker(coords.start, {
                icon: createCustomMarkerIcon('#10b981', false, true, 'A'),
                draggable: true
            });
            startMarker.bindTooltip('จุดเริ่มต้นสายส่ง (A) — ลากปรับตำแหน่งได้', { direction: 'top', offset: [0, -36] });
            startMarker.on('dragend', function (ev) {
                const pos = ev.target.getLatLng();
                const latIn = document.getElementById('projectLatInput');
                const lngIn = document.getElementById('projectLngInput');
                if (latIn) latIn.value = pos.lat.toFixed(6);
                if (lngIn) lngIn.value = pos.lng.toFixed(6);
                window.recalculateTransmissionRoadRoute(false);
            });
            pickerLayer.addLayer(startMarker);
            mapBounds.push(coords.start);
        }

        if (coords.hasEnd) {
            const endMarker = L.marker(coords.end, {
                icon: createCustomMarkerIcon('#2563eb', false, true, 'B'),
                draggable: true
            });
            endMarker.bindTooltip('จุดสิ้นสุดสายส่ง (B) — ลากปรับตำแหน่งได้', { direction: 'top', offset: [0, -36] });
            endMarker.on('dragend', function (ev) {
                const pos = ev.target.getLatLng();
                const eLatIn = document.getElementById('projectEndLatInput');
                const eLngIn = document.getElementById('projectEndLngInput');
                if (eLatIn) eLatIn.value = pos.lat.toFixed(6);
                if (eLngIn) eLngIn.value = pos.lng.toFixed(6);
                window.recalculateTransmissionRoadRoute(false);
            });
            pickerLayer.addLayer(endMarker);
            mapBounds.push(coords.end);
        }

        setTimeout(() => {
            if (!pickerMap) return;
            pickerMap.invalidateSize();
            if (fitToRoute && mapBounds.length >= 2) {
                pickerMap.fitBounds(mapBounds, { padding: [32, 32], maxZoom: 15 });
            } else if (fitToRoute && mapBounds.length === 1) {
                pickerMap.setView(mapBounds[0], 13);
            }
        }, 80);
    }

    window.toggleProjectGeoInputsByWorkType = function (workType) {
        const isTLine = isTransLineWorkType(workType);
        const modalContent = document.getElementById('projectModalContent');
        const geoBox = document.getElementById('projectGeoSectionBox');
        const startHeader = document.getElementById('tlineStartHeader');
        const singleGpsRow = document.getElementById('singlePointGpsRow');
        const tlineSection = document.getElementById('transmissionRouteSection');
        const latLabel = document.getElementById('projectLatLabel');
        const lngLabel = document.getElementById('projectLngLabel');

        if (modalContent) modalContent.classList.toggle('is-transmission-modal', isTLine);
        if (geoBox) geoBox.classList.toggle('is-transmission-active', isTLine);
        if (startHeader) startHeader.style.display = isTLine ? 'flex' : 'none';
        if (singleGpsRow) singleGpsRow.style.display = isTLine ? 'none' : 'flex';
        if (tlineSection) tlineSection.style.display = isTLine ? 'block' : 'none';

        if (latLabel) {
            latLabel.innerHTML = isTLine
                ? '<i class="fa-solid fa-location-dot" style="color: #10b981;"></i> จุดเริ่มต้น: ละติจูด (Start Latitude)'
                : '<i class="fa-solid fa-location-dot" style="color: #e74c3c;"></i> พิกัดละติจูด (Latitude)';
        }
        if (lngLabel) {
            lngLabel.innerHTML = isTLine
                ? '<i class="fa-solid fa-location-dot" style="color: #10b981;"></i> จุดเริ่มต้น: ลองจิจูด (Start Longitude)'
                : '<i class="fa-solid fa-location-dot" style="color: #e74c3c;"></i> พิกัดลองจิจูด (Longitude)';
        }

        if (isTLine) {
            renderRouteEditorControlsAndMap(true);
        }
    };

    window.initOrSyncProjectRouteEditor = function (project = null) {
        const endLatIn = document.getElementById('projectEndLatInput');
        const endLngIn = document.getElementById('projectEndLngInput');

        if (project) {
            if (endLatIn) endLatIn.value = (project.endLatitude !== undefined && project.endLatitude !== null && !isNaN(project.endLatitude)) ? project.endLatitude : '';
            if (endLngIn) endLngIn.value = (project.endLongitude !== undefined && project.endLongitude !== null && !isNaN(project.endLongitude)) ? project.endLongitude : '';

            const lr = (project.lineRoute && typeof project.lineRoute === 'object') ? project.lineRoute : null;
            routeEditorState.mode = lr?.mode === 'straight' ? 'straight' : 'road';
            routeEditorState.waypoints = Array.isArray(lr?.waypoints)
                ? lr.waypoints.filter(w => Array.isArray(w) && isValidLatLng(Number(w[0]), Number(w[1]))).map(w => [Number(w[0]), Number(w[1])])
                : [];
            routeEditorState.alternatives = [];
            routeEditorState.selectedIndex = 0;
            routeEditorState.savedPath = (lr && Array.isArray(lr.path) && lr.path.length >= 2) ? lr.path : null;
            routeEditorState.savedDistanceKm = lr?.distanceKm || null;
            routeEditorState.savedRoadSummary = lr?.roadSummary || '';
        } else {
            if (endLatIn) endLatIn.value = '';
            if (endLngIn) endLngIn.value = '';
            routeEditorState.mode = 'road';
            routeEditorState.waypoints = [];
            routeEditorState.alternatives = [];
            routeEditorState.selectedIndex = 0;
            routeEditorState.savedPath = null;
            routeEditorState.savedDistanceKm = null;
            routeEditorState.savedRoadSummary = '';
        }

        const coords = readModalStartEndCoords();
        routeEditorState.clickMode = !coords.hasStart ? 'start' : (!coords.hasEnd ? 'end' : 'waypoint');
        routeEditorState.lastCoordSig = computeCurrentCoordSignature();

        const wt = document.getElementById('projectWorkTypeInput')?.value || 'งานสถานีไฟฟ้าถาวร';
        window.toggleProjectGeoInputsByWorkType(wt);

        // หากเป็นงานสายส่งที่มีพิกัดจุดเริ่มและจุดสิ้นสุดแล้ว ให้ดึงทางเลือกเส้นทางถนนมาให้เลือกได้ทันที
        if (isTransLineWorkType(wt) && coords.hasStart && coords.hasEnd && routeEditorState.mode === 'road') {
            window.recalculateTransmissionRoadRoute(true, true);
        }
    };

    window.setRouteMapClickMode = function (clickMode) {
        routeEditorState.clickMode = clickMode || 'start';
        renderRouteEditorControlsAndMap(false);
    };

    window.setTransmissionRouteMode = function (mode) {
        routeEditorState.mode = mode === 'straight' ? 'straight' : 'road';
        if (routeEditorState.mode === 'road') {
            const coords = readModalStartEndCoords();
            if (coords.hasStart && coords.hasEnd && routeEditorState.alternatives.length === 0) {
                window.recalculateTransmissionRoadRoute(false);
                return;
            }
        }
        routeEditorState.lastCoordSig = computeCurrentCoordSignature();
        renderRouteEditorControlsAndMap(false);
    };

    window.selectTransmissionRouteAlternative = function (index) {
        if (index < 0 || index >= routeEditorState.alternatives.length) return;
        routeEditorState.selectedIndex = index;
        const chosen = routeEditorState.alternatives[index];
        routeEditorState.savedPath = chosen.path;
        routeEditorState.savedDistanceKm = chosen.distanceKm;
        routeEditorState.savedRoadSummary = chosen.roadSummary || '';
        renderRouteEditorControlsAndMap(false);
    };

    window.removeTransmissionRouteWaypoint = function (index) {
        if (index < 0 || index >= routeEditorState.waypoints.length) return;
        routeEditorState.waypoints.splice(index, 1);
        window.recalculateTransmissionRoadRoute(false);
    };

    window.clearTransmissionRouteWaypoints = function () {
        routeEditorState.waypoints = [];
        window.recalculateTransmissionRoadRoute(false);
    };

    window.onTransmissionCoordInputChange = function () {
        const wt = document.getElementById('projectWorkTypeInput')?.value || '';
        if (!isTransLineWorkType(wt)) return;
        clearTimeout(routeCalcDebounceTimer);
        routeCalcDebounceTimer = setTimeout(() => {
            window.recalculateTransmissionRoadRoute(true);
        }, 450);
    };

    window.recalculateTransmissionRoadRoute = async function (fitMap = false, preserveSavedSelection = false) {
        const coords = readModalStartEndCoords();
        if (!coords.hasStart || !coords.hasEnd) {
            routeEditorState.alternatives = [];
            routeEditorState.savedPath = null;
            renderRouteEditorControlsAndMap(fitMap);
            return;
        }

        if (routeEditorState.mode === 'straight') {
            routeEditorState.savedPath = [coords.start, ...routeEditorState.waypoints, coords.end].map(pt => [round5(pt[0]), round5(pt[1])]);
            routeEditorState.savedDistanceKm = calcPolylineDistanceKm(routeEditorState.savedPath);
            routeEditorState.savedRoadSummary = '';
            routeEditorState.lastCoordSig = computeCurrentCoordSignature();
            renderRouteEditorControlsAndMap(fitMap);
            return;
        }

        const altBar = document.getElementById('routeAlternativesBar');
        if (altBar && !preserveSavedSelection) {
            altBar.innerHTML = `<span class="tline-route-hint"><i class="fa-solid fa-spinner fa-spin"></i> กำลังค้นหาเส้นทางตามแนวถนน...</span>`;
        }

        const mySeq = ++routeFetchSeq;
        const queryPoints = [coords.start, ...routeEditorState.waypoints, coords.end];

        const p = fetchRoadRoutesOSRM(queryPoints);
        activeRoutePromise = p;
        const routes = await p;
        if (mySeq !== routeFetchSeq) return;

        if (routes && routes.length > 0) {
            routeEditorState.alternatives = routes;
            let bestIdx = 0;
            if (preserveSavedSelection && routeEditorState.savedPath && routeEditorState.savedPath.length >= 2) {
                const targetDist = Number(routeEditorState.savedDistanceKm || calcPolylineDistanceKm(routeEditorState.savedPath));
                const foundIdx = routes.findIndex(r => Math.abs(r.distanceKm - targetDist) < 0.15);
                if (foundIdx !== -1) {
                    bestIdx = foundIdx;
                } else {
                    // Prepend previously saved custom path so existing saved route is never lost
                    routeEditorState.alternatives.unshift({
                        path: routeEditorState.savedPath,
                        distanceKm: targetDist,
                        roadSummary: routeEditorState.savedRoadSummary || 'เส้นทางที่บันทึกไว้'
                    });
                    bestIdx = 0;
                }
            }
            routeEditorState.selectedIndex = bestIdx;
            routeEditorState.savedPath = routeEditorState.alternatives[bestIdx].path;
            routeEditorState.savedDistanceKm = routeEditorState.alternatives[bestIdx].distanceKm;
            routeEditorState.savedRoadSummary = routeEditorState.alternatives[bestIdx].roadSummary || '';
        } else if (!preserveSavedSelection || !routeEditorState.savedPath) {
            // Fallback to direct polyline through waypoints if offline
            const fallbackPath = queryPoints.map(pt => [round5(pt[0]), round5(pt[1])]);
            routeEditorState.alternatives = [];
            routeEditorState.savedPath = fallbackPath;
            routeEditorState.savedDistanceKm = calcPolylineDistanceKm(fallbackPath);
            routeEditorState.savedRoadSummary = '';
        }

        routeEditorState.lastCoordSig = computeCurrentCoordSignature();
        renderRouteEditorControlsAndMap(fitMap);
    };

    window.ensureProjectRoadRouteReady = async function (workType) {
        if (!isTransLineWorkType(workType)) {
            return { endLatitude: null, endLongitude: null, lineRoute: null };
        }
        clearTimeout(routeCalcDebounceTimer);
        const coords = readModalStartEndCoords();
        if (!coords.hasStart || !coords.hasEnd) {
            return {
                endLatitude: coords.hasEnd ? coords.end[0] : null,
                endLongitude: coords.hasEnd ? coords.end[1] : null,
                lineRoute: null
            };
        }

        const curSig = computeCurrentCoordSignature();
        const needsRecalc = curSig !== routeEditorState.lastCoordSig ||
            (!routeEditorState.savedPath || routeEditorState.savedPath.length < 2);

        if (activeRoutePromise) {
            try { await activeRoutePromise; } catch (_) {}
        }
        if (needsRecalc) {
            await window.recalculateTransmissionRoadRoute(false);
        }
        return window.getProjectRouteEditorPayload();
    };

    window.getProjectRouteEditorPayload = function () {
        const wt = document.getElementById('projectWorkTypeInput')?.value || '';
        if (!isTransLineWorkType(wt)) {
            return { endLatitude: null, endLongitude: null, lineRoute: null };
        }
        const coords = readModalStartEndCoords();
        const endLat = coords.hasEnd ? coords.end[0] : null;
        const endLng = coords.hasEnd ? coords.end[1] : null;

        if (!coords.hasStart || !coords.hasEnd) {
            return { endLatitude: endLat, endLongitude: endLng, lineRoute: null };
        }

        let finalPath = [];
        let finalDist = 0;
        let finalSummary = '';

        if (routeEditorState.mode === 'straight') {
            finalPath = [coords.start, ...routeEditorState.waypoints, coords.end].map(pt => [round5(pt[0]), round5(pt[1])]);
            finalDist = calcPolylineDistanceKm(finalPath);
        } else if (routeEditorState.alternatives[routeEditorState.selectedIndex]) {
            const chosen = routeEditorState.alternatives[routeEditorState.selectedIndex];
            finalPath = chosen.path;
            finalDist = chosen.distanceKm;
            finalSummary = chosen.roadSummary || '';
        } else if (Array.isArray(routeEditorState.savedPath) && routeEditorState.savedPath.length >= 2) {
            finalPath = routeEditorState.savedPath.map(pt => [round5(pt[0]), round5(pt[1])]);
            finalDist = routeEditorState.savedDistanceKm || calcPolylineDistanceKm(finalPath);
            finalSummary = routeEditorState.savedRoadSummary || '';
        } else {
            finalPath = [coords.start, ...routeEditorState.waypoints, coords.end].map(pt => [round5(pt[0]), round5(pt[1])]);
            finalDist = calcPolylineDistanceKm(finalPath);
        }

        return {
            endLatitude: endLat,
            endLongitude: endLng,
            lineRoute: {
                mode: routeEditorState.mode,
                routeIndex: routeEditorState.selectedIndex || 0,
                distanceKm: Number(finalDist) || 0,
                roadSummary: finalSummary,
                waypoints: routeEditorState.waypoints.map(w => [round5(w[0]), round5(w[1])]),
                path: finalPath
            }
        };
    };

    window.openTransmissionRouteEditorFromDetail = function () {
        const p = window.currentProjectViewData;
        if (!p || typeof window.openProjectModal !== 'function') return;
        window.openProjectModal(p.id);
        setTimeout(() => {
            const geoBox = document.getElementById('projectGeoSectionBox');
            if (geoBox) {
                geoBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 180);
    };

    /**
     * กำหนดสีของโครงการบนแผนที่ตามความก้าวหน้า
     */
    function getProjectStatusColor(p) {
        if (p.status === 'แล้วเสร็จ') return { color: '#27ae60', isCompleted: true, label: 'แล้วเสร็จ' };
        if (p.status === 'อยู่ระหว่างออกแบบประมาณการ') return { color: '#8e44ad', isCompleted: false, label: 'ออกแบบประมาณการ' };
        if (p.status === 'อยู่ระหว่างรองบประมาณ' || p.status === 'อยู่ระหว่างจัดจ้าง') return { color: '#f39c12', isCompleted: false, label: p.status };

        // โครงการอยู่ระหว่างก่อสร้าง: เช็คความล่าช้า
        const prog = typeof calculateProjectProgress === 'function' ? calculateProjectProgress(p) : { plan: 0, actual: 0 };
        const diff = parseFloat(prog.plan) - parseFloat(prog.actual);

        if (diff >= 10) {
            return { color: '#e74c3c', isCompleted: false, label: 'ล่าช้ากว่าแผน (>10%)' };
        } else if (diff > 0) {
            return { color: '#f39c12', isCompleted: false, label: 'ช้ากว่าแผนเล็กน้อย' };
        } else {
            return { color: '#2980b9', isCompleted: false, label: 'เป็นไปตามแผนงาน' };
        }
    }

    /**
     * บินไปยังสถานีไฟฟ้าหรือแนวสายส่งที่ต้องการบนแผนที่ พร้อมเปิด Popup รายละเอียด
     */
    window.flyToStationOnMap = function (projectId) {
        if (!map) return;
        const entry = stationCoordsMap[projectId];
        if (!entry) return;

        if (Array.isArray(entry.routeBounds) && entry.routeBounds.length >= 2) {
            map.fitBounds(entry.routeBounds, { padding: [55, 55], maxZoom: 15 });
        } else {
            map.flyTo([entry.lat, entry.lng], 15, {
                duration: 1.0,
                easeLinearity: 0.25
            });
        }

        // เปิด Popup ของ Marker
        const marker = stationMarkersMap[projectId];
        if (marker) {
            setTimeout(() => {
                marker.openPopup();
            }, 650);
        }

        // Active State บนแถบชิป
        document.querySelectorAll('.gis-station-chip').forEach(chip => {
            if (chip.getAttribute('data-project-id') == projectId) {
                chip.classList.add('active');
                chip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            } else {
                chip.classList.remove('active');
            }
        });
    };

    /**
     * จัดมุมมองให้เห็นสถานีและสายส่งทั้งหมด (Fit Bounds)
     */
    window.fitAllStationsOnMap = function () {
        if (!map) return;
        const coords = [];
        Object.values(stationCoordsMap).forEach(e => {
            if (Array.isArray(e.routeBounds) && e.routeBounds.length >= 2) {
                e.routeBounds.forEach(pt => coords.push(pt));
            } else {
                coords.push([e.lat, e.lng]);
            }
        });
        if (coords.length > 0) {
            map.fitBounds(coords, { padding: [50, 50], maxZoom: 14 });
        }
        document.querySelectorAll('.gis-station-chip').forEach(chip => chip.classList.remove('active'));
        const allBtn = document.getElementById('chipStationAll');
        if (allBtn) allBtn.classList.add('active');
    };

    /**
     * เรนเดอร์แถบเลือกสถานีไฟฟ้าและสายส่งแบบ Quick-Jump
     */
    function renderStationChips(projs) {
        const chipsBar = document.getElementById('gisStationChips');
        if (!chipsBar) return;

        let html = `
            <button id="chipStationAll" class="gis-station-chip active" onclick="fitAllStationsOnMap()" title="แสดงทุกโครงการพร้อมกัน">
                <i class="fa-solid fa-map"></i> ทุกโครงการ (${projs.length})
            </button>
        `;

        projs.forEach(p => {
            const isTLine = isTransLineWorkType(p);
            const shortName = cleanStationShortName(p.name, isTLine);
            const { color } = getProjectStatusColor(p);
            const prog = typeof calculateProjectProgress === 'function' ? calculateProjectProgress(p) : { plan: 0, actual: 0 };
            const tIcon = isTLine ? `<i class="fa-solid fa-route" style="font-size:10px;color:${color};"></i>` : `<span class="chip-status-dot" style="background: ${color};"></span>`;

            html += `
                <button class="gis-station-chip" data-project-id="${p.id}" onclick="flyToStationOnMap(${p.id})" title="${p.name}">
                    ${tIcon}
                    <span class="chip-name">${shortName}</span>
                    <span class="chip-pct" style="color: ${color};">${prog.actual}%</span>
                </button>
            `;
        });

        chipsBar.innerHTML = html;
    }

    function buildGoogleMapsRouteUrl(tData, singleLat, singleLng) {
        if (tData && tData.hasFullRoute && tData.start && tData.end) {
            let url = `https://www.google.com/maps/dir/?api=1&origin=${tData.start.lat},${tData.start.lng}&destination=${tData.end.lat},${tData.end.lng}&travelmode=driving`;
            if (Array.isArray(tData.waypoints) && tData.waypoints.length > 0) {
                const wpParam = tData.waypoints.map(w => `${w[0]},${w[1]}`).join('|');
                url += `&waypoints=${encodeURIComponent(wpParam)}`;
            }
            return url;
        }
        return `https://www.google.com/maps/dir/?api=1&destination=${singleLat},${singleLng}`;
    }

    /**
     * เริ่มต้นหรือเรนเดอร์แผนที่ GIS รวมทุกสถานีและแนวสายส่ง 115 kV
     */
    window.renderGisMap = function () {
        const container = document.getElementById('gisMapContainer');
        if (!container) return;
        if (typeof L === 'undefined') {
            if (typeof window.ensureLeaflet === 'function') {
                window.ensureLeaflet().then(() => window.renderGisMap()).catch(() => { });
            }
            return;
        }

        if (!map) {
            map = L.map('gisMapContainer', {
                center: [13.7563, 100.5018],
                zoom: 9,
                zoomControl: true
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | PEA PCTS GIS'
            }).addTo(map);

            markersLayer = L.layerGroup().addTo(map);
        }

        markersLayer.clearLayers();
        Object.keys(stationMarkersMap).forEach(k => delete stationMarkersMap[k]);
        Object.keys(stationCoordsMap).forEach(k => delete stationCoordsMap[k]);

        let projs = (window.projects && window.projects.length > 0) ? window.projects : (window.defaultProjects || []);

        if (typeof window.isProjectInYear === 'function') {
            projs = projs.filter(p => window.isProjectInYear(p, window.currentYearFilter));
        }
        if (window.currentDashboardFilter && window.currentDashboardFilter !== 'all') {
            projs = projs.filter(p => (p.type || 'จ้างเหมา') === window.currentDashboardFilter);
        }
        if (window.currentWorkTypeFilter && window.currentWorkTypeFilter !== 'all') {
            projs = projs.filter(p => (p.workType || (typeof window.inferProjectWorkType === 'function' ? window.inferProjectWorkType(p) : '')) === window.currentWorkTypeFilter);
        }
        if (window.currentStatusFilter && window.currentStatusFilter !== 'all') {
            projs = projs.filter(p => p.status === window.currentStatusFilter);
        }

        const q = (window.gisSearchQuery || window.dashboardSearchQuery || '').trim().toLowerCase();
        if (q) {
            projs = projs.filter(p => {
                const name = (p.name || '').toLowerCase();
                const contractor = (p.contractor || '').toLowerCase();
                const supervisor = (p.supervisor || '').toLowerCase();
                const committee = (p.committee || '').toLowerCase();
                const status = (p.status || '').toLowerCase();
                const type = (p.type || '').toLowerCase();
                const workType = (p.workType || (typeof window.inferProjectWorkType === 'function' ? window.inferProjectWorkType(p) : '') || '').toLowerCase();
                return name.includes(q) || contractor.includes(q) || supervisor.includes(q) || committee.includes(q) || status.includes(q) || type.includes(q) || workType.includes(q);
            });
        }
        const bounds = [];

        renderStationChips(projs);

        projs.forEach((p, idx) => {
            const isTLine = isTransLineWorkType(p);
            const tData = isTLine ? resolveTransmissionLineData(p, idx) : null;
            const { lat, lng } = (tData && tData.start) ? tData.start : resolveProjectCoordinates(p, idx);
            const { color, isCompleted, label } = getProjectStatusColor(p);
            const prog = typeof calculateProjectProgress === 'function' ? calculateProjectProgress(p) : { plan: 0, actual: 0 };
            const shortName = cleanStationShortName(p.name, isTLine);

            const googleNavUrl = buildGoogleMapsRouteUrl(tData, lat, lng);
            const pWorkType = p.workType || (typeof window.inferProjectWorkType === 'function' ? window.inferProjectWorkType(p) : 'งานสถานีไฟฟ้าถาวร');
            const wtInfo = typeof window.getWorkTypeBadgeInfo === 'function' ? window.getWorkTypeBadgeInfo(pWorkType) : null;

            const coordMetaHtml = (tData && tData.hasFullRoute && tData.end)
                ? `
                    <div><i class="fa-solid fa-location-dot" style="color: #10b981; width: 14px;"></i> <strong>จุดเริ่มต้น (A):</strong> ${tData.start.lat.toFixed(6)}, ${tData.start.lng.toFixed(6)}</div>
                    <div><i class="fa-solid fa-flag-checkered" style="color: #2563eb; width: 14px;"></i> <strong>จุดสิ้นสุด (B):</strong> ${tData.end.lat.toFixed(6)}, ${tData.end.lng.toFixed(6)}</div>
                    <div><i class="fa-solid fa-route" style="color: var(--pea-purple); width: 14px;"></i> <strong>แนวสายส่ง:</strong> ${tData.mode === 'road' ? 'ตามแนวถนน' : 'แนวเส้นตรง'} (${tData.distanceKm.toFixed(2)} กม.${tData.roadSummary ? ' • ' + tData.roadSummary : ''})</div>
                `
                : `<div><i class="fa-solid fa-location-dot" style="color: #64748b; width: 14px;"></i> <strong>พิกัด:</strong> ${lat.toFixed(6)}, ${lng.toFixed(6)}</div>`;

            const popupContent = `
                <div style="font-family: 'Sarabun', sans-serif; min-width: 265px; padding: 2px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; flex-wrap: wrap;">
                        <span style="font-size: 10px; font-weight: bold; background: ${color}20; color: ${color}; padding: 2px 7px; border-radius: 4px;">
                            ${label}
                        </span>
                        <div style="display: flex; gap: 4px; align-items: center; flex-wrap: wrap;">
                            ${wtInfo ? `<span style="font-size: 10px; font-weight: 600; background: ${wtInfo.bg}; color: ${wtInfo.color}; border: 1px solid ${wtInfo.border}; padding: 2px 6px; border-radius: 4px;"><i class="${wtInfo.icon}"></i> ${wtInfo.label}</span>` : ''}
                            <span style="font-size: 11px; color: #64748b;">
                                <i class="fa-solid fa-tag"></i> ${p.type || 'จ้างเหมา'}
                            </span>
                        </div>
                    </div>
                    <h3 style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #1e293b; font-family: 'Prompt', sans-serif;">
                        ${p.name}
                    </h3>
                    <div style="font-size: 11.5px; color: #475569; margin-bottom: 8px; line-height: 1.6;">
                        ${coordMetaHtml}
                        <div><i class="fa-solid fa-user-gear" style="color: #64748b; width: 14px;"></i> <strong>ผู้ควบคุม:</strong> ${p.supervisor || '-'}</div>
                        <div><i class="fa-solid fa-helmet-safety" style="color: #64748b; width: 14px;"></i> <strong>ผู้รับเหมา:</strong> ${p.contractor || '-'}</div>
                    </div>
                    <div style="background: #f1f5f9; padding: 8px 10px; border-radius: 6px; margin-bottom: 10px;">
                        <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 4px;">
                            <span>ผลงานจริง: <strong style="color: ${color}; font-size: 12px;">${prog.actual}%</strong></span>
                            <span style="color: #64748b;">แผนงาน: ${prog.plan}%</span>
                        </div>
                        <div style="height: 6px; background: #e2e8f0; border-radius: 3px; overflow: hidden; position: relative;">
                            <div style="height: 100%; width: ${prog.plan}%; background: #94a3b8; position: absolute; top:0; left:0;"></div>
                            <div style="height: 100%; width: ${prog.actual}%; background: ${color}; position: absolute; top:0; left:0;"></div>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
                        <button type="button" class="btn btn-primary" onclick="viewProjectDetails('${p.id}')" style="padding: 7px 10px; font-size: 11.5px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 5px;">
                            <i class="fa-solid fa-eye"></i> รายละเอียด
                        </button>
                        <a href="${googleNavUrl}" target="_blank" class="btn" style="padding: 7px 10px; font-size: 11.5px; font-weight: 600; background: #10B981; color: white; display: flex; align-items: center; justify-content: center; gap: 5px; text-decoration: none; border-radius: 6px;">
                            <i class="fa-solid fa-diamond-turn-right"></i> นำทาง GPS
                        </a>
                    </div>
                </div>
            `;

            if (tData && tData.hasFullRoute && tData.end) {
                const poly = addTransmissionCorridorPolylines(markersLayer, tData.path, color, { weightCore: 4.8 });
                if (poly) {
                    poly.bindPopup(popupContent, { maxWidth: 330, className: 'gis-pea-popup' });
                    poly.bindTooltip(`⚡ ${shortName} (${tData.distanceKm.toFixed(2)} กม.)`, { sticky: true });
                }

                const startIcon = createCustomMarkerIcon(color, isCompleted, false, 'A');
                const endIcon = createCustomMarkerIcon(color, isCompleted, false, 'B');
                const startMarker = L.marker([tData.start.lat, tData.start.lng], { icon: startIcon });
                const endMarker = L.marker([tData.end.lat, tData.end.lng], { icon: endIcon });

                const tooltipHtml = `
                    <div class="gis-station-badge" style="border-left: 3.5px solid ${color};">
                        <div class="gis-badge-title">
                            <i class="fa-solid fa-route" style="color: ${color}; margin-right: 4px;"></i>
                            <strong>${shortName}</strong>
                        </div>
                        <div class="gis-badge-meta">
                            <span class="gis-badge-pill" style="background: ${color}20; color: ${color};">
                                ${prog.actual}%
                            </span>
                            <span class="gis-badge-status">${tData.distanceKm.toFixed(2)} กม. • ${label}</span>
                        </div>
                    </div>
                `;
                startMarker.bindTooltip(tooltipHtml, {
                    permanent: true,
                    direction: 'bottom',
                    offset: [0, 6],
                    className: 'gis-station-tooltip'
                });
                endMarker.bindTooltip(`จุดสิ้นสุด (B): ${shortName}`, { direction: 'top', offset: [0, -34] });

                startMarker.bindPopup(popupContent, { maxWidth: 330, className: 'gis-pea-popup' });
                endMarker.bindPopup(popupContent, { maxWidth: 330, className: 'gis-pea-popup' });

                markersLayer.addLayer(startMarker);
                markersLayer.addLayer(endMarker);

                stationMarkersMap[p.id] = startMarker;
                stationCoordsMap[p.id] = {
                    lat: tData.start.lat,
                    lng: tData.start.lng,
                    project: p,
                    routeBounds: tData.path
                };
                tData.path.forEach(pt => bounds.push(pt));
            } else {
                stationCoordsMap[p.id] = { lat, lng, project: p };
                const icon = createCustomMarkerIcon(color, isCompleted);
                const tooltipHtml = `
                    <div class="gis-station-badge" style="border-left: 3.5px solid ${color};">
                        <div class="gis-badge-title">
                            <i class="fa-solid ${isTLine ? 'fa-tower-broadcast' : 'fa-bolt'}" style="color: ${color}; margin-right: 4px;"></i>
                            <strong>${shortName}</strong>
                        </div>
                        <div class="gis-badge-meta">
                            <span class="gis-badge-pill" style="background: ${color}20; color: ${color};">
                                ${prog.actual}%
                            </span>
                            <span class="gis-badge-status">${label}</span>
                        </div>
                    </div>
                `;

                const marker = L.marker([lat, lng], { icon: icon });
                marker.bindTooltip(tooltipHtml, {
                    permanent: true,
                    direction: 'bottom',
                    offset: [0, 6],
                    className: 'gis-station-tooltip'
                });
                marker.bindPopup(popupContent, {
                    maxWidth: 320,
                    className: 'gis-pea-popup'
                });

                markersLayer.addLayer(marker);
                stationMarkersMap[p.id] = marker;
                bounds.push([lat, lng]);
            }
        });

        setTimeout(() => {
            if (map) map.invalidateSize();
        }, 50);

        if (bounds.length > 0) {
            setTimeout(() => {
                if (map) {
                    map.invalidateSize();
                    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
                }
            }, 200);
        } else {
            setTimeout(() => {
                if (map) map.invalidateSize();
            }, 200);
        }
    };

    /**
     * คัดลอกพิกัด GPS ไปยังคลิปบอร์ด
     */
    window.copyStationCoordinates = function (coordsText) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(coordsText).then(() => {
                alert(`คัดลอกพิกัด "${coordsText}" เรียบร้อยแล้ว`);
            }).catch(() => {
                prompt('คัดลอกพิกัด GPS:', coordsText);
            });
        } else {
            prompt('คัดลอกพิกัด GPS:', coordsText);
        }
    };

    /**
     * เรนเดอร์แผนที่เฉพาะโครงการ ในหน้า Project Details (Tab: ตำแหน่งสถานี / แนวสายส่ง 115 kV)
     */
    window.renderProjectDetailMap = function (project = null) {
        const p = project || window.currentProjectViewData;
        const container = document.getElementById('projectDetailMapContainer');
        if (!container || !p) return;
        if (typeof L === 'undefined') {
            if (typeof window.ensureLeaflet === 'function') {
                window.ensureLeaflet().then(() => window.renderProjectDetailMap(p)).catch(() => { });
            }
            return;
        }

        const isTLine = isTransLineWorkType(p);
        const tData = isTLine ? resolveTransmissionLineData(p, 0) : null;
        const { lat, lng } = (tData && tData.start) ? tData.start : resolveProjectCoordinates(p, 0);
        const { color, isCompleted, label } = getProjectStatusColor(p);
        const shortName = cleanStationShortName(p.name, isTLine);
        const googleNavUrl = buildGoogleMapsRouteUrl(tData, lat, lng);

        const titleEl = document.getElementById('detailMapStationTitle');
        const primaryCoordLabelEl = document.getElementById('detailMapPrimaryCoordLabel');
        const coordsEl = document.getElementById('detailMapStationCoords');
        const statusEl = document.getElementById('detailMapStationStatus');
        const routeMetaEl = document.getElementById('detailMapRouteMeta');
        const editRouteBtn = document.getElementById('detailMapEditRouteBtn');
        const navBtn = document.getElementById('detailMapNavBtn');
        const copyBtn = document.getElementById('detailMapCopyBtn');

        if (titleEl) titleEl.textContent = p.name;
        if (statusEl) {
            statusEl.innerHTML = `<span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${color}; margin-right: 5px;"></span>${label}`;
        }
        if (navBtn) {
            navBtn.href = googleNavUrl;
            navBtn.innerHTML = isTLine && tData?.hasFullRoute
                ? `<i class="fa-solid fa-route"></i> นำทางแนวสายส่งใน Google Maps`
                : `<i class="fa-solid fa-diamond-turn-right"></i> เปิดนำทางใน Google Maps`;
        }

        const isAdminRole = String(window.authenticatedRole || window.currentRole || '').toLowerCase() === 'admin';
        if (editRouteBtn) {
            editRouteBtn.style.display = (isTLine && isAdminRole) ? 'inline-flex' : 'none';
        }

        if (isTLine && tData && tData.hasFullRoute && tData.end) {
            if (primaryCoordLabelEl) primaryCoordLabelEl.textContent = 'จุดเริ่มต้น (A):';
            if (coordsEl) coordsEl.textContent = `${tData.start.lat.toFixed(6)}, ${tData.start.lng.toFixed(6)}`;
            if (routeMetaEl) {
                routeMetaEl.style.display = 'flex';
                const modeTxt = tData.mode === 'road' ? 'ตามแนวถนน' : 'แนวเส้นตรง';
                const roadTxt = tData.roadSummary ? ` • ถนน: <strong>${tData.roadSummary}</strong>` : '';
                routeMetaEl.innerHTML = `
                    <span><i class="fa-solid fa-flag-checkered" style="color: #2563eb;"></i> จุดสิ้นสุด (B): <strong style="color: #1e293b;">${tData.end.lat.toFixed(6)}, ${tData.end.lng.toFixed(6)}</strong></span>
                    <span><i class="fa-solid fa-route" style="color: var(--pea-purple);"></i> รูปแบบ: <strong>${modeTxt}</strong></span>
                    <span><i class="fa-solid fa-ruler-horizontal" style="color: #059669;"></i> ระยะทางแนวสายส่ง: <strong style="color: #059669;">${tData.distanceKm.toFixed(2)} กม.</strong>${roadTxt}</span>
                `;
            }
            const copyStr = `A: ${tData.start.lat.toFixed(6)}, ${tData.start.lng.toFixed(6)} -> B: ${tData.end.lat.toFixed(6)}, ${tData.end.lng.toFixed(6)}`;
            if (copyBtn) copyBtn.setAttribute('onclick', `copyStationCoordinates('${copyStr}')`);
        } else {
            if (primaryCoordLabelEl) primaryCoordLabelEl.textContent = isTLine ? 'จุดเริ่มต้น:' : 'พิกัด:';
            if (coordsEl) coordsEl.textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
            if (routeMetaEl) {
                if (isTLine) {
                    routeMetaEl.style.display = 'flex';
                    routeMetaEl.innerHTML = `<span style="color:#d97706;"><i class="fa-solid fa-circle-info"></i> ยังไม่ได้ระบุพิกัดจุดสิ้นสุด (B) ของแนวสายส่ง — สามารถกำหนดจุดเริ่มต้น จุดสิ้นสุด และเลือกเส้นทางตามแนวถนนได้จากเมนูแก้ไขโครงการ</span>`;
                } else {
                    routeMetaEl.style.display = 'none';
                    routeMetaEl.innerHTML = '';
                }
            }
            if (copyBtn) copyBtn.setAttribute('onclick', `copyStationCoordinates('${lat.toFixed(6)}, ${lng.toFixed(6)}')`);
        }

        if (!detailMap) {
            detailMap = L.map('projectDetailMapContainer', {
                center: [lat, lng],
                zoom: 15,
                zoomControl: true
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap | PEA PCTS'
            }).addTo(detailMap);

            detailMarkerLayer = L.layerGroup().addTo(detailMap);
        } else {
            detailMarkerLayer.clearLayers();
        }
        window.projectMap = detailMap;

        if (isTLine && tData && tData.hasFullRoute && tData.end) {
            const poly = addTransmissionCorridorPolylines(detailMarkerLayer, tData.path, color, { weightCore: 5.5 });
            if (poly) {
                poly.bindTooltip(`⚡ แนวการก่อสร้างสายส่ง 115 kV • ${tData.distanceKm.toFixed(2)} กม.${tData.roadSummary ? ' (' + tData.roadSummary + ')' : ''}`, {
                    sticky: true
                });
            }

            // Render Start (A) and End (B) Markers
            const startMarker = L.marker([tData.start.lat, tData.start.lng], {
                icon: createCustomMarkerIcon('#10b981', false, true, 'A')
            });
            startMarker.bindTooltip(`
                <div class="gis-station-badge" style="border-left: 3.5px solid #10b981;">
                    <div class="gis-badge-title"><strong>จุดเริ่มต้น (A): ${shortName}</strong></div>
                    <div class="gis-badge-meta"><span>${tData.start.lat.toFixed(5)}, ${tData.start.lng.toFixed(5)}</span></div>
                </div>
            `, { permanent: true, direction: 'bottom', offset: [0, 8], className: 'gis-station-tooltip' });

            const endMarker = L.marker([tData.end.lat, tData.end.lng], {
                icon: createCustomMarkerIcon('#2563eb', isCompleted, true, 'B')
            });
            endMarker.bindTooltip(`
                <div class="gis-station-badge" style="border-left: 3.5px solid #2563eb;">
                    <div class="gis-badge-title"><strong>จุดสิ้นสุด (B) • ${tData.distanceKm.toFixed(2)} กม.</strong></div>
                    <div class="gis-badge-meta"><span>${tData.end.lat.toFixed(5)}, ${tData.end.lng.toFixed(5)}</span></div>
                </div>
            `, { permanent: true, direction: 'bottom', offset: [0, 8], className: 'gis-station-tooltip' });

            detailMarkerLayer.addLayer(startMarker);
            detailMarkerLayer.addLayer(endMarker);

            // Render Pole Matrix towers along the line if available
            if (Array.isArray(p.towers) && p.towers.length > 0) {
                p.towers.forEach(tw => {
                    const twLat = parseFloat(tw.latitude);
                    const twLng = parseFloat(tw.longitude);
                    if (!isValidLatLng(twLat, twLng)) return;
                    const isDone = tw.foundation === 'done' && tw.erection === 'done' && tw.stringing === 'done' && tw.testing === 'done';
                    const isBlocked = tw.foundation === 'blocked' || tw.erection === 'blocked' || tw.stringing === 'blocked' || tw.testing === 'blocked';
                    const twColor = isBlocked ? '#ef4444' : (isDone ? '#10b981' : '#f59e0b');
                    const twDot = L.circleMarker([twLat, twLng], {
                        radius: 5,
                        color: '#ffffff',
                        weight: 1.5,
                        fillColor: twColor,
                        fillOpacity: 0.95
                    });
                    twDot.bindPopup(`<strong>เสาสายส่ง ${tw.towerNo || tw.id}</strong> (${tw.type || '-'})<br>${tw.span || ''}<br>พิกัด: ${twLat.toFixed(6)}, ${twLng.toFixed(6)}`);
                    detailMarkerLayer.addLayer(twDot);
                });
            }

            setTimeout(() => {
                detailMap.invalidateSize();
                detailMap.fitBounds(tData.path, { padding: [45, 45], maxZoom: 16 });
            }, 120);
        } else {
            const icon = createCustomMarkerIcon(color, isCompleted, true);
            const marker = L.marker([lat, lng], { icon: icon });

            marker.bindTooltip(`
                <div class="gis-station-badge" style="border-left: 3.5px solid ${color};">
                    <div class="gis-badge-title">
                        <i class="fa-solid ${isTLine ? 'fa-tower-broadcast' : 'fa-bolt'}" style="color: ${color}; margin-right: 4px;"></i>
                        <strong>${shortName}</strong>
                    </div>
                    <div class="gis-badge-meta">
                        <span style="color: #64748b;">${lat.toFixed(5)}, ${lng.toFixed(5)}</span>
                    </div>
                </div>
            `, {
                permanent: true,
                direction: 'bottom',
                offset: [0, 8],
                className: 'gis-station-tooltip'
            });

            const circle = L.circle([lat, lng], {
                radius: 300,
                color: color,
                fillColor: color,
                fillOpacity: 0.12,
                weight: 2,
                dashArray: '4, 4'
            });

            detailMarkerLayer.addLayer(circle);
            detailMarkerLayer.addLayer(marker);

            setTimeout(() => {
                detailMap.invalidateSize();
                detailMap.setView([lat, lng], 15);
            }, 120);
        }
    };

    /**
     * ฟิลเตอร์ Marker บนแผนที่ตามคำค้นหา
     */
    window.filterGisMapByQuery = function (query = '') {
        window.gisSearchQuery = (query || '').trim().toLowerCase();
        window.renderGisMap();
    };

})();

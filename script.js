let teams = [];
let lastResultGroups = [];

const teamInput = document.getElementById('teamInput');
const addBtn = document.getElementById('addBtn');
const bulkInput = document.getElementById('bulkInput');
const bulkAddBtn = document.getElementById('bulkAddBtn');
const teamCount = document.getElementById('teamCount');
const clearBtn = document.getElementById('clearBtn');
const teamList = document.getElementById('teamList');
const modeSelect = document.getElementById('modeSelect');
const drawBtn = document.getElementById('drawBtn');
const resultSection = document.getElementById('resultSection');
const reDrawBtn = document.getElementById('reDrawBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const printBtn = document.getElementById('printBtn');
const modeNote = document.getElementById('modeNote');
const groupsContainer = document.getElementById('groupsContainer');

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function renderTeams() {
    teamList.innerHTML = '';
    teamCount.textContent = teams.length;

    teams.forEach((team, index) => {
        const li = document.createElement('li');
        li.className = 'team-tag';
        li.innerHTML = `
            <span>${escapeHtml(team)}</span>
            <button type="button" title="Xóa đội" aria-label="Xóa đội ${escapeHtml(team)}">&times;</button>
        `;
        li.querySelector('button').addEventListener('click', () => {
            teams.splice(index, 1);
            renderTeams();
        });
        teamList.appendChild(li);
    });
}

function addSingleTeam() {
    const name = teamInput.value.trim();
    if (!name) return;

    const exists = teams.some(t => t.toLowerCase() === name.toLowerCase());
    if (exists) {
        alert(`Đội "${name}" đã có trong danh sách!`);
        teamInput.focus();
        return;
    }

    teams.push(name);
    teamInput.value = '';
    teamInput.focus();
    renderTeams();
}

function addBulkTeams() {
    const lines = bulkInput.value
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    if (lines.length === 0) return;

    lines.forEach(name => {
        const exists = teams.some(t => t.toLowerCase() === name.toLowerCase());
        if (!exists) {
            teams.push(name);
        }
    });

    bulkInput.value = '';
    renderTeams();
}

function splitIntoGroups(shuffledTeams, numGroups) {
    const groupNames = ['Bảng A', 'Bảng B', 'Bảng C', 'Bảng D'];
    const groups = Array.from({ length: numGroups }, (_, i) => ({
        name: numGroups === 1 ? 'Bảng đấu (Đá vòng tròn)' : groupNames[i] || `Bảng ${i + 1}`,
        teams: [],
        schedule: []
    }));

    shuffledTeams.forEach((team, idx) => {
        groups[idx % numGroups].teams.push(team);
    });

    groups.forEach(group => {
        group.schedule = generateRoundRobin(group.teams);
    });

    return groups;
}

// Xếp vòng tròn 1 lượt nhưng TRỘN NGẪU NHIÊN thứ tự trận đấu (để tự nhiên có thể xảy ra đá 2 trận liên tiếp)
function generateRoundRobin(groupTeams) {
    const list = [...groupTeams];
    const BYE = '__BYE__';
    if (list.length % 2 === 1) list.push(BYE);

    const n = list.length;
    const rounds = n - 1;
    const half = n / 2;
    const schedule = [];

    for (let r = 0; r < rounds; r++) {
        let matches = [];
        let byeTeam = null;

        for (let i = 0; i < half; i++) {
            const home = list[i];
            const away = list[n - 1 - i];
            if (home === BYE) {
                byeTeam = away;
            } else if (away === BYE) {
                byeTeam = home;
            } else {
                matches.push({ home, away, time: '', backToBackTeams: [] });
            }
        }

        // Trộn ngẫu nhiên thứ tự các trận trong vòng
        matches = shuffle(matches);

        schedule.push({ round: r + 1, matches, byeTeam });
        list.splice(1, 0, list.pop());
    }

    // Kiểm tra và đánh dấu các đội phải đá 2 trận liên tiếp (khi chuyển từ vòng trước sang vòng sau)
    let prevMatchTeams = new Set();
    schedule.forEach(roundObj => {
        roundObj.matches.forEach(m => {
            const b2b = [];
            if (prevMatchTeams.has(m.home)) b2b.push(m.home);
            if (prevMatchTeams.has(m.away)) b2b.push(m.away);
            m.backToBackTeams = b2b;
            prevMatchTeams = new Set([m.home, m.away]);
        });
    });

    return schedule;
}

function drawAndSchedule() {
    if (teams.length < 2) {
        alert('Vui lòng nhập ít nhất 2 đội bóng để bốc thăm!');
        return;
    }

    const mode = modeSelect.value;
    let numGroups = 1;
    let noteText = '';

    if (mode === 'auto') {
        if (teams.length >= 6) {
            numGroups = 2;
            noteText = `Chế độ tự động: ${teams.length} đội được chia đều thành 2 bảng (Bảng A & B), mỗi bảng đá vòng tròn 1 lượt.`;
        } else {
            numGroups = 1;
            noteText = `Chế độ tự động: ${teams.length} đội đá vòng tròn 1 lượt tính điểm trong 1 bảng.`;
        }
    } else if (mode === 'single') {
        numGroups = 1;
        noteText = `Gom chung 1 bảng: Tất cả ${teams.length} đội đá vòng tròn 1 lượt tính điểm.`;
    } else if (mode === 'two') {
        if (teams.length < 4) {
            alert('Cần ít nhất 4 đội để chia 2 bảng (mỗi bảng tối thiểu 2 đội)!');
            return;
        }
        numGroups = 2;
        noteText = `Chia 2 bảng: ${teams.length} đội được bốc ngẫu nhiên vào Bảng A và Bảng B.`;
    } else if (mode === 'four') {
        if (teams.length < 8) {
            alert('Cần ít nhất 8 đội để chia 4 bảng (mỗi bảng tối thiểu 2 đội)!');
            return;
        }
        numGroups = 4;
        noteText = `Chia 4 bảng: ${teams.length} đội được bốc ngẫu nhiên vào 4 bảng A, B, C, D.`;
    }

    const shuffled = shuffle(teams);
    lastResultGroups = splitIntoGroups(shuffled, numGroups);

    modeNote.textContent = noteText;
    resultSection.classList.remove('hidden');
    renderResult();
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateMatchTime(gIdx, rIdx, mIdx, value) {
    if (
        lastResultGroups[gIdx] &&
        lastResultGroups[gIdx].schedule[rIdx] &&
        lastResultGroups[gIdx].schedule[rIdx].matches[mIdx]
    ) {
        lastResultGroups[gIdx].schedule[rIdx].matches[mIdx].time = value;
    }
}

function renderResult() {
    groupsContainer.innerHTML = '';

    lastResultGroups.forEach((group, gIdx) => {
        const card = document.createElement('div');
        card.className = 'group-card';

        // Đếm xem trong bảng này có bao nhiêu lượt bị đá 2 trận liên tiếp
        const b2bCount = group.schedule.reduce((sum, r) => {
            return sum + r.matches.filter(m => m.backToBackTeams.length > 0).length;
        }, 0);

        const header = document.createElement('div');
        header.innerHTML = `
            <div class="group-title">${group.name} (${group.teams.length} đội)</div>
            <div class="group-teams">
                Các đội: <strong>${group.teams.map(escapeHtml).join(', ')}</strong>
                ${b2bCount > 0 
                    ? `<br><span style="color:#b45309;font-size:0.85rem;">⚠️ Kết quả bốc ngẫu nhiên có <strong>${b2bCount}</strong> cặp dính đá 2 trận liên tiếp.</span>` 
                    : `<br><span style="color:#15803d;font-size:0.85rem;">✅ Lịch bốc ngẫu nhiên này không có đội nào đá 2 trận liên tiếp.</span>`}
            </div>
        `;
        card.appendChild(header);

        group.schedule.forEach((roundObj, rIdx) => {
            const roundDiv = document.createElement('div');
            roundDiv.className = 'round-block';
            roundDiv.innerHTML = `<div class="round-title">Lượt / Vòng ${roundObj.round}</div>`;

            roundObj.matches.forEach((m, mIdx) => {
                const row = document.createElement('div');
                row.className = 'match-row';
                const b2bBadge = m.backToBackTeams.length > 0
                    ? `<div style="grid-column: 1 / -1; font-size: 0.8rem; color: #b45309; background: #fef3c7; padding: 2px 8px; border-radius: 4px;">
                        ⚡ Đá liên tiếp: ${m.backToBackTeams.map(escapeHtml).join(', ')}
                       </div>`
                    : '';

                row.innerHTML = `
                    <div class="team-home">${escapeHtml(m.home)}</div>
                    <div class="vs">VS</div>
                    <div class="team-away">${escapeHtml(m.away)}</div>
                    <input type="text" class="time-input" placeholder="Giờ / Ngày / Sân..." value="${escapeHtml(m.time)}"
                        oninput="updateMatchTime(${gIdx}, ${rIdx}, ${mIdx}, this.value)">
                    ${b2bBadge}
                `;
                roundDiv.appendChild(row);
            });

            if (roundObj.byeTeam) {
                const bye = document.createElement('div');
                bye.className = 'bye-note';
                bye.textContent = `Nghỉ lượt này: ${roundObj.byeTeam}`;
                roundDiv.appendChild(bye);
            }

            card.appendChild(roundDiv);
        });

        groupsContainer.appendChild(card);
    });
}

function exportCsv() {
    if (!lastResultGroups.length) return;

    const csvEscape = val => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = [['Bảng', 'Vòng', 'Đội 1', 'Đội 2', 'Thời gian / Sân', 'Ghi chú']];

    lastResultGroups.forEach(group => {
        group.schedule.forEach(roundObj => {
            roundObj.matches.forEach(m => {
                const note = m.backToBackTeams.length > 0
                    ? `Đá liên tiếp: ${m.backToBackTeams.join(', ')}`
                    : '';
                rows.push([group.name, `Vòng ${roundObj.round}`, m.home, m.away, m.time, note]);
            });
            if (roundObj.byeTeam) {
                rows.push([group.name, `Vòng ${roundObj.round}`, roundObj.byeTeam, '(Nghỉ)', '', 'Nghỉ lượt này']);
            }
        });
    });

    const csvContent = '\uFEFF' + rows.map(r => r.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lich-thi-dau.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Gắn sự kiện cho các nút
addBtn.addEventListener('click', addSingleTeam);
teamInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
        e.preventDefault();
        addSingleTeam();
    }
});

bulkAddBtn.addEventListener('click', addBulkTeams);

clearBtn.addEventListener('click', () => {
    teams = [];
    lastResultGroups = [];
    renderTeams();
    resultSection.classList.add('hidden');
});

drawBtn.addEventListener('click', drawAndSchedule);
reDrawBtn.addEventListener('click', drawAndSchedule);
exportCsvBtn.addEventListener('click', exportCsv);
printBtn.addEventListener('click', () => window.print());

renderTeams();

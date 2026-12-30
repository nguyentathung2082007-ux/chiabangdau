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

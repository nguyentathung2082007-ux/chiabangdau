<script setup>
import { reactive } from 'vue'
import { calculateStandings } from '../utils/standings'

const props = defineProps({
  groups: {
    type: Array,
    required: true
  },
  manualGroups: {
    type: Array,
    required: true
  },
  standingsSource: {
    type: String,
    default: 'draw' // 'draw' | 'manual'
  },
  ruleSet: {
    type: String,
    default: 'fifa'
  },
  allowPenalty: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits([
  'update:ruleSet',
  'update:allowPenalty',
  'update:standingsSource',
  'update:manualGroups',
  'go-to-draw',
  'reset-scores'
])

// State tạm cho ô nhập thêm đội & chọn cặp đấu của từng bảng thủ công
const newTeamInputs = reactive({})
const newMatchDrafts = reactive({})

function createEmptyMatch(home = '', away = '') {
  return {
    id: Date.now() + Math.random(),
    home,
    away,
    homeGoals: '',
    awayGoals: '',
    homePen: '',
    awayPen: '',
    homeYellow: '',
    homeRed: '',
    awayYellow: '',
    awayRed: ''
  }
}

function getDraft(group) {
  if (!newMatchDrafts[group.id]) {
    newMatchDrafts[group.id] = {
      home: group.teams[0] || '',
      away: group.teams[1] || ''
    }
  }
  return newMatchDrafts[group.id]
}

function applyPreset(preset) {
  if (
    props.manualGroups.length > 0 &&
    !confirm('Tạo mẫu mới sẽ thay thế các bảng đang nhập thủ công hiện tại. Bạn có muốn tiếp tục không?')
  ) {
    return
  }

  const baseId = Date.now()
  let nextGroups = []

  if (preset === '4teams') {
    nextGroups = [
      {
        id: baseId + 1,
        name: 'Bảng đấu (Tứ hùng 4 đội)',
        teams: ['Đội 1', 'Đội 2', 'Đội 3', 'Đội 4'],
        matches: []
      }
    ]
  } else if (preset === '5teams') {
    nextGroups = [
      {
        id: baseId + 1,
        name: 'Bảng đấu (5 đội xoay điểm)',
        teams: ['Đội 1', 'Đội 2', 'Đội 3', 'Đội 4', 'Đội 5'],
        matches: []
      }
    ]
  } else if (preset === '2groups') {
    nextGroups = [
      {
        id: baseId + 1,
        name: 'Bảng A',
        teams: ['Đội A1', 'Đội A2', 'Đội A3'],
        matches: []
      },
      {
        id: baseId + 2,
        name: 'Bảng B',
        teams: ['Đội B1', 'Đội B2', 'Đội B3'],
        matches: []
      }
    ]
  } else if (preset === '4groups') {
    nextGroups = ['A', 'B', 'C', 'D'].map((letter, idx) => ({
      id: baseId + idx + 1,
      name: `Bảng ${letter}`,
      teams: [`Đội ${letter}1`, `Đội ${letter}2`, `Đội ${letter}3`],
      matches: []
    }))
  }

  emit('update:manualGroups', nextGroups)
}

function addManualGroup() {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  const idx = props.manualGroups.length
  const name = letters[idx] ? `Bảng ${letters[idx]}` : `Bảng ${idx + 1}`
  const next = [
    ...props.manualGroups,
    {
      id: Date.now() + Math.random(),
      name,
      teams: ['Đội 1', 'Đội 2', 'Đội 3'],
      matches: []
    }
  ]
  emit('update:manualGroups', next)
}

function removeManualGroup(groupId) {
  if (!confirm('Bạn có chắc muốn xóa bảng này không?')) return
  emit(
    'update:manualGroups',
    props.manualGroups.filter((g) => g.id !== groupId)
  )
}

function addManualTeam(group) {
  const name = (newTeamInputs[group.id] || '').trim()
  if (!name) return
  if (group.teams.some((t) => t.toLowerCase() === name.toLowerCase())) {
    alert(`Đội "${name}" đã có trong ${group.name}!`)
    return
  }
  group.teams.push(name)
  newTeamInputs[group.id] = ''

  const draft = getDraft(group)
  if (!draft.home) draft.home = name
  else if (!draft.away && draft.home !== name) draft.away = name
}

function renameManualTeam(group, idx, newRawName) {
  const oldName = group.teams[idx]
  const newName = newRawName.trim()
  if (!newName || newName === oldName) return
  if (group.teams.some((t, i) => i !== idx && t.toLowerCase() === newName.toLowerCase())) {
    alert(`Tên đội "${newName}" bị trùng trong ${group.name}!`)
    return
  }
  group.teams[idx] = newName
  // Đồng bộ tên đội mới vào tất cả các trận đã nhập trong bảng
  group.matches.forEach((m) => {
    if (m.home === oldName) m.home = newName
    if (m.away === oldName) m.away = newName
  })
  const draft = getDraft(group)
  if (draft.home === oldName) draft.home = newName
  if (draft.away === oldName) draft.away = newName
}

function removeManualTeam(group, idx) {
  const removed = group.teams[idx]
  group.teams.splice(idx, 1)
  group.matches = group.matches.filter((m) => m.home !== removed && m.away !== removed)
  const draft = getDraft(group)
  if (draft.home === removed) draft.home = group.teams[0] || ''
  if (draft.away === removed) draft.away = group.teams[1] || ''
}

function addManualMatch(group) {
  const draft = getDraft(group)
  if (!draft.home || !draft.away) {
    alert('Vui lòng chọn đủ 2 đội đối đầu!')
    return
  }
  if (draft.home === draft.away) {
    alert('Không thể chọn cùng 1 đội tự đá với chính mình!')
    return
  }
  group.matches.push(createEmptyMatch(draft.home, draft.away))
}

function generateAllPairsForManualGroup(group) {
  if (group.teams.length < 2) {
    alert('Cần ít nhất 2 đội trong bảng để tạo cặp đấu!')
    return
  }
  const existingKeys = new Set(
    group.matches.map((m) => [m.home, m.away].sort().join('|||'))
  )
  let added = 0
  for (let i = 0; i < group.teams.length; i++) {
    for (let j = i + 1; j < group.teams.length; j++) {
      const a = group.teams[i]
      const b = group.teams[j]
      const key = [a, b].sort().join('|||')
      if (!existingKeys.has(key)) {
        group.matches.push(createEmptyMatch(a, b))
        existingKeys.add(key)
        added++
      }
    }
  }
  if (added === 0) {
    alert('Tất cả các cặp đấu vòng tròn 1 lượt trong bảng này đã được tạo đủ!')
  }
}

function removeManualMatch(group, matchId) {
  group.matches = group.matches.filter((m) => m.id !== matchId)
}

function getDrawGroupMatches(group) {
  const list = []
  group.schedule.forEach((roundObj) => {
    roundObj.matches.forEach((m) => {
      list.push(m)
    })
  })
  return list
}

function getDrawStandings(group) {
  return calculateStandings(
    group.teams,
    getDrawGroupMatches(group),
    props.ruleSet,
    props.allowPenalty
  )
}

function getManualStandings(group) {
  return calculateStandings(
    group.teams,
    group.matches,
    props.ruleSet,
    props.allowPenalty
  )
}

function isDrawScore(match) {
  if (
    match.homeGoals === '' ||
    match.homeGoals === null ||
    match.homeGoals === undefined ||
    match.awayGoals === '' ||
    match.awayGoals === null ||
    match.awayGoals === undefined
  ) {
    return false
  }
  const h = Number(match.homeGoals)
  const a = Number(match.awayGoals)
  return Number.isFinite(h) && Number.isFinite(a) && h >= 0 && a >= 0 && h === a
}

function formatGD(gd) {
  if (gd > 0) return `+${gd}`
  return String(gd)
}

function getRankMedal(rank) {
  if (rank === 1) return '🥇'
  if (rank === 2) return '🥈'
  if (rank === 3) return '🥉'
  return rank
}

function printStandings() {
  window.print()
}
</script>

<template>
  <div class="standings-tab">
    <section class="panel settings-panel">
      <div class="result-header">
        <h2>🏆 Tính Điểm & Bảng Xếp Hạng (FIFA / VietFootball)</h2>
        <div
          class="actions"
          v-if="(standingsSource === 'draw' && groups.length > 0) || (standingsSource === 'manual' && manualGroups.length > 0)"
        >
          <button type="button" class="btn outline" @click="printStandings">🖨 In BXH</button>
          <button type="button" class="btn danger-outline" @click="emit('reset-scores')">
            🗑 Xóa tỷ số & thẻ
          </button>
        </div>
      </div>

      <!-- Chọn nguồn dữ liệu: Đã bốc thăm vs Chưa bốc thăm (Tự điền đội đối đầu) -->
      <div class="source-switcher">
        <button
          type="button"
          class="source-btn"
          :class="{ active: standingsSource === 'draw' }"
          @click="emit('update:standingsSource', 'draw')"
        >
          🎲 Dùng lịch đã bốc thăm
        </button>
        <button
          type="button"
          class="source-btn"
          :class="{ active: standingsSource === 'manual' }"
          @click="emit('update:standingsSource', 'manual')"
        >
          ✍️ Chưa bốc thăm (Tự điền đội & cặp đấu)
        </button>
      </div>

      <div class="rules-controls">
        <div class="options-row">
          <label for="ruleSetSelect"><strong>Luật xét xếp hạng:</strong></label>
          <select
            id="ruleSetSelect"
            :value="ruleSet"
            @change="emit('update:ruleSet', $event.target.value)"
          >
            <option value="fifa">
              Luật FIFA (Điểm → Hiệu số → Bàn thắng → Đối đầu → Thẻ phạt)
            </option>
            <option value="vietfootball">
              Luật VietFootball / VFF (Điểm → Đối đầu → Hiệu số → Bàn thắng → Thẻ phạt)
            </option>
          </select>
        </div>

        <label class="checkbox-row">
          <input
            type="checkbox"
            :checked="allowPenalty"
            @change="emit('update:allowPenalty', $event.target.checked)"
          />
          <span>
            Cho phép đá <strong>Penalty</strong> khi hòa (<strong>Thắng Pen: 2 điểm</strong>,
            <strong>Thua Pen: 1 điểm</strong> bằng điểm hòa)
          </span>
        </label>

        <details class="rules-guide">
          <summary>📖 Xem chi tiết luật tính điểm & xét hiệu số (Tứ hùng / 5 đội / Chia bảng)</summary>
          <div class="rules-guide-body">
            <p><strong>1. Cách tính điểm từng trận:</strong></p>
            <ul>
              <li>Thắng trong thời gian chính thức: <strong>3 điểm</strong></li>
              <li>Hòa (không đá Penalty): <strong>1 điểm</strong></li>
              <li>
                Nếu hòa và đá Penalty: <strong>Thắng Penalty = 2 điểm</strong>,
                <strong>Thua Penalty = 1 điểm</strong> (bàn thắng luân lưu không cộng vào hiệu số bàn thắng).
              </li>
              <li>Thua trong thời gian chính thức: <strong>0 điểm</strong></li>
            </ul>

            <p><strong>2. Thứ tự ưu tiên xét xếp hạng khi bằng điểm:</strong></p>
            <ul>
              <li>
                <strong>Luật FIFA:</strong> (1) Tổng điểm → (2) Hiệu số bàn thắng/bại toàn bảng (HS) →
                (3) Tổng bàn thắng toàn bảng (BT) → (4) Thành tích đối đầu trực tiếp (Điểm → HS → BT giữa các đội bằng điểm) →
                (5) Chỉ số thẻ phạt Fair-Play → (6) Bốc thăm.
              </li>
              <li>
                <strong>Luật VietFootball / VFF (phổ biến giải 7 người, Tứ hùng, 5 đội):</strong>
                (1) Tổng điểm → (2) Thành tích đối đầu trực tiếp (Điểm → HS → BT giữa các đội bằng điểm) →
                (3) Hiệu số bàn thắng/bại toàn bảng (HS) → (4) Tổng bàn thắng toàn bảng (BT) →
                (5) Chỉ số thẻ phạt Fair-Play → (6) Bốc thăm.
              </li>
            </ul>

            <p><strong>3. Chỉ số thẻ phạt (Fair-Play):</strong></p>
            <ul>
              <li>Mỗi <strong>Thẻ vàng (🟨) = -1 điểm</strong>; mỗi <strong>Thẻ đỏ (🟥) = -3 điểm</strong>.</li>
              <li>Đội có điểm Fair-Play cao hơn (tức bị trừ ít thẻ hơn) sẽ xếp trên.</li>
            </ul>
          </div>
        </details>
      </div>
    </section>

    <!-- ========================================================= -->
    <!-- CHẾ ĐỘ 1: DÙNG LỊCH ĐÃ BỐC THĂM TỪ TAB 1                 -->
    <!-- ========================================================= -->
    <template v-if="standingsSource === 'draw'">
      <section v-if="groups.length === 0" class="panel empty-standings">
        <p>
          Chưa có lịch bốc thăm nào. Bạn có thể sang tab <strong>Bốc Thăm & Xếp Lịch</strong>,
          hoặc chuyển sang mục <strong>Chưa bốc thăm (Tự điền đội & cặp đấu)</strong> ở ngay bên trên!
        </p>
        <div class="empty-actions">
          <button type="button" class="btn primary" @click="emit('go-to-draw')">
            ← Sang tab Bốc Thăm & Xếp Lịch
          </button>
          <button
            type="button"
            class="btn success"
            @click="emit('update:standingsSource', 'manual')"
          >
            ✍️ Tự điền đội & cặp đấu ngay
          </button>
        </div>
      </section>

      <section v-for="(group, gIdx) in groups" :key="gIdx" class="panel group-standings-panel">
        <div class="group-title">
          {{ group.name }} — Bảng Xếp Hạng ({{ group.teams.length }} đội)
        </div>

        <div class="table-wrap">
          <table class="standings-table">
            <thead>
              <tr>
                <th class="col-center">Hạng</th>
                <th class="col-left">Đội bóng</th>
                <th class="col-center" title="Số trận đã đấu">Trận</th>
                <th class="col-center" title="Thắng (3 điểm)">T</th>
                <th v-if="allowPenalty" class="col-center" title="Thắng Penalty (2 điểm)">TP</th>
                <th class="col-center" title="Hòa / Thua Penalty (1 điểm)">
                  {{ allowPenalty ? 'H/BP' : 'H' }}
                </th>
                <th class="col-center" title="Thua (0 điểm)">B</th>
                <th class="col-center" title="Bàn thắng">BT</th>
                <th class="col-center" title="Bàn thua">BB</th>
                <th class="col-center" title="Hiệu số bàn thắng - bàn thua">HS</th>
                <th class="col-center" title="Thẻ vàng / Thẻ đỏ (Điểm Fair-Play)">🟨 / 🟥 (FP)</th>
                <th class="col-center col-pts">Điểm</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in getDrawStandings(group)"
                :key="row.team"
                :class="{
                  'rank-1': row.rank === 1 && row.played > 0,
                  'rank-2': row.rank === 2 && row.played > 0,
                  'rank-3': row.rank === 3 && row.played > 0
                }"
              >
                <td class="col-center rank-cell">{{ getRankMedal(row.rank) }}</td>
                <td class="col-left team-name-cell">
                  <strong>{{ row.team }}</strong>
                  <div v-if="row.tieNote" class="tie-note">{{ row.tieNote }}</div>
                </td>
                <td class="col-center">{{ row.played }}</td>
                <td class="col-center">{{ row.wins }}</td>
                <td v-if="allowPenalty" class="col-center">{{ row.penWins }}</td>
                <td class="col-center">{{ row.draws }}</td>
                <td class="col-center">{{ row.losses }}</td>
                <td class="col-center">{{ row.gf }}</td>
                <td class="col-center">{{ row.ga }}</td>
                <td
                  class="col-center"
                  :class="{ 'gd-pos': row.gd > 0, 'gd-neg': row.gd < 0 }"
                >
                  {{ formatGD(row.gd) }}
                </td>
                <td class="col-center cards-summary-cell">
                  <span class="card-pill yellow">{{ row.yellowCards }}</span>
                  <span class="card-pill red">{{ row.redCards }}</span>
                  <span class="fp-score">({{ row.fairPlay }})</span>
                </td>
                <td class="col-center col-pts">{{ row.points }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="matches-entry-block">
          <h3 class="sub-heading">⚽ Nhập tỷ số & thẻ phạt ({{ group.name }})</h3>
          <div v-for="roundObj in group.schedule" :key="roundObj.round" class="round-block">
            <div class="round-title">Lượt / Vòng {{ roundObj.round }}</div>

            <div
              v-for="(m, mIdx) in roundObj.matches"
              :key="mIdx"
              class="score-match-card"
            >
              <div class="score-main-row">
                <div class="team-home">{{ m.home }}</div>
                <div class="score-inputs">
                  <input
                    v-model="m.homeGoals"
                    type="number"
                    min="0"
                    class="score-input"
                    placeholder="-"
                    :aria-label="`Bàn thắng ${m.home}`"
                  />
                  <span class="score-sep">:</span>
                  <input
                    v-model="m.awayGoals"
                    type="number"
                    min="0"
                    class="score-input"
                    placeholder="-"
                    :aria-label="`Bàn thắng ${m.away}`"
                  />
                </div>
                <div class="team-away">{{ m.away }}</div>
              </div>

              <div v-if="allowPenalty && isDrawScore(m)" class="penalty-row">
                <span class="penalty-label">🎯 Penalty (Thắng 2đ / Thua 1đ):</span>
                <div class="score-inputs">
                  <input
                    v-model="m.homePen"
                    type="number"
                    min="0"
                    class="score-input pen-input"
                    placeholder="Pen"
                    :aria-label="`Penalty ${m.home}`"
                  />
                  <span class="score-sep">:</span>
                  <input
                    v-model="m.awayPen"
                    type="number"
                    min="0"
                    class="score-input pen-input"
                    placeholder="Pen"
                    :aria-label="`Penalty ${m.away}`"
                  />
                </div>
              </div>

              <div class="cards-row">
                <div class="team-cards">
                  <span class="cards-team-label">{{ m.home }}:</span>
                  <label class="card-input-label" title="Thẻ vàng">
                    🟨
                    <input
                      v-model="m.homeYellow"
                      type="number"
                      min="0"
                      class="card-input"
                      placeholder="0"
                    />
                  </label>
                  <label class="card-input-label" title="Thẻ đỏ">
                    🟥
                    <input
                      v-model="m.homeRed"
                      type="number"
                      min="0"
                      class="card-input"
                      placeholder="0"
                    />
                  </label>
                </div>

                <div class="team-cards">
                  <span class="cards-team-label">{{ m.away }}:</span>
                  <label class="card-input-label" title="Thẻ vàng">
                    🟨
                    <input
                      v-model="m.awayYellow"
                      type="number"
                      min="0"
                      class="card-input"
                      placeholder="0"
                    />
                  </label>
                  <label class="card-input-label" title="Thẻ đỏ">
                    🟥
                    <input
                      v-model="m.awayRed"
                      type="number"
                      min="0"
                      class="card-input"
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>

    <!-- ========================================================= -->
    <!-- CHẾ ĐỘ 2: CHƯA BỐC THĂM — TỰ ĐIỀN ĐỘI & CẶP ĐỐI ĐẦU      -->
    <!-- ========================================================= -->
    <template v-else>
      <section class="panel manual-preset-panel">
        <h3 class="sub-heading">📋 Chọn nhanh thể thức (chưa bốc thăm)</h3>
        <p class="history-subtitle">
          Chọn nhanh mô hình giải đấu (4 đội, 5 đội, chia 2 bảng, 4 bảng...), sửa tên đội rồi tự chọn các đội đối đầu để tính điểm & hiệu số ngay.
        </p>
        <div class="preset-buttons">
          <button type="button" class="btn primary btn-sm" @click="applyPreset('4teams')">
            ⚽ Tứ hùng (4 đội)
          </button>
          <button type="button" class="btn primary btn-sm" @click="applyPreset('5teams')">
            ⚽ 5 đội xoay điểm
          </button>
          <button type="button" class="btn secondary btn-sm" @click="applyPreset('2groups')">
            📊 Chia 2 bảng (A & B)
          </button>
          <button type="button" class="btn secondary btn-sm" @click="applyPreset('4groups')">
            📊 Chia 4 bảng (A, B, C, D)
          </button>
          <button type="button" class="btn outline btn-sm" @click="addManualGroup">
            ➕ Thêm 1 bảng mới
          </button>
        </div>
      </section>

      <section v-if="manualGroups.length === 0" class="panel empty-standings">
        <p>Hãy bấm chọn một thể thức ở trên (ví dụ <strong>Tứ hùng 4 đội</strong>, <strong>5 đội xoay điểm</strong>, hoặc <strong>Chia 2 bảng</strong>) để bắt đầu nhập đội và cặp đối đầu!</p>
      </section>

      <section
        v-for="group in manualGroups"
        :key="group.id"
        class="panel group-standings-panel"
      >
        <div class="manual-group-header">
          <input
            v-model="group.name"
            type="text"
            class="group-name-input"
            placeholder="Tên bảng đấu..."
          />
          <button
            type="button"
            class="btn danger-outline btn-sm"
            @click="removeManualGroup(group.id)"
          >
            Xóa bảng
          </button>
        </div>

        <!-- Quản lý danh sách đội trong bảng -->
        <div class="manual-teams-box">
          <div class="manual-box-label">
            <strong>Danh sách đội ({{ group.teams.length }} đội):</strong>
            <span class="manual-hint">Bấm vào tên đội để sửa trực tiếp</span>
          </div>

          <div class="manual-teams-grid">
            <div v-for="(team, idx) in group.teams" :key="idx" class="manual-team-chip">
              <input
                type="text"
                :value="team"
                class="manual-team-edit"
                @change="renameManualTeam(group, idx, $event.target.value)"
              />
              <button
                type="button"
                title="Xóa đội"
                @click="removeManualTeam(group, idx)"
              >
                &times;
              </button>
            </div>
          </div>

          <div class="manual-add-team-row">
            <input
              v-model="newTeamInputs[group.id]"
              type="text"
              placeholder="Thêm tên đội mới vào bảng này..."
              @keydown.enter.prevent="addManualTeam(group)"
            />
            <button type="button" class="btn secondary btn-sm" @click="addManualTeam(group)">
              + Thêm đội
            </button>
          </div>
        </div>

        <!-- Bảng xếp hạng tính tự động -->
        <div class="table-wrap">
          <table class="standings-table">
            <thead>
              <tr>
                <th class="col-center">Hạng</th>
                <th class="col-left">Đội bóng</th>
                <th class="col-center">Trận</th>
                <th class="col-center">T</th>
                <th v-if="allowPenalty" class="col-center">TP</th>
                <th class="col-center">{{ allowPenalty ? 'H/BP' : 'H' }}</th>
                <th class="col-center">B</th>
                <th class="col-center">BT</th>
                <th class="col-center">BB</th>
                <th class="col-center">HS</th>
                <th class="col-center">🟨 / 🟥 (FP)</th>
                <th class="col-center col-pts">Điểm</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in getManualStandings(group)"
                :key="row.team"
                :class="{
                  'rank-1': row.rank === 1 && row.played > 0,
                  'rank-2': row.rank === 2 && row.played > 0,
                  'rank-3': row.rank === 3 && row.played > 0
                }"
              >
                <td class="col-center rank-cell">{{ getRankMedal(row.rank) }}</td>
                <td class="col-left team-name-cell">
                  <strong>{{ row.team }}</strong>
                  <div v-if="row.tieNote" class="tie-note">{{ row.tieNote }}</div>
                </td>
                <td class="col-center">{{ row.played }}</td>
                <td class="col-center">{{ row.wins }}</td>
                <td v-if="allowPenalty" class="col-center">{{ row.penWins }}</td>
                <td class="col-center">{{ row.draws }}</td>
                <td class="col-center">{{ row.losses }}</td>
                <td class="col-center">{{ row.gf }}</td>
                <td class="col-center">{{ row.ga }}</td>
                <td
                  class="col-center"
                  :class="{ 'gd-pos': row.gd > 0, 'gd-neg': row.gd < 0 }"
                >
                  {{ formatGD(row.gd) }}
                </td>
                <td class="col-center cards-summary-cell">
                  <span class="card-pill yellow">{{ row.yellowCards }}</span>
                  <span class="card-pill red">{{ row.redCards }}</span>
                  <span class="fp-score">({{ row.fairPlay }})</span>
                </td>
                <td class="col-center col-pts">{{ row.points }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Tự chọn đội đối đầu & nhập tỷ số -->
        <div class="matches-entry-block">
          <div class="manual-matches-header">
            <h3 class="sub-heading">⚽ Các cặp đối đầu & tỷ số ({{ group.matches.length }} trận)</h3>
            <button
              type="button"
              class="btn outline btn-sm"
              @click="generateAllPairsForManualGroup(group)"
            >
              ⚡ Tạo nhanh đủ cặp vòng tròn
            </button>
          </div>

          <div class="add-match-bar">
            <select v-model="getDraft(group).home">
              <option value="" disabled>-- Chọn Đội 1 --</option>
              <option v-for="t in group.teams" :key="'h-' + t" :value="t">{{ t }}</option>
            </select>
            <span class="vs">VS</span>
            <select v-model="getDraft(group).away">
              <option value="" disabled>-- Chọn Đội 2 --</option>
              <option v-for="t in group.teams" :key="'a-' + t" :value="t">{{ t }}</option>
            </select>
            <button type="button" class="btn success btn-sm" @click="addManualMatch(group)">
              + Thêm cặp đấu
            </button>
          </div>

          <p v-if="group.matches.length === 0" class="history-subtitle">
            Chưa có trận nào. Chọn 2 đội ở trên rồi bấm <strong>+ Thêm cặp đấu</strong>, hoặc bấm <strong>⚡ Tạo nhanh đủ cặp vòng tròn</strong>.
          </p>

          <div
            v-for="(m, mIdx) in group.matches"
            :key="m.id"
            class="score-match-card"
          >
            <div class="manual-match-top">
              <span class="match-index-badge">Trận {{ mIdx + 1 }}</span>
              <button
                type="button"
                class="match-delete-btn"
                title="Xóa trận này"
                @click="removeManualMatch(group, m.id)"
              >
                ✕ Xóa trận
              </button>
            </div>

            <div class="score-main-row manual-score-row">
              <select v-model="m.home" class="match-team-select">
                <option v-for="t in group.teams" :key="'mh-' + t" :value="t">{{ t }}</option>
              </select>

              <div class="score-inputs">
                <input
                  v-model="m.homeGoals"
                  type="number"
                  min="0"
                  class="score-input"
                  placeholder="-"
                />
                <span class="score-sep">:</span>
                <input
                  v-model="m.awayGoals"
                  type="number"
                  min="0"
                  class="score-input"
                  placeholder="-"
                />
              </div>

              <select v-model="m.away" class="match-team-select">
                <option v-for="t in group.teams" :key="'ma-' + t" :value="t">{{ t }}</option>
              </select>
            </div>

            <div v-if="allowPenalty && isDrawScore(m)" class="penalty-row">
              <span class="penalty-label">🎯 Penalty (Thắng 2đ / Thua 1đ):</span>
              <div class="score-inputs">
                <input
                  v-model="m.homePen"
                  type="number"
                  min="0"
                  class="score-input pen-input"
                  placeholder="Pen"
                />
                <span class="score-sep">:</span>
                <input
                  v-model="m.awayPen"
                  type="number"
                  min="0"
                  class="score-input pen-input"
                  placeholder="Pen"
                />
              </div>
            </div>

            <div class="cards-row">
              <div class="team-cards">
                <span class="cards-team-label">{{ m.home }}:</span>
                <label class="card-input-label" title="Thẻ vàng">
                  🟨
                  <input
                    v-model="m.homeYellow"
                    type="number"
                    min="0"
                    class="card-input"
                    placeholder="0"
                  />
                </label>
                <label class="card-input-label" title="Thẻ đỏ">
                  🟥
                  <input
                    v-model="m.homeRed"
                    type="number"
                    min="0"
                    class="card-input"
                    placeholder="0"
                  />
                </label>
              </div>

              <div class="team-cards">
                <span class="cards-team-label">{{ m.away }}:</span>
                <label class="card-input-label" title="Thẻ vàng">
                  🟨
                  <input
                    v-model="m.awayYellow"
                    type="number"
                    min="0"
                    class="card-input"
                    placeholder="0"
                  />
                </label>
                <label class="card-input-label" title="Thẻ đỏ">
                  🟥
                  <input
                    v-model="m.awayRed"
                    type="number"
                    min="0"
                    class="card-input"
                    placeholder="0"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

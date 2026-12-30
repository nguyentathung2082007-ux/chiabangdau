<script setup>
import { ref, nextTick, watch, onMounted } from 'vue'
import { exportScheduleToWord } from './utils/exportWord'
import StandingsTab from './components/StandingsTab.vue'

const STORAGE_STATE_KEY = 'wedboctham_current_state_v1'
const STORAGE_HISTORY_KEY = 'wedboctham_draw_history_v1'
const MAX_HISTORY_ITEMS = 20

const activeTab = ref('draw') // 'draw' | 'standings'
const teams = ref([])
const teamInput = ref('')
const bulkInput = ref('')
const mode = ref('auto')
const lastResultGroups = ref([])
const modeNote = ref('')
const drawHistory = ref([])
const activeHistoryId = ref(null)
const ruleSet = ref('fifa') // 'fifa' | 'vietfootball'
const allowPenalty = ref(true)
const standingsSource = ref('draw') // 'draw' | 'manual'
const manualGroups = ref([])

const teamInputRef = ref(null)
const resultSectionRef = ref(null)

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function formatDateTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} - ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

function loadFromStorage() {
  try {
    const savedState = localStorage.getItem(STORAGE_STATE_KEY)
    if (savedState) {
      const parsed = JSON.parse(savedState)
      if (Array.isArray(parsed.teams)) teams.value = parsed.teams
      if (typeof parsed.mode === 'string') mode.value = parsed.mode
      if (Array.isArray(parsed.lastResultGroups)) lastResultGroups.value = parsed.lastResultGroups
      if (typeof parsed.modeNote === 'string') modeNote.value = parsed.modeNote
      if (parsed.activeHistoryId != null) activeHistoryId.value = parsed.activeHistoryId
      if (parsed.ruleSet === 'fifa' || parsed.ruleSet === 'vietfootball') ruleSet.value = parsed.ruleSet
      if (typeof parsed.allowPenalty === 'boolean') allowPenalty.value = parsed.allowPenalty
      if (parsed.standingsSource === 'draw' || parsed.standingsSource === 'manual') {
        standingsSource.value = parsed.standingsSource
      }
      if (Array.isArray(parsed.manualGroups)) manualGroups.value = parsed.manualGroups
    }
  } catch (e) {
    console.warn('Không thể đọc dữ liệu đã lưu:', e)
  }

  try {
    const savedHistory = localStorage.getItem(STORAGE_HISTORY_KEY)
    if (savedHistory) {
      const parsed = JSON.parse(savedHistory)
      if (Array.isArray(parsed)) drawHistory.value = parsed
    }
  } catch (e) {
    console.warn('Không thể đọc lịch sử quay:', e)
  }
}

function saveCurrentState() {
  try {
    localStorage.setItem(
      STORAGE_STATE_KEY,
      JSON.stringify({
        teams: teams.value,
        mode: mode.value,
        lastResultGroups: lastResultGroups.value,
        modeNote: modeNote.value,
        activeHistoryId: activeHistoryId.value,
        ruleSet: ruleSet.value,
        allowPenalty: allowPenalty.value,
        standingsSource: standingsSource.value,
        manualGroups: manualGroups.value
      })
    )
  } catch (e) {
    console.warn('Không thể lưu trạng thái hiện tại:', e)
  }
}

function saveHistoryStorage() {
  try {
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(drawHistory.value))
  } catch (e) {
    console.warn('Không thể lưu lịch sử quay:', e)
  }
}

onMounted(() => {
  loadFromStorage()
})

watch(
  [teams, mode, lastResultGroups, modeNote, activeHistoryId, ruleSet, allowPenalty, standingsSource, manualGroups],
  () => {
    saveCurrentState()

    // Nếu đang xem/chỉnh giờ của 1 bản ghi trong lịch sử thì đồng bộ ngược lại lịch sử
    if (activeHistoryId.value != null && lastResultGroups.value.length > 0) {
      const target = drawHistory.value.find((item) => item.id === activeHistoryId.value)
      if (target) {
        target.groups = deepClone(lastResultGroups.value)
        saveHistoryStorage()
      }
    }
  },
  { deep: true }
)

watch(
  drawHistory,
  () => {
    saveHistoryStorage()
  },
  { deep: true }
)

function shuffle(array) {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function addSingleTeam() {
  const name = teamInput.value.trim()
  if (!name) return

  const exists = teams.value.some((t) => t.toLowerCase() === name.toLowerCase())
  if (exists) {
    alert(`Đội "${name}" đã có trong danh sách!`)
    teamInputRef.value?.focus()
    return
  }

  teams.value.push(name)
  teamInput.value = ''
  teamInputRef.value?.focus()
}

function addBulkTeams() {
  const lines = bulkInput.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length === 0) return

  lines.forEach((name) => {
    const exists = teams.value.some((t) => t.toLowerCase() === name.toLowerCase())
    if (!exists) {
      teams.value.push(name)
    }
  })

  bulkInput.value = ''
}

function removeTeam(index) {
  teams.value.splice(index, 1)
}

function clearAll() {
  teams.value = []
  lastResultGroups.value = []
  modeNote.value = ''
  activeHistoryId.value = null
}

// Xếp vòng tròn 1 lượt và trộn ngẫu nhiên thứ tự trận đấu trong mỗi vòng
function generateRoundRobin(groupTeams) {
  const list = [...groupTeams]
  const BYE = '__BYE__'
  if (list.length % 2 === 1) list.push(BYE)

  const n = list.length
  const rounds = n - 1
  const half = n / 2
  const schedule = []

  for (let r = 0; r < rounds; r++) {
    let matches = []
    let byeTeam = null

    for (let i = 0; i < half; i++) {
      const home = list[i]
      const away = list[n - 1 - i]
      if (home === BYE) {
        byeTeam = away
      } else if (away === BYE) {
        byeTeam = home
      } else {
        matches.push({
          home,
          away,
          time: '',
          backToBackTeams: [],
          homeGoals: '',
          awayGoals: '',
          homePen: '',
          awayPen: '',
          homeYellow: '',
          homeRed: '',
          awayYellow: '',
          awayRed: ''
        })
      }
    }

    matches = shuffle(matches)
    schedule.push({ round: r + 1, matches, byeTeam })
    list.splice(1, 0, list.pop())
  }

  // Kiểm tra và đánh dấu các đội phải đá 2 trận liên tiếp
  let prevMatchTeams = new Set()
  schedule.forEach((roundObj) => {
    roundObj.matches.forEach((m) => {
      const b2b = []
      if (prevMatchTeams.has(m.home)) b2b.push(m.home)
      if (prevMatchTeams.has(m.away)) b2b.push(m.away)
      m.backToBackTeams = b2b
      prevMatchTeams = new Set([m.home, m.away])
    })
  })

  return schedule
}

function splitIntoGroups(shuffledTeams, numGroups) {
  const groupNames = ['Bảng A', 'Bảng B', 'Bảng C', 'Bảng D']
  const groups = Array.from({ length: numGroups }, (_, i) => ({
    name: numGroups === 1 ? 'Bảng đấu (Đá vòng tròn)' : groupNames[i] || `Bảng ${i + 1}`,
    teams: [],
    schedule: []
  }))

  shuffledTeams.forEach((team, idx) => {
    groups[idx % numGroups].teams.push(team)
  })

  groups.forEach((group) => {
    group.schedule = generateRoundRobin(group.teams)
  })

  return groups
}

function countBackToBack(group) {
  return group.schedule.reduce((sum, r) => {
    return sum + r.matches.filter((m) => m.backToBackTeams.length > 0).length
  }, 0)
}

async function drawAndSchedule() {
  if (teams.value.length < 2) {
    alert('Vui lòng nhập ít nhất 2 đội bóng để bốc thăm!')
    return
  }

  let numGroups = 1
  let noteText = ''

  if (mode.value === 'auto') {
    if (teams.value.length >= 6) {
      numGroups = 2
      noteText = `Chế độ tự động: ${teams.value.length} đội được chia đều thành 2 bảng (Bảng A & B), mỗi bảng đá vòng tròn 1 lượt.`
    } else {
      numGroups = 1
      noteText = `Chế độ tự động: ${teams.value.length} đội đá vòng tròn 1 lượt tính điểm trong 1 bảng.`
    }
  } else if (mode.value === 'single') {
    numGroups = 1
    noteText = `Gom chung 1 bảng: Tất cả ${teams.value.length} đội đá vòng tròn 1 lượt tính điểm.`
  } else if (mode.value === 'two') {
    if (teams.value.length < 4) {
      alert('Cần ít nhất 4 đội để chia 2 bảng (mỗi bảng tối thiểu 2 đội)!')
      return
    }
    numGroups = 2
    noteText = `Chia 2 bảng: ${teams.value.length} đội được bốc ngẫu nhiên vào Bảng A và Bảng B.`
  } else if (mode.value === 'four') {
    if (teams.value.length < 8) {
      alert('Cần ít nhất 8 đội để chia 4 bảng (mỗi bảng tối thiểu 2 đội)!')
      return
    }
    numGroups = 4
    noteText = `Chia 4 bảng: ${teams.value.length} đội được bốc ngẫu nhiên vào 4 bảng A, B, C, D.`
  }

  const shuffled = shuffle(teams.value)
  const resultGroups = splitIntoGroups(shuffled, numGroups)
  lastResultGroups.value = resultGroups
  modeNote.value = noteText

  // Lưu vào lịch sử quay
  const historyItem = {
    id: Date.now(),
    createdAt: formatDateTime(new Date()),
    teamCount: teams.value.length,
    mode: mode.value,
    modeNote: noteText,
    teams: [...teams.value],
    groups: deepClone(resultGroups)
  }
  drawHistory.value = [historyItem, ...drawHistory.value].slice(0, MAX_HISTORY_ITEMS)
  activeHistoryId.value = historyItem.id

  await nextTick()
  resultSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function loadHistoryItem(item) {
  teams.value = [...item.teams]
  mode.value = item.mode
  modeNote.value = item.modeNote
  lastResultGroups.value = deepClone(item.groups)
  activeHistoryId.value = item.id

  await nextTick()
  resultSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function deleteHistoryItem(id) {
  drawHistory.value = drawHistory.value.filter((item) => item.id !== id)
  if (activeHistoryId.value === id) {
    activeHistoryId.value = null
  }
}

function clearHistory() {
  if (!confirm('Bạn có chắc muốn xóa toàn bộ lịch sử đã quay không?')) return
  drawHistory.value = []
  activeHistoryId.value = null
}

async function exportHistoryWord(item) {
  await exportScheduleToWord(item.groups, item.modeNote)
}

function exportCsv() {
  if (!lastResultGroups.value.length) return

  const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
  const rows = [['Bảng', 'Vòng', 'Đội 1', 'Đội 2', 'Thời gian / Sân', 'Ghi chú']]

  lastResultGroups.value.forEach((group) => {
    group.schedule.forEach((roundObj) => {
      roundObj.matches.forEach((m) => {
        const note =
          m.backToBackTeams.length > 0 ? `Đá liên tiếp: ${m.backToBackTeams.join(', ')}` : ''
        rows.push([group.name, `Vòng ${roundObj.round}`, m.home, m.away, m.time, note])
      })
      if (roundObj.byeTeam) {
        rows.push([group.name, `Vòng ${roundObj.round}`, roundObj.byeTeam, '(Nghỉ)', '', 'Nghỉ lượt này'])
      }
    })
  })

  const csvContent = '\uFEFF' + rows.map((r) => r.map(csvEscape).join(',')).join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'lich-thi-dau.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function exportWord() {
  if (!lastResultGroups.value.length) return
  await exportScheduleToWord(lastResultGroups.value, modeNote.value)
}

function printSchedule() {
  window.print()
}

function resetAllScores() {
  if (!confirm('Bạn có chắc muốn xóa toàn bộ tỷ số, penalty và thẻ phạt đã nhập không?')) return
  const clearMatch = (m) => {
    m.homeGoals = ''
    m.awayGoals = ''
    m.homePen = ''
    m.awayPen = ''
    m.homeYellow = ''
    m.homeRed = ''
    m.awayYellow = ''
    m.awayRed = ''
  }

  if (standingsSource.value === 'manual') {
    manualGroups.value.forEach((group) => {
      group.matches.forEach(clearMatch)
    })
  } else {
    lastResultGroups.value.forEach((group) => {
      group.schedule.forEach((roundObj) => {
        roundObj.matches.forEach(clearMatch)
      })
    })
  }
}
</script>

<template>
  <div class="container">
    <header>
      <h1>⚽ Bốc Thăm, Xếp Lịch & Tính Điểm Bóng Đá</h1>
      <p>Hỗ trợ Tứ hùng (4 đội), 5 đội xoay điểm, chia bảng A/B/C/D & BXH chuẩn FIFA / VietFootball</p>
    </header>

    <nav class="tab-bar" role="tablist">
      <button
        type="button"
        role="tab"
        class="tab-btn"
        :class="{ active: activeTab === 'draw' }"
        @click="activeTab = 'draw'"
      >
        🎲 Bốc Thăm & Xếp Lịch
      </button>
      <button
        type="button"
        role="tab"
        class="tab-btn"
        :class="{ active: activeTab === 'standings' }"
        @click="activeTab = 'standings'"
      >
        🏆 Tính Điểm & Bảng Xếp Hạng
      </button>
    </nav>

    <template v-if="activeTab === 'draw'">
    <section class="panel input-panel">
      <h2>1. Nhập danh sách đội bóng</h2>
      <div class="add-row">
        <input
          ref="teamInputRef"
          v-model="teamInput"
          type="text"
          placeholder="Nhập tên đội (vd: FC Bình Long)..."
          @keydown.enter.prevent="addSingleTeam"
        />
        <button type="button" class="btn primary" @click="addSingleTeam">+ Thêm đội</button>
      </div>

      <details class="bulk-import">
        <summary>Hoặc dán nhanh nhiều đội (mỗi đội 1 dòng)</summary>
        <textarea
          v-model="bulkInput"
          rows="4"
          placeholder="FC Anh Minh&#10;FC Thanh Niên&#10;FC Sài Gòn&#10;FC Bình Phước"
        ></textarea>
        <button type="button" class="btn secondary" @click="addBulkTeams">Thêm tất cả</button>
      </details>

      <div class="team-stats">
        <span>
          Số đội hiện tại: <strong>{{ teams.length }}</strong>
        </span>
        <button type="button" class="btn danger-outline" @click="clearAll">Xóa tất cả</button>
      </div>

      <ul class="team-list">
        <li v-for="(team, index) in teams" :key="team + index" class="team-tag">
          <span>{{ team }}</span>
          <button
            type="button"
            title="Xóa đội"
            :aria-label="`Xóa đội ${team}`"
            @click="removeTeam(index)"
          >
            &times;
          </button>
        </li>
      </ul>

      <div class="options-row">
        <label for="modeSelect">Chế độ xếp bảng:</label>
        <select id="modeSelect" v-model="mode">
          <option value="auto">Tự động (4-5 đội: 1 bảng; ≥6 đội: chia Bảng A, B)</option>
          <option value="single">Gom chung 1 bảng (Đá vòng tròn tất cả)</option>
          <option value="two">Bắt buộc chia 2 bảng (A & B)</option>
          <option value="four">Chia 4 bảng (A, B, C, D)</option>
        </select>
      </div>

      <button type="button" class="btn success large" @click="drawAndSchedule">
        🎲 QUAY NGẪU NHIÊN & XẾP LỊCH
      </button>
    </section>

    <section
      v-if="lastResultGroups.length > 0"
      ref="resultSectionRef"
      class="panel result-panel"
    >
      <div class="result-header">
        <h2>2. Kết quả bốc thăm & Lịch thi đấu</h2>
        <div class="actions">
          <button type="button" class="btn secondary" @click="drawAndSchedule">↻ Quay lại</button>
          <button type="button" class="btn success" @click="activeTab = 'standings'">🏆 Tính điểm / BXH</button>
          <button type="button" class="btn word" @click="exportWord">📄 Xuất Word (.docx)</button>
          <button type="button" class="btn primary" @click="exportCsv">⬇ Xuất CSV (Excel)</button>
          <button type="button" class="btn outline" @click="printSchedule">🖨 In lịch</button>
        </div>
      </div>

      <p class="mode-note">{{ modeNote }}</p>

      <div class="groups-container">
        <div v-for="(group, gIdx) in lastResultGroups" :key="gIdx" class="group-card">
          <div>
            <div class="group-title">{{ group.name }} ({{ group.teams.length }} đội)</div>
            <div class="group-teams">
              Các đội: <strong>{{ group.teams.join(', ') }}</strong>
              <br />
              <span v-if="countBackToBack(group) > 0" class="b2b-summary-warn">
                ⚠️ Kết quả bốc ngẫu nhiên có <strong>{{ countBackToBack(group) }}</strong> cặp dính đá 2 trận liên tiếp.
              </span>
              <span v-else class="b2b-summary-ok">
                ✅ Lịch bốc ngẫu nhiên này không có đội nào đá 2 trận liên tiếp.
              </span>
            </div>
          </div>

          <div v-for="roundObj in group.schedule" :key="roundObj.round" class="round-block">
            <div class="round-title">Lượt / Vòng {{ roundObj.round }}</div>

            <div v-for="(m, mIdx) in roundObj.matches" :key="mIdx" class="match-row">
              <div class="team-home">{{ m.home }}</div>
              <div class="vs">VS</div>
              <div class="team-away">{{ m.away }}</div>
              <input
                v-model="m.time"
                type="text"
                class="time-input"
                placeholder="Giờ / Ngày / Sân..."
              />
              <div v-if="m.backToBackTeams.length > 0" class="b2b-badge">
                ⚡ Đá liên tiếp: {{ m.backToBackTeams.join(', ') }}
              </div>
            </div>

            <div v-if="roundObj.byeTeam" class="bye-note">
              Nghỉ lượt này: {{ roundObj.byeTeam }}
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="drawHistory.length > 0" class="panel history-panel">
      <div class="result-header">
        <h2>3. Lịch sử đã quay ({{ drawHistory.length }})</h2>
        <button type="button" class="btn danger-outline" @click="clearHistory">
          Xóa toàn bộ lịch sử
        </button>
      </div>
      <p class="history-subtitle">
        Dữ liệu tự động lưu trên trình duyệt — thoát trang hoặc tải lại vẫn không bị mất.
      </p>

      <ul class="history-list">
        <li
          v-for="item in drawHistory"
          :key="item.id"
          class="history-item"
          :class="{ active: item.id === activeHistoryId }"
        >
          <div class="history-info">
            <div class="history-title">
              <strong>🕒 {{ item.createdAt }}</strong>
              <span class="history-badge">{{ item.teamCount }} đội • {{ item.groups.length }} bảng</span>
              <span v-if="item.id === activeHistoryId" class="history-current">Đang xem</span>
            </div>
            <div class="history-teams">
              {{ item.groups.map((g) => `${g.name}: ${g.teams.join(', ')}`).join(' | ') }}
            </div>
          </div>

          <div class="history-actions">
            <button type="button" class="btn secondary btn-sm" @click="loadHistoryItem(item)">
              👁 Xem lại
            </button>
            <button type="button" class="btn word btn-sm" @click="exportHistoryWord(item)">
              📄 Word
            </button>
            <button type="button" class="btn danger-outline btn-sm" @click="deleteHistoryItem(item.id)">
              Xóa
            </button>
          </div>
        </li>
      </ul>
    </section>
    </template>

    <StandingsTab
      v-else
      :groups="lastResultGroups"
      v-model:manualGroups="manualGroups"
      v-model:standingsSource="standingsSource"
      v-model:ruleSet="ruleSet"
      v-model:allowPenalty="allowPenalty"
      @go-to-draw="activeTab = 'draw'"
      @reset-scores="resetAllScores"
    />
  </div>
</template>

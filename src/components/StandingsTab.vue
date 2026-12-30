<script setup>
import { calculateStandings } from '../utils/standings'

const props = defineProps({
  groups: {
    type: Array,
    required: true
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

const emit = defineEmits(['update:ruleSet', 'update:allowPenalty', 'go-to-draw', 'reset-scores'])

function getGroupMatches(group) {
  const list = []
  group.schedule.forEach((roundObj) => {
    roundObj.matches.forEach((m) => {
      list.push(m)
    })
  })
  return list
}

function getStandings(group) {
  return calculateStandings(
    group.teams,
    getGroupMatches(group),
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
        <div class="actions" v-if="groups.length > 0">
          <button type="button" class="btn outline" @click="printStandings">🖨 In BXH</button>
          <button type="button" class="btn danger-outline" @click="emit('reset-scores')">
            🗑 Xóa tỷ số & thẻ
          </button>
        </div>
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

    <section v-if="groups.length === 0" class="panel empty-standings">
      <p>Chưa có bảng đấu nào để tính điểm. Hãy sang tab <strong>Bốc Thăm & Xếp Lịch</strong> để tạo bảng trước!</p>
      <button type="button" class="btn primary" @click="emit('go-to-draw')">
        ← Sang tab Bốc Thăm & Xếp Lịch
      </button>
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
              v-for="row in getStandings(group)"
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
  </div>
</template>

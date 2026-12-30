/**
 * Tính bảng xếp hạng bóng đá theo luật FIFA và VietFootball / VFF.
 *
 * Luật tính điểm:
 * - Thắng trong giờ chính thức: 3 điểm
 * - Hòa (không đá penalty): 1 điểm
 * - Nếu bật luật Penalty khi hòa:
 *     + Thắng Penalty: 2 điểm
 *     + Thua Penalty: 1 điểm (bằng điểm hòa)
 * - Thua: 0 điểm
 *
 * Chỉ số Fair-Play (thẻ phạt):
 * - Thẻ vàng: -1 điểm
 * - Thẻ đỏ: -3 điểm
 * (Đội có điểm Fair-Play cao hơn — tức ít bị trừ thẻ hơn — sẽ xếp trên)
 */

export const YELLOW_CARD_PENALTY = 1
export const RED_CARD_PENALTY = 3

function toNonNegInt(val) {
  if (val === '' || val === null || val === undefined) return null
  const n = Number(val)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.floor(n)
}

function toCardCount(val) {
  const n = toNonNegInt(val)
  return n === null ? 0 : n
}

/**
 * Tạo thống kê cơ bản cho danh sách đội từ tập trận đấu cho trước.
 */
function computeStatsForTeams(teamNames, matches, allowPenalty) {
  const map = new Map()
  teamNames.forEach((name) => {
    map.set(name, {
      team: name,
      played: 0,
      wins: 0,
      penWins: 0,
      draws: 0, // gồm hòa thường + thua penalty (đều 1 điểm)
      penLosses: 0,
      losses: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      yellowCards: 0,
      redCards: 0,
      fairPlay: 0,
      points: 0,
      tieNote: ''
    })
  })

  matches.forEach((m) => {
    if (!map.has(m.home) || !map.has(m.away)) return

    const hGoals = toNonNegInt(m.homeGoals)
    const aGoals = toNonNegInt(m.awayGoals)

    // Chỉ tính trận khi đã nhập đủ bàn thắng cả 2 đội
    if (hGoals === null || aGoals === null) return

    const home = map.get(m.home)
    const away = map.get(m.away)

    home.played += 1
    away.played += 1
    home.gf += hGoals
    home.ga += aGoals
    away.gf += aGoals
    away.ga += hGoals

    const hY = toCardCount(m.homeYellow)
    const hR = toCardCount(m.homeRed)
    const aY = toCardCount(m.awayYellow)
    const aR = toCardCount(m.awayRed)

    home.yellowCards += hY
    home.redCards += hR
    away.yellowCards += aY
    away.redCards += aR

    if (hGoals > aGoals) {
      home.wins += 1
      home.points += 3
      away.losses += 1
    } else if (hGoals < aGoals) {
      away.wins += 1
      away.points += 3
      home.losses += 1
    } else {
      // Hòa trong thời gian chính thức
      const hPen = allowPenalty ? toNonNegInt(m.homePen) : null
      const aPen = allowPenalty ? toNonNegInt(m.awayPen) : null

      if (allowPenalty && hPen !== null && aPen !== null && hPen !== aPen) {
        if (hPen > aPen) {
          home.penWins += 1
          home.points += 2
          away.draws += 1
          away.penLosses += 1
          away.points += 1
        } else {
          away.penWins += 1
          away.points += 2
          home.draws += 1
          home.penLosses += 1
          home.points += 1
        }
      } else {
        home.draws += 1
        home.points += 1
        away.draws += 1
        away.points += 1
      }
    }
  })

  map.forEach((s) => {
    s.gd = s.gf - s.ga
    s.fairPlay = -(s.yellowCards * YELLOW_CARD_PENALTY + s.redCards * RED_CARD_PENALTY)
  })

  return map
}

/**
 * Chia mảng đã sắp xếp theo một comparator thành các nhóm bằng nhau (tie clusters).
 */
function groupTies(items, compareFn) {
  if (items.length <= 1) return [items]
  const sorted = [...items].sort(compareFn)
  const clusters = [[sorted[0]]]
  for (let i = 1; i < sorted.length; i++) {
    if (compareFn(sorted[i - 1], sorted[i]) === 0) {
      clusters[clusters.length - 1].push(sorted[i])
    } else {
      clusters.push([sorted[i]])
    }
  }
  return clusters
}

/**
 * So sánh đối đầu trực tiếp (mini-league) giữa các đội đang bằng chỉ số.
 * Trả về danh sách đã sắp xếp theo: Điểm đối đầu -> Hiệu số đối đầu -> Bàn thắng đối đầu.
 */
function breakTieByHeadToHead(tiedStats, allMatches, allowPenalty, nextTieBreaker) {
  if (tiedStats.length <= 1) return tiedStats

  const tiedSet = new Set(tiedStats.map((s) => s.team))
  const h2hMatches = allMatches.filter((m) => tiedSet.has(m.home) && tiedSet.has(m.away))
  const h2hMap = computeStatsForTeams([...tiedSet], h2hMatches, allowPenalty)

  const h2hCompare = (a, b) => {
    const ha = h2hMap.get(a.team)
    const hb = h2hMap.get(b.team)
    if (hb.points !== ha.points) return hb.points - ha.points
    if (hb.gd !== ha.gd) return hb.gd - ha.gd
    if (hb.gf !== ha.gf) return hb.gf - ha.gf
    return 0
  }

  const clusters = groupTies(tiedStats, h2hCompare)
  const result = []

  clusters.forEach((cluster) => {
    if (cluster.length === 1) {
      if (tiedStats.length > 1) {
        cluster[0].tieNote = cluster[0].tieNote || 'Hơn đối đầu trực tiếp'
      }
      result.push(cluster[0])
    } else if (cluster.length < tiedStats.length) {
      // Nếu đã tách được nhóm nhỏ hơn (ví dụ 3 đội -> còn 2 đội bằng nhau), xét lại đối đầu giữa 2 đội đó
      result.push(...breakTieByHeadToHead(cluster, allMatches, allowPenalty, nextTieBreaker))
    } else {
      // Không tách được bằng đối đầu -> chuyển sang tiêu chí tiếp theo
      result.push(...nextTieBreaker(cluster))
    }
  })

  return result
}

function breakTieByOverallGDAndGF(tiedStats, nextTieBreaker) {
  if (tiedStats.length <= 1) return tiedStats

  const cmp = (a, b) => {
    if (b.gd !== a.gd) return b.gd - a.gd
    if (b.gf !== a.gf) return b.gf - a.gf
    return 0
  }

  const clusters = groupTies(tiedStats, cmp)
  const result = []
  clusters.forEach((cluster) => {
    if (cluster.length === 1) {
      if (tiedStats.length > 1) {
        cluster[0].tieNote = cluster[0].tieNote || 'Hơn hiệu số / bàn thắng'
      }
      result.push(cluster[0])
    } else {
      result.push(...nextTieBreaker(cluster))
    }
  })
  return result
}

function breakTieByFairPlay(tiedStats) {
  if (tiedStats.length <= 1) return tiedStats

  const cmp = (a, b) => {
    if (b.fairPlay !== a.fairPlay) return b.fairPlay - a.fairPlay
    if (a.redCards !== b.redCards) return a.redCards - b.redCards
    if (a.yellowCards !== b.yellowCards) return a.yellowCards - b.yellowCards
    return 0
  }

  const clusters = groupTies(tiedStats, cmp)
  const result = []
  clusters.forEach((cluster) => {
    if (cluster.length === 1) {
      if (tiedStats.length > 1) {
        cluster[0].tieNote = cluster[0].tieNote || 'Hơn chỉ số thẻ phạt (Fair-Play)'
      }
      result.push(cluster[0])
    } else {
      // Vẫn hoàn toàn bằng nhau -> bốc thăm (giữ thứ tự chữ cái ổn định + gắn ghi chú)
      const sorted = [...cluster].sort((a, b) => a.team.localeCompare(b.team, 'vi'))
      sorted.forEach((s) => {
        if (s.played > 0) {
          s.tieNote = 'Bằng mọi chỉ số (Bốc thăm)'
        }
      })
      result.push(...sorted)
    }
  })
  return result
}

/**
 * Tính bảng xếp hạng cho 1 bảng đấu.
 * @param {string[]} teamNames - Danh sách tên đội trong bảng
 * @param {Array} matches - Danh sách tất cả trận đấu của bảng
 * @param {'fifa' | 'vietfootball'} ruleSet - Bộ luật xếp hạng
 * @param {boolean} allowPenalty - Có tính điểm đá penalty khi hòa (Thắng Pen 2đ, Thua Pen 1đ) không
 */
export function calculateStandings(teamNames, matches, ruleSet = 'fifa', allowPenalty = true) {
  const statsMap = computeStatsForTeams(teamNames, matches, allowPenalty)
  const allStats = [...statsMap.values()]

  // Bước 1: Luôn gom nhóm theo Tổng điểm (cao -> thấp)
  const pointClusters = groupTies(allStats, (a, b) => b.points - a.points)
  const ranked = []

  pointClusters.forEach((cluster) => {
    if (cluster.length === 1) {
      ranked.push(cluster[0])
      return
    }

    if (ruleSet === 'vietfootball') {
      // VietFootball / VFF: Điểm -> Đối đầu -> Hiệu số & Bàn thắng toàn bảng -> Thẻ phạt (Fair-Play) -> Bốc thăm
      ranked.push(
        ...breakTieByHeadToHead(cluster, matches, allowPenalty, (stillTied) =>
          breakTieByOverallGDAndGF(stillTied, (stillTied2) => breakTieByFairPlay(stillTied2))
        )
      )
    } else {
      // FIFA: Điểm -> Hiệu số & Bàn thắng toàn bảng -> Đối đầu -> Thẻ phạt (Fair-Play) -> Bốc thăm
      ranked.push(
        ...breakTieByOverallGDAndGF(cluster, (stillTied) =>
          breakTieByHeadToHead(stillTied, matches, allowPenalty, (stillTied2) =>
            breakTieByFairPlay(stillTied2)
          )
        )
      )
    }
  })

  return ranked.map((row, idx) => ({
    ...row,
    rank: idx + 1
  }))
}

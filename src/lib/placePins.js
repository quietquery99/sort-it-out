// Group projected pixels, never addresses. Keep the source coordinates for
// selection, distances and directions even if two symbols need a small offset.
const cellSize = 54
const threshold = 10

export function placePins(groups, project) {
  const cells = new Map()
  for (const rows of groups) {
    const pixel = project(rows[0])
    if (!pixel) continue
    const key = Math.floor(pixel.x / cellSize) + '/' + Math.floor(pixel.y / cellSize)
    if (!cells.has(key)) cells.set(key, [])
    const cell = cells.get(key)
    for (const row of rows) cell.push({ row, pixel })
  }
  // Reserve room for the large circles first. Check adjacent grid cells too,
  // since a pair of points on opposite sides of a cell edge can still overlap.
  const pins = [], dots = [], occupied = new Map()
  function add(pin) {
    const key = Math.floor(pin.x / 64) + '/' + Math.floor(pin.y / 64)
    if (!occupied.has(key)) occupied.set(key, [])
    occupied.get(key).push(pin)
    pins.push(pin)
  }
  for (const cell of cells.values()) {
    if (cell.length < threshold) {
      dots.push(...cell)
      continue
    }
    const axis = key => {
      const values = cell.map(entry => entry.pixel[key])
      const origin = Math.floor(values[0] / cellSize) * cellSize
      const mid = (Math.min(...values) + Math.max(...values)) / 2
      return Math.max(origin + 21, Math.min(mid, origin + cellSize - 21))
    }
    add({ rows: cell.map(entry => entry.row), x: axis('x'), y: axis('y'), radius: 20 })
  }
  for (const { row, pixel } of dots) {
    const nearby = []
    const col = Math.floor(pixel.x / 64), line = Math.floor(pixel.y / 64)
    for (let i = col - 1; i <= col + 1; i++) {
      for (let j = line - 1; j <= line + 1; j++) {
        const neighbors = occupied.get(i + '/' + j)
        if (neighbors) nearby.push(...neighbors)
      }
    }
    const clear = (x, y) => nearby.every(p => Math.hypot(p.x - x, p.y - y) >= p.radius + 9)
    let dx = 0, dy = 0
    if (!clear(pixel.x, pixel.y)) {
      // Short leaders point from displaced symbols back to their real addresses.
      for (let i = 0; i < 48; i++) {
        const angle = i * Math.PI / 8
        const radius = [9, 18, 30][Math.floor(i / 16)]
        const x = Math.round(radius * Math.cos(angle)), y = Math.round(radius * Math.sin(angle))
        if (clear(pixel.x + x, pixel.y + y)) {
          dx = x
          dy = y
          break
        }
      }
    }
    add({ rows: [row], x: pixel.x + dx, y: pixel.y + dy, offset: [dx, dy], radius: 7 })
  }
  return pins
}

// Mixed clusters get a proportional outer ring. Each listing contributes once,
// using the same primary service as the corresponding list row.
export function pinSlices(rows, symbol) {
  const counts = new Map()
  for (const row of rows) {
    const key = symbol(row)
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  const slices = [...counts].sort((a, b) => b[1] - a[1] || a[0].label.localeCompare(b[0].label))
  let end = 0
  const stops = slices.map(([type, n]) => {
    const start = end
    end += n
    return type.color + ' ' + (100 * start / rows.length) + '% ' + (100 * end / rows.length) + '%'
  })
  return {
    background: slices.length === 1 ? slices[0][0].color : 'conic-gradient(' + stops.join(', ') + ')',
    slices,
  }
}

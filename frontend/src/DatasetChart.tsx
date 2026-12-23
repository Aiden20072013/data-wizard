import { useEffect, useMemo, useRef, useState } from 'react'
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'
import type { DatasetRow } from './api'
import { cellNumber } from './dataset-values'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

export default function DatasetChart({ columns, rows }: { columns: string[]; rows: DatasetRow[] }) {
  const defaultColumn = columns.findIndex((_, index) => rows.some(row => cellNumber(row.cells[index]) !== null))
  const [selected, setSelected] = useState(Math.max(0, defaultColumn))
  const [labelColumn, setLabelColumn] = useState(-1)
  const [mode, setMode] = useState<'values' | 'counts'>(defaultColumn === -1 ? 'counts' : 'values')
  const [categoryAxis, setCategoryAxis] = useState<'x' | 'y'>('x')
  const canvas = useRef<HTMLCanvasElement>(null)

  const points = useMemo(() => {
    if (!columns.length) return []
    const frequencies = new Map<string, number>()
    const points: { label: string; value: number }[] = []
    rows.forEach((row, index) => {
      const value = row.cells[selected]
      if (mode === 'counts') {
        if (value.trim()) frequencies.set(value, (frequencies.get(value) ?? 0) + 1)
      } else {
        const number = cellNumber(value)
        if (number !== null && points.length < 30) {
          points.push({ label: (labelColumn < 0 ? '' : row.cells[labelColumn].trim()) || `Row ${index + 1}`, value: number })
        }
      }
    })
    if (mode === 'counts') {
      points.push(...[...frequencies].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([label, value]) => ({ label, value })))
    }
    return points
  }, [columns, rows, selected, labelColumn, mode])

  useEffect(() => {
    if (!canvas.current || !points.length) return
    const categoryScale = {
      grid: { display: false },
      ticks: categoryAxis === 'y' ? { autoSkip: false } : { maxRotation: 0, maxTicksLimit: 10 },
    }
    const valueScale = {
      beginAtZero: true, border: { display: false }, grid: { color: '#e8ede9' },
      ticks: mode === 'counts' ? { precision: 0 } : {},
    }
    const chart = new Chart(canvas.current, {
      type: 'bar',
      data: {
        labels: points.map(point => point.label.length > 28 ? point.label.slice(0, 27) + '…' : point.label),
        datasets: [{ label: columns[selected], data: points.map(point => point.value), backgroundColor: '#2f6654', borderRadius: 3, maxBarThickness: 46 }],
      },
      options: {
        indexAxis: categoryAxis,
        responsive: true, maintainAspectRatio: false, animation: false,
        scales: categoryAxis === 'y' ? { x: valueScale, y: categoryScale } : { x: categoryScale, y: valueScale },
        plugins: { tooltip: { callbacks: { title: ([item]) => points[item.dataIndex].label } } },
      },
    })
    return () => chart.destroy()
  }, [columns, points, selected, mode, categoryAxis])

  if (!columns.length || !rows.length) return <div className="empty-state"><h3>No data to chart</h3><p className="muted">Add rows or change the search to see a chart.</p></div>

  const categoryName = mode === 'counts' ? columns[selected] : columns[labelColumn] ?? 'Row number'
  const valueName = mode === 'counts' ? 'Count' : columns[selected]

  return <div className="chart-content">
    <div className="flex flex-wrap items-end gap-4">
      <label>Chart<select value={mode} onChange={event => setMode(event.target.value === 'counts' ? 'counts' : 'values')}>
        <option value="values">Numeric values</option><option value="counts">Category counts</option>
      </select></label>
      <label>Column<select title={columns[selected]} value={selected} onChange={event => setSelected(Number(event.target.value))}>
        {columns.map((name, index) => <option key={name} value={index}>{name}</option>)}
      </select></label>
      {mode === 'values' && <label>Labels<select title={categoryName} value={labelColumn} onChange={event => setLabelColumn(Number(event.target.value))}>
        <option value={-1}>Row number</option>
        {columns.map((name, index) => <option key={name} value={index}>{name}</option>)}
      </select></label>}
      <label>Category axis<select value={categoryAxis} onChange={event => setCategoryAxis(event.target.value === 'y' ? 'y' : 'x')}>
        <option value="x">X-axis (vertical bars)</option>
        <option value="y">Y-axis (horizontal bars)</option>
      </select></label>
    </div>
    <p className="muted text-sm mt-4">{mode === 'values' ? 'First 30 numeric values in the current view.' : 'Up to 20 most frequent non-empty values in the current view.'}</p>
    {!points.length && <p className="muted mt-5" role="status">{mode === 'values' ? 'This column has no numeric values in the current view.' : 'This column is empty in the current view.'}</p>}
    <figure className="mt-4" hidden={!points.length}>
      <figcaption>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div className="flex min-w-0 gap-2"><dt className="shrink-0 font-semibold">X-axis</dt><dd className="wrap-anywhere">{categoryAxis === 'x' ? categoryName : valueName}</dd></div>
          <div className="flex min-w-0 gap-2"><dt className="shrink-0 font-semibold">Y-axis</dt><dd className="wrap-anywhere">{categoryAxis === 'y' ? categoryName : valueName}</dd></div>
        </dl>
      </figcaption>
      <div className="chart-frame" style={categoryAxis === 'y' ? { minHeight: points.length * 24 + 48 } : undefined}>
        <canvas ref={canvas} role="img" aria-label={`${mode === 'counts' ? 'Category counts' : 'Numeric values'} for ${columns[selected]}, categories on the ${categoryAxis.toUpperCase()}-axis`} />
      </div>
    </figure>
  </div>
}

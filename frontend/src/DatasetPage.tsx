import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { errorMessage, type Dataset, type DatasetRow } from './api'
import { useAuth } from './auth-context'
import { cellNumber } from './dataset-values'
import DatasetChat from './DatasetChat'
import { Modal, Notice } from './ui'

const DatasetChart = lazy(() => import('./DatasetChart'))
const pageSize = 25
const textSort = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

type Editor = { kind: 'row'; row?: DatasetRow } | { kind: 'rename' } | { kind: 'delete'; row?: DatasetRow }
type Sort = { column: number; direction: 1 | -1 }

function EditDataset({ dataset, editor, onClose, onChange }: {
  dataset: Dataset; editor: Editor; onClose: () => void; onChange: (dataset: Dataset) => void
}) {
  const { request } = useAuth()
  const navigate = useNavigate()
  const [cells, setCells] = useState(editor.kind === 'row' ? editor.row?.cells ?? dataset.columns.map(() => '') : [])
  const [name, setName] = useState(dataset.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const row = editor.kind === 'rename' ? undefined : editor.row
  const path = `/datasets/${dataset.id}`
  const rowPath = row ? `${path}/rows/${row.id}` : `${path}/rows`
  const title = editor.kind === 'row' ? row ? 'Edit row' : 'Add row' : editor.kind === 'rename' ? 'Rename dataset' : row ? 'Delete row' : 'Delete dataset'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (editor.kind === 'row') {
        const saved = await request<DatasetRow>(rowPath, { method: row ? 'PUT' : 'POST', body: JSON.stringify({ cells }) })
        const rows = row ? dataset.rows.map(item => item.id === saved.id ? saved : item) : [...dataset.rows, saved]
        onChange({ ...dataset, rows, rowCount: rows.length })
      } else if (editor.kind === 'rename') {
        await request(path, { method: 'PUT', body: JSON.stringify({ name }) })
        onChange({ ...dataset, name: name.trim() })
      } else if (row) {
        await request(rowPath, { method: 'DELETE' })
        const rows = dataset.rows.filter(item => item.id !== row.id)
        onChange({ ...dataset, rows, rowCount: rows.length })
      } else {
        await request(path, { method: 'DELETE' })
        navigate('/datasets', { replace: true })
      }
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <Modal title={title} onClose={onClose} busy={busy}>
    <form onSubmit={submit} className="grid gap-4">
      {editor.kind === 'row' ? dataset.columns.map((column, index) => <label key={column}>{column}
        <textarea rows={2} value={cells[index]} maxLength={8000} onChange={event => setCells(current => current.map((cell, i) => i === index ? event.target.value : cell))} />
      </label>) : editor.kind === 'rename' ? <label>Dataset name
        <input value={name} onChange={event => setName(event.target.value)} maxLength={120} required />
      </label> : <p>{row ? 'This row will be permanently removed.' : <>Delete <strong>{dataset.name}</strong> and all of its rows? This cannot be undone.</>}</p>}
      {error && <Notice>{error}</Notice>}
      <div className="modal-actions">
        <button className="button secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className={`button ${editor.kind === 'delete' ? 'destructive' : 'primary'}`} type="submit" disabled={busy}>
          {busy ? 'Saving…' : editor.kind === 'delete' ? title : 'Save'}
        </button>
      </div>
    </form>
  </Modal>
}

function DatasetView({ dataset, onChange }: { dataset: Dataset; onChange: (dataset: Dataset) => void }) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort | null>(null)
  const [page, setPage] = useState(0)
  const [tab, setTab] = useState<'table' | 'chart' | 'chat'>('table')

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase()
    const matches = search ? dataset.rows.filter(row => row.cells.some(cell => cell.toLowerCase().includes(search))) : dataset.rows
    if (!sort) return matches

    const { column, direction } = sort
    const numeric = matches.every(row => {
      const cell = row.cells[column].trim()
      return !cell || cellNumber(cell) !== null
    })
    return [...matches].sort((a, b) => {
      const left = a.cells[column].trim()
      const right = b.cells[column].trim()
      if (!left || !right) return Number(!left) - Number(!right)
      return direction * (numeric ? Number(left) - Number(right) : textSort.compare(left, right))
    })
  }, [dataset.rows, query, sort])

  const currentPage = Math.min(page, Math.max(0, Math.ceil(visible.length / pageSize) - 1))
  const start = currentPage * pageSize
  const pageRows = visible.slice(start, start + pageSize)

  function changeSort(column: number) {
    setPage(0)
    setSort(current => current?.column !== column ? { column, direction: 1 } : current.direction === 1 ? { column, direction: -1 } : null)
  }

  function save(value: Dataset) {
    if (editor?.kind === 'row' && !editor.row) {
      setQuery('')
      setSort(null)
      setTab('table')
      setPage(Math.floor((value.rows.length - 1) / pageSize))
    }
    onChange(value)
    setEditor(null)
  }

  return <>
    <Link to="/datasets" className="back-link">← All datasets</Link>
    <header className="page-header detail-heading">
      <div className="min-w-0">
        <h1 className="page-title break-all">{dataset.name}</h1>
        <p className="muted mt-2">{dataset.rowCount.toLocaleString()} {dataset.rowCount === 1 ? 'row' : 'rows'} <span className="mx-1.5">·</span> {dataset.columns.length} {dataset.columns.length === 1 ? 'column' : 'columns'}</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button className="button secondary" onClick={() => setEditor({ kind: 'rename' })}>Rename</button>
        <button className="button primary" disabled={!dataset.columns.length || dataset.rowCount >= 5000} onClick={() => setEditor({ kind: 'row' })}>+ Add row</button>
      </div>
    </header>
    <section className="panel">
      <div className="data-toolbar">
        <div className="view-switch" aria-label="Dataset view">
          <button aria-pressed={tab === 'table'} onClick={() => setTab('table')}>Table</button>
          <button aria-pressed={tab === 'chart'} onClick={() => setTab('chart')}>Chart</button>
          <button aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>Ask AI</button>
        </div>
        {tab !== 'chat' && <input className="search" type="search" aria-label="Search rows" placeholder="Search rows…" value={query} onChange={event => { setQuery(event.target.value); setPage(0) }} />}
      </div>
      {tab === 'chart' ? <Suspense fallback={<p className="muted p-6">Loading chart…</p>}><DatasetChart columns={dataset.columns} rows={visible} /></Suspense> : tab === 'table' && <>
        {dataset.columns.length > 0 && <div className="table-scroll"><table>
          <thead><tr>
            {dataset.columns.map((column, index) => <th key={column} scope="col" aria-sort={sort?.column === index ? sort.direction === 1 ? 'ascending' : 'descending' : undefined}>
              <button className="sort-button" onClick={() => changeSort(index)}>{column}<span aria-hidden="true">{sort?.column === index ? sort.direction === 1 ? '↑' : '↓' : '↕'}</span></button>
            </th>)}
            <th scope="col" className="action-column"><span className="sr-only">Row actions</span></th>
          </tr></thead>
          <tbody>{pageRows.map((row, index) => <tr key={row.id}>
            {row.cells.map((cell, index) => <td key={index}><span className="cell-value" title={cell}>{cell}</span></td>)}
            <td><div className="flex gap-3 justify-end">
              <button className="text-link" aria-label={`Edit row ${start + index + 1}`} onClick={() => setEditor({ kind: 'row', row })}>Edit</button>
              <button className="text-link row-delete" aria-label={`Delete row ${start + index + 1}`} onClick={() => setEditor({ kind: 'delete', row })}>Delete</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
        {!pageRows.length && <div className="empty-state">
          <h3>{dataset.rows.length ? 'No matching rows' : 'No rows yet'}</h3>
          <p className="muted">{dataset.rows.length ? 'Try a different search.' : dataset.columns.length ? 'Add a row to start entering data.' : 'This dataset has no columns.'}</p>
        </div>}
        {visible.length > 0 && <div className="table-footer">
          <span className="muted text-sm tabular-nums">{start + 1}–{start + pageRows.length} of {visible.length.toLocaleString()} rows</span>
          {visible.length > pageSize && <div className="flex gap-2">
            <button className="button secondary" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>Previous</button>
            <button className="button secondary" disabled={start + pageSize >= visible.length} onClick={() => setPage(currentPage + 1)}>Next</button>
          </div>}
        </div>}
      </>}
      <DatasetChat id={dataset.id} hasRows={!!dataset.rows.length} active={tab === 'chat'} />
    </section>
    <div className="mt-5 flex justify-end">
      <button className="text-link row-delete" onClick={() => setEditor({ kind: 'delete' })}>Delete dataset</button>
    </div>
    {editor && <EditDataset dataset={dataset} editor={editor} onClose={() => setEditor(null)} onChange={save} />}
  </>
}

function LoadDataset({ id }: { id: string }) {
  const { request } = useAuth()
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    request<Dataset>(`/datasets/${id}`, { signal: controller.signal }).then(setDataset).catch(error => {
      if (!controller.signal.aborted) setError(errorMessage(error))
    })
    return () => controller.abort()
  }, [request, id, attempt])

  if (error) return <div className="grid gap-4 justify-items-start">
    <Link to="/datasets" className="back-link">← All datasets</Link>
    <Notice>{error}</Notice>
    <button className="button secondary" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Try again</button>
  </div>
  return dataset ? <DatasetView dataset={dataset} onChange={setDataset} /> : <p className="muted" role="status">Loading dataset…</p>
}

export default function DatasetPage() {
  const { id = '' } = useParams()
  return <LoadDataset key={id} id={id} />
}

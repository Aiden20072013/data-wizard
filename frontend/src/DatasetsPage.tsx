import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage, type DatasetSummary } from './api'
import { useAuth } from './auth-context'
import { Modal, Notice } from './ui'

const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function CreateDataset({ mode, onClose }: { mode: 'import' | 'manual'; onClose: () => void }) {
  const { request } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [columns, setColumns] = useState([{ id: 0, name: '' }])
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      let dataset: DatasetSummary
      if (mode === 'import') {
        if (!file) throw new Error('Choose a CSV file first.')
        if (!/\.csv$/i.test(file.name)) throw new Error('Choose a file with a .csv extension.')
        if (file.size > 2 * 1024 * 1024) throw new Error('CSV files can be up to 2 MB.')
        const body = new FormData()
        body.set('file', file)
        if (name.trim()) body.set('name', name.trim())
        dataset = await request<DatasetSummary>('/datasets/upload', { method: 'POST', body })
      } else {
        if (!name.trim() || columns.some(column => !column.name.trim())) throw new Error('Enter a dataset name and a name for every column.')
        const names = columns.map(column => column.name.trim())
        if (new Set(names.map(column => column.toLowerCase())).size !== names.length) throw new Error('Column names must be unique.')
        dataset = await request<DatasetSummary>('/datasets', {
          method: 'POST', body: JSON.stringify({ name: name.trim(), columns: names }),
        })
      }
      navigate(`/datasets/${dataset.id}`)
    } catch (error) {
      setError(error instanceof Error && !(error instanceof TypeError) ? error.message : errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={mode === 'import' ? 'Import CSV' : 'New dataset'} onClose={onClose} busy={busy}>
      <form className="grid gap-4" onSubmit={submit}>
        <label>Dataset name {mode === 'import' && <span className="muted font-normal">(optional)</span>}
          <input value={name} onChange={event => setName(event.target.value)} maxLength={120} required={mode === 'manual'} placeholder={mode === 'import' ? 'Use the file name' : 'e.g. Monthly sales'} />
        </label>
        {mode === 'import' ? <label>CSV file
          <input type="file" accept=".csv,text/csv" onChange={event => setFile(event.target.files?.[0] ?? null)} required />
          <span className="muted block mt-2 font-normal">Use the first row for column names. Up to 2 MB, 5,000 rows, and 50 columns.</span>
        </label> : <fieldset className="grid gap-2">
          <legend className="mb-2 font-medium">Column names</legend>
          {columns.map((column, index) => <div key={column.id} className="flex gap-2">
            <input aria-label={`Column ${index + 1} name`} placeholder={`Column ${index + 1}`} value={column.name} maxLength={120} required onChange={event => setColumns(items => items.map(item => item.id === column.id ? { ...item, name: event.target.value } : item))} />
            {columns.length > 1 && <button className="icon-button secondary" type="button" aria-label={`Remove column ${index + 1}`} onClick={() => setColumns(items => items.filter(item => item.id !== column.id))}>×</button>}
          </div>)}
          <button type="button" className="button secondary justify-self-start mt-1" disabled={columns.length >= 50} onClick={() => setColumns(items => [...items, { id: items[items.length - 1].id + 1, name: '' }])}>+ Add column</button>
        </fieldset>}
        {error && <Notice>{error}</Notice>}
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="button primary" type="submit" disabled={busy}>{busy ? 'Saving…' : mode === 'import' ? 'Import dataset' : 'Create dataset'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function DatasetsPage() {
  const { request } = useAuth()
  const [datasets, setDatasets] = useState<DatasetSummary[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState<'import' | 'manual' | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    request<DatasetSummary[]>('/datasets', { signal: controller.signal }).then(setDatasets).catch(error => {
      if (!controller.signal.aborted) setError(errorMessage(error))
    })
    return () => controller.abort()
  }, [request, attempt])

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Datasets</h1>
          <p className="muted mt-2">Import a CSV or make a dataset by hand.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button className="button secondary" onClick={() => setMode('manual')}>+ New dataset</button>
          <button className="button primary" onClick={() => setMode('import')}>Import CSV</button>
        </div>
      </header>
      {error ? <div className="grid gap-3">
        <Notice>{error}</Notice>
        <button className="button secondary justify-self-start" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Try again</button>
      </div> : datasets === null ? <p className="muted" role="status">Loading datasets…</p>
        : <section className="panel">
          <div className="panel-heading"><h2>All datasets</h2><span className="muted text-sm">{datasets.length} {datasets.length === 1 ? 'dataset' : 'datasets'}</span></div>
          {datasets.length ? <div className="table-scroll"><table>
            <thead><tr><th scope="col">Name</th><th scope="col">Rows</th><th scope="col">Columns</th><th scope="col">Created</th></tr></thead>
            <tbody>{datasets.map(dataset => <tr key={dataset.id}>
              <td><Link className="dataset-link" to={`/datasets/${dataset.id}`}><span className="dataset-mark" aria-hidden="true"><i /><i /><i /><i /></span>{dataset.name}</Link></td>
              <td className="tabular-nums">{dataset.rowCount.toLocaleString()}</td><td className="tabular-nums">{dataset.columns.length}</td><td className="whitespace-nowrap">{date.format(new Date(dataset.createdAt))}</td>
            </tr>)}</tbody>
          </table></div> : <div className="empty-state">
            <span className="dataset-mark large" aria-hidden="true"><i /><i /><i /><i /></span>
            <h3>No datasets yet</h3>
            <p className="muted">Your saved datasets will appear here.</p>
          </div>}
        </section>}
      {mode && <CreateDataset mode={mode} onClose={() => setMode(null)} />}
    </>
  )
}

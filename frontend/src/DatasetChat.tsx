import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, errorMessage } from './api'
import { useAuth } from './auth-context'
import { Notice } from './ui'

type Exchange = { question: string; answer: string }

export default function DatasetChat({ id, hasRows, active }: { id: string; hasRows: boolean; active: boolean }) {
  const { request } = useAuth()
  const [history, setHistory] = useState<Exchange[]>([])
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const messages = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (active && messages.current) messages.current.scrollTop = messages.current.scrollHeight
  }, [active, history, pending])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = question.trim()
    if (!text || pending || !hasRows) return
    setPending(text)
    setError('')
    try {
      const { answer } = await request<{ answer: string }>(`/datasets/${id}/chat`, {
        method: 'POST',
        body: JSON.stringify({
          question: text,
          history: history.slice(-3).map(exchange => ({ ...exchange, answer: exchange.answer.slice(0, 4000) })),
        }),
      })
      setHistory(current => [...current, { question: text, answer }])
      setQuestion('')
    } catch (error) {
      if (error instanceof ApiError && error.status === 503) {
        setError('Ask AI is unavailable. Set GEMINI_API_KEY on the server to enable it.')
      } else if (error instanceof ApiError && error.status === 504) {
        setError('Gemini took too long to respond. Try again.')
      } else {
        setError(errorMessage(error))
      }
    } finally {
      setPending('')
    }
  }

  return <section className="border-t border-(--line) p-5" aria-label="Ask AI about this dataset" hidden={!active}>
    <p className="muted mb-4 text-sm">Your question and all saved rows in this dataset are sent to Google Gemini.</p>
    <div ref={messages} role="log" aria-label="Conversation" className="grid max-h-96 gap-4 overflow-y-auto">
      {history.map(({ question, answer }, index) => <div key={index} className="grid gap-2">
        <p className="justify-self-end whitespace-pre-wrap wrap-anywhere rounded-lg bg-[#e9f0e8] px-3 py-2 text-sm"><span className="sr-only">You: </span>{question}</p>
        <p className="whitespace-pre-wrap wrap-anywhere rounded-lg bg-[#f6f7f4] px-3 py-2 text-sm"><span className="sr-only">Gemini: </span>{answer}</p>
      </div>)}
      {pending && <div className="grid gap-2">
        <p className="justify-self-end whitespace-pre-wrap wrap-anywhere rounded-lg bg-[#e9f0e8] px-3 py-2 text-sm"><span className="sr-only">You: </span>{pending}</p>
        <p className="muted text-sm">Waiting for Gemini…</p>
      </div>}
    </div>
    {error && <div className="mt-4"><Notice>{error}</Notice></div>}
    {hasRows ? <form className="mt-4 grid gap-3" onSubmit={submit}>
      <label>Your question
        <textarea rows={2} value={question} onChange={event => setQuestion(event.target.value)} maxLength={1000}
          placeholder="Which category has the most entries?" disabled={!!pending} required />
      </label>
      <button className="button primary justify-self-end" disabled={!question.trim() || !!pending}>Ask Gemini</button>
    </form> : <p className="muted mt-4 text-sm">Add a row to start asking questions.</p>}
  </section>
}

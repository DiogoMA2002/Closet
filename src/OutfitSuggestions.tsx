import { useState, type FormEvent } from 'react'
import { moods, seasons, occasions, type Library, type Mood, type Outfit } from './model'
import { Modal, Photo } from './components'
import { generateSuggestions, suggestedOutfit, suggestionKey, swapPiece, type Suggestion, type SuggestionOptions } from './suggestions'
import { saveOutfit } from './storage'

export function Suggestions({ library, revision, onClose, onSaved, onEdit }: { library: Library; revision: number; onClose: () => void; onSaved: (library: Library) => void; onEdit: (outfit: Outfit) => void }) {
  const [options, setOptions] = useState<SuggestionOptions>({ mood: 'Descontraído', season: '', occasion: '' })
  const [activeOptions, setActiveOptions] = useState<SuggestionOptions>()
  const [results, setResults] = useState<Suggestion[]>([])
  const [history, setHistory] = useState(new Set<string>())
  const [seed, setSeed] = useState(0)
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function generate(event?: FormEvent, reset = false) {
    event?.preventDefault()
    const changed = JSON.stringify(options) !== JSON.stringify(activeOptions)
    const excluded = changed || reset ? new Set<string>() : history
    const next = generateSuggestions(library, options, excluded, seed)
    setResults(next.suggestions); setMessage(next.message); setActiveOptions({ ...options })
    setHistory(new Set([...excluded, ...next.suggestions.map(suggestion => suggestion.key)]))
    setSeed(previous => previous + 1); setFeedback(''); setError('')
  }
  const savedKeys = new Set(library.outfits.map(outfit => [...outfit.pieceIds].sort().join('|')))
  async function save(suggestion: Suggestion) {
    if (!activeOptions) return
    setBusy(true); setError('')
    try { onSaved(await saveOutfit(suggestedOutfit(suggestion, activeOptions))); setFeedback('Outfit guardado. Podes encontrá-lo na tua coleção.') }
    catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível guardar o outfit.') }
    finally { setBusy(false) }
  }
  return <Modal title="Sugestões para hoje" onClose={onClose} busy={busy}>
    <p className="suggestion-intro">Escolhe como te queres sentir. Vamos combinar as peças que já tens.</p>
    <form onSubmit={event => generate(event)} className="suggestion-form">
      <fieldset disabled={busy} className="suggestion-controls">
        <label>Mood<select aria-label="Mood" value={options.mood} onChange={event => setOptions(previous => ({ ...previous, mood: event.target.value as Mood }))}>{moods.map(mood => <option key={mood}>{mood}</option>)}</select></label>
        <label>Estação<select aria-label="Estação da sugestão" value={options.season} onChange={event => setOptions(previous => ({ ...previous, season: event.target.value }))}><option value="">Todas</option>{seasons.map(season => <option key={season}>{season}</option>)}</select></label>
        <label>Ocasião<select aria-label="Ocasião da sugestão" value={options.occasion} onChange={event => setOptions(previous => ({ ...previous, occasion: event.target.value }))}><option value="">Qualquer</option>{occasions.map(occasion => <option key={occasion}>{occasion}</option>)}</select></label>
      </fieldset>
      <div className="suggestion-generate"><button className="button" disabled={busy}>{activeOptions ? 'Gerar outras sugestões' : 'Gerar sugestões'}</button>{activeOptions ? <button type="button" className="text-button" disabled={busy} onClick={() => generate(undefined, true)}>Recomeçar ronda</button> : null}</div>
    </form>
    <p className="hint">Os estilos são preferências, não garantias. Define o mood nas peças para melhorar os resultados. Sem ocasião definida, uma peça pode servir para qualquer ocasião.</p>
    {message ? <p className="notice" role="status">{message}</p> : null}
    {error ? <p className="error" role="alert">{error}</p> : null}
    {feedback ? <p className="notice" role="status">{feedback}</p> : null}
    <div className="suggestion-results" aria-label="Combinações sugeridas">
      {results.map((suggestion, index) => <article className="suggestion-card" key={suggestion.key}>
        <h3>Opção {index + 1} · {activeOptions?.mood}</h3>
        <div className="suggestion-pieces">{suggestion.pieces.map(piece => <div className="suggestion-piece" key={piece.id}><div className="suggestion-photo"><Photo id={piece.imageId} name={piece.name} revision={revision} /></div><span>{piece.name}</span><button type="button" className="text-button" aria-label={`Trocar ${piece.name} na opção ${index + 1}`} disabled={busy} onClick={() => {
          if (!activeOptions) return
          const replacement = swapPiece(suggestion, piece.id, library, activeOptions)
          if (!replacement || results.some(current => current !== suggestion && current.key === replacement.key)) { setFeedback('Não há outra peça compatível para esta troca. Experimenta outras sugestões ou edita a combinação.'); return }
          setResults(previous => previous.map(current => current === suggestion ? replacement : current))
          setHistory(previous => new Set([...previous, suggestionKey(replacement.pieces)])); setFeedback('Peça trocada.'); setError('')
        }}>Trocar peça</button></div>)}</div>
        <ul className="suggestion-reasons">{suggestion.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
        <div className="suggestion-actions"><button className="button" disabled={busy || savedKeys.has(suggestion.key)} onClick={() => void save(suggestion)}>{savedKeys.has(suggestion.key) ? 'Já guardado' : `Guardar opção ${index + 1}`}</button><button className="button secondary" disabled={busy} onClick={() => activeOptions && onEdit(suggestedOutfit(suggestion, activeOptions))}>Editar combinação {index + 1}</button></div>
      </article>)}
    </div>
  </Modal>
}

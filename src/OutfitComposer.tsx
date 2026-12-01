import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { CompositionItem, OutfitComposition, Piece } from './model'
import { createComposition, MAX_COMPOSITION_WIDTH, MIN_COMPOSITION_WIDTH } from './composition'
import { Hanger, Photo } from './components'
import './composition.css'

const backgrounds = [
  { value: 'paper', label: 'Papel' },
  { value: 'sage', label: 'Sálvia' },
  { value: 'sand', label: 'Areia' },
] as const
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const copy = (value: OutfitComposition): OutfitComposition => ({ ...value, items: value.items.map(item => ({ ...item })) })
const itemStyle = (item: CompositionItem): CSSProperties => ({ left: `${item.x}%`, top: `${item.y}%`, width: `${item.width}%`, height: `${item.width}%` })
type Gesture = { pointerId: number; target: HTMLElement; pieceId: string; mode: 'move' | 'resize'; clientX: number; clientY: number; boardWidth: number; boardHeight: number; initial: OutfitComposition }

export function CompositionPreview({ composition, pieces, revision }: { composition: OutfitComposition; pieces: Map<string, Piece>; revision: number }) {
  return <div className={`composition-preview composition-background-${composition.background}`}>
    <div className="composition-preview-board">
      {composition.items.map(item => <div key={item.pieceId} className="composition-preview-item" style={itemStyle(item)}><Photo id={pieces.get(item.pieceId)?.imageId} name={pieces.get(item.pieceId)?.name || 'Peça'} revision={revision} /></div>)}
      {!composition.items.length ? <div className="composition-empty-preview"><Hanger /><span>Precisa de revisão</span></div> : null}
    </div>
  </div>
}

export function OutfitComposer({ value, pieces, revision, onChange, disabled = false }: { value: OutfitComposition; pieces: Piece[]; revision: number; onChange: (value: OutfitComposition) => void; disabled?: boolean }) {
  const [selectedId, setSelectedId] = useState<string>()
  const [historyState, setHistoryState] = useState({ past: 0, future: 0 })
  const [announcement, setAnnouncement] = useState('')
  const board = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | undefined>(undefined)
  const latest = useRef(value)
  latest.current = value
  const history = useRef<{ past: OutfitComposition[]; future: OutfitComposition[] }>({ past: [], future: [] })
  const selectionKey = JSON.stringify(value.items.map(item => item.pieceId).sort())
  const pieceMap = new Map(pieces.map(piece => [piece.id, piece]))
  const selected = value.items.find(item => item.pieceId === selectedId)
  const selectedName = selectedId ? pieceMap.get(selectedId)?.name || 'Peça' : ''

  function updateHistoryState() { setHistoryState({ past: history.current.past.length, future: history.current.future.length }) }
  function apply(next: OutfitComposition) { latest.current = next; onChange(next) }
  function record(previous: OutfitComposition) {
    history.current.past = [...history.current.past.slice(-29), copy(previous)]
    history.current.future = []; updateHistoryState()
  }
  function change(next: OutfitComposition) {
    if (disabled || JSON.stringify(next) === JSON.stringify(latest.current)) return
    record(latest.current); apply(next)
  }
  function finishGesture(cancel = false) {
    const current = gesture.current
    if (!current) return
    gesture.current = undefined
    try { if (current.target.hasPointerCapture(current.pointerId)) current.target.releasePointerCapture(current.pointerId) } catch { /* The browser may have released capture during cancellation. */ }
    if (cancel) { apply(current.initial); setAnnouncement('Movimento cancelado.') }
    else if (JSON.stringify(current.initial) !== JSON.stringify(latest.current)) { record(current.initial); setAnnouncement(current.mode === 'move' ? 'Posição atualizada.' : 'Tamanho atualizado.') }
  }
  useEffect(() => {
    history.current = { past: [], future: [] }; setHistoryState({ past: 0, future: 0 })
    setSelectedId(previous => value.items.some(item => item.pieceId === previous) ? previous : undefined)
    // Changing membership invalidates undo states that could otherwise restore a removed piece.
  }, [selectionKey])
  useEffect(() => () => {
    const current = gesture.current
    try { if (current?.target.hasPointerCapture(current.pointerId)) current.target.releasePointerCapture(current.pointerId) } catch { /* Detached elements can lose capture before cleanup. */ }
  }, [])
  function adjust(patch: Partial<Pick<CompositionItem, 'x' | 'y' | 'width'>>) {
    if (!selected) return
    const width = clamp(patch.width ?? selected.width, MIN_COMPOSITION_WIDTH, MAX_COMPOSITION_WIDTH)
    const next = { ...selected, width, x: clamp(patch.x ?? selected.x, 0, 100 - width), y: clamp(patch.y ?? selected.y, 0, 100 - width) }
    change({ ...value, items: value.items.map(item => item.pieceId === selected.pieceId ? next : item) })
  }
  function start(event: PointerEvent<HTMLElement>, pieceId: string, mode: Gesture['mode']) {
    if (disabled || !event.isPrimary || event.button !== 0 || gesture.current || !board.current) return
    event.preventDefault(); event.stopPropagation()
    const bounds = board.current.getBoundingClientRect()
    setSelectedId(pieceId)
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { pointerId: event.pointerId, target: event.currentTarget, pieceId, mode, clientX: event.clientX, clientY: event.clientY, boardWidth: bounds.width, boardHeight: bounds.height, initial: copy(latest.current) }
  }
  function move(event: PointerEvent<HTMLElement>) {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    event.preventDefault()
    const original = current.initial.items.find(item => item.pieceId === current.pieceId)!
    const dx = (event.clientX - current.clientX) / current.boardWidth * 100
    const dy = (event.clientY - current.clientY) / current.boardHeight * 100
    const item = current.mode === 'move'
      ? { ...original, x: clamp(original.x + dx, 0, 100 - original.width), y: clamp(original.y + dy, 0, 100 - original.width) }
      : { ...original, width: clamp(original.width + (Math.abs(dx) >= Math.abs(dy) ? dx : dy), MIN_COMPOSITION_WIDTH, Math.min(MAX_COMPOSITION_WIDTH, 100 - original.x, 100 - original.y)) }
    apply({ ...current.initial, items: current.initial.items.map(previous => previous.pieceId === item.pieceId ? item : previous) })
  }
  function finishPointer(event: PointerEvent<HTMLElement>, cancel = false) {
    if (gesture.current?.pointerId === event.pointerId) finishGesture(cancel)
  }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, pieceId: string, resize = false) {
    if (event.key === 'Escape' && gesture.current) { event.preventDefault(); event.stopPropagation(); finishGesture(true); return }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault(); event.stopPropagation()
    const item = latest.current.items.find(item => item.pieceId === pieceId)
    if (!item || disabled) return
    setSelectedId(pieceId)
    const step = event.shiftKey ? 5 : 1
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
    const width = resize ? clamp(item.width + direction * step, MIN_COMPOSITION_WIDTH, MAX_COMPOSITION_WIDTH) : item.width
    const next = { ...item, width,
      x: clamp(item.x + (!resize && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') ? direction * step : 0), 0, 100 - width),
      y: clamp(item.y + (!resize && (event.key === 'ArrowUp' || event.key === 'ArrowDown') ? direction * step : 0), 0, 100 - width) }
    change({ ...latest.current, items: latest.current.items.map(previous => previous.pieceId === pieceId ? next : previous) })
  }
  function travel(direction: 'past' | 'future') {
    if (disabled) return
    finishGesture()
    const target = history.current[direction].pop()
    if (!target) return
    history.current[direction === 'past' ? 'future' : 'past'].push(copy(latest.current))
    apply(copy(target)); updateHistoryState(); setAnnouncement(direction === 'past' ? 'Alteração desfeita.' : 'Alteração refeita.')
  }
  function layer(front: boolean) {
    if (!selected) return
    const rest = value.items.filter(item => item.pieceId !== selected.pieceId)
    change({ ...value, items: front ? [...rest, selected] : [selected, ...rest] })
  }
  return <section className="outfit-composer" aria-labelledby="composer-title">
    <div className="composer-heading"><div><p className="eyebrow">A TUA COMBINAÇÃO, À TUA MANEIRA</p><h3 id="composer-title">Monta o teu look</h3><p>Arrasta as peças e ajusta os detalhes.</p></div><span className="composer-count">{value.items.length} peças</span></div>
    <div className="composer-toolbar"><div className="composer-history"><button type="button" disabled={disabled || !historyState.past} onClick={() => travel('past')}>↶ Desfazer</button><button type="button" disabled={disabled || !historyState.future} onClick={() => travel('future')}>↷ Refazer</button></div><button type="button" disabled={disabled || !value.items.length} onClick={() => { change({ ...createComposition(value.items.map(item => item.pieceId)), background: value.background }); setAnnouncement('Composição reorganizada.') }}>Organizar de novo</button></div>
    <div className="composer-workspace"><div className="composer-stage"><div ref={board} className={`composition-board composition-background-${value.background}`} aria-label="Prancha do outfit" onPointerDown={event => { if (event.target === event.currentTarget) setSelectedId(undefined) }}>
      {!value.items.length ? <div className="composer-empty"><Hanger /><strong>O teu look começa com uma peça</strong><span>Seleciona peças do armário para as colocar aqui.</span></div> : null}
      {value.items.map(item => <div className={`composition-item ${selectedId === item.pieceId ? 'is-selected' : ''}`} key={item.pieceId} data-piece-id={item.pieceId} style={itemStyle(item)}>
        <button type="button" className="composition-move" aria-label={`Mover ${pieceMap.get(item.pieceId)?.name || 'peça'}`} aria-pressed={selectedId === item.pieceId} disabled={disabled} onClick={() => setSelectedId(item.pieceId)} onFocus={() => setSelectedId(item.pieceId)} onPointerDown={event => start(event, item.pieceId, 'move')} onPointerMove={move} onPointerUp={event => finishPointer(event)} onPointerCancel={event => finishPointer(event, true)} onLostPointerCapture={event => finishPointer(event, true)} onKeyDown={event => keyboard(event, item.pieceId)}><Photo id={pieceMap.get(item.pieceId)?.imageId} name={pieceMap.get(item.pieceId)?.name || 'Peça'} revision={revision} /></button>
        {selectedId === item.pieceId ? <><span className="composition-item-name" aria-hidden="true">{pieceMap.get(item.pieceId)?.name}</span><button type="button" className="composition-resize" aria-label={`Redimensionar ${pieceMap.get(item.pieceId)?.name || 'peça'}`} disabled={disabled} onPointerDown={event => start(event, item.pieceId, 'resize')} onPointerMove={move} onPointerUp={event => finishPointer(event)} onPointerCancel={event => finishPointer(event, true)} onLostPointerCapture={event => finishPointer(event, true)} onKeyDown={event => keyboard(event, item.pieceId, true)}><span aria-hidden="true">↘</span></button></> : null}
      </div>)}
    </div><p className="composer-instructions">Setas para mover · Shift + setas para passos maiores · Escape cancela um arrasto.</p></div>
    <aside className="composer-inspector" aria-label="Ajustes da composição">
      <fieldset className="composer-backgrounds" disabled={disabled}><legend>Fundo da prancha</legend>{backgrounds.map(background => <label key={background.value} className={`composer-swatch composition-background-${background.value} ${value.background === background.value ? 'is-selected' : ''}`}><input type="radio" name="composition-background" value={background.value} checked={value.background === background.value} onChange={() => change({ ...value, background: background.value })} /><span>{background.label}</span></label>)}</fieldset>
      <label className="composer-piece-selector">Peça a ajustar<select aria-label="Peça a ajustar" value={selected?.pieceId || ''} disabled={disabled || !value.items.length} onChange={event => setSelectedId(event.target.value || undefined)}><option value="">Seleciona uma peça</option>{value.items.map(item => <option value={item.pieceId} key={item.pieceId}>{pieceMap.get(item.pieceId)?.name || 'Peça'}</option>)}</select></label>
      {selected ? <div className="composer-selected-controls"><div className="composer-selected-heading"><strong>{selectedName}</strong><span>Ajustes em percentagem</span></div><label>Tamanho<input aria-label="Tamanho da peça" type="range" min={12} max={65} step={1} value={selected.width} disabled={disabled} onChange={event => adjust({ width: Number(event.target.value) })} /><span>{Math.round(selected.width)}%</span></label><div className="composer-coordinate-fields"><label>Horizontal<input aria-label="Posição horizontal" type="number" min={0} step="any" value={Number(selected.x.toFixed(2))} disabled={disabled} onChange={event => { if (event.target.value !== '' && Number.isFinite(event.target.valueAsNumber)) adjust({ x: event.target.valueAsNumber }) }} /></label><label>Vertical<input aria-label="Posição vertical" type="number" min={0} step="any" value={Number(selected.y.toFixed(2))} disabled={disabled} onChange={event => { if (event.target.value !== '' && Number.isFinite(event.target.valueAsNumber)) adjust({ y: event.target.valueAsNumber }) }} /></label></div><div className="composer-layer-controls"><button type="button" disabled={disabled || value.items.at(-1)?.pieceId === selected.pieceId} onClick={() => layer(true)}>Trazer para a frente</button><button type="button" disabled={disabled || value.items[0]?.pieceId === selected.pieceId} onClick={() => layer(false)}>Enviar para trás</button><button type="button" onClick={() => setSelectedId(undefined)}>Desselecionar</button></div></div> : <p className="composer-select-hint">Toca numa peça para ajustar tamanho, posição e sobreposição.</p>}
      <p className="composer-save-hint">A composição só fica guardada ao escolher <strong>Guardar outfit</strong>.</p>
    </aside></div><p className="sr-only" aria-live="polite">{announcement}</p>
  </section>
}

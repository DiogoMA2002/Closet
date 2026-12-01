import { useState, type FormEvent } from 'react'
import { categories, colors, occasions, seasons, moods, splitTags, type Classification, type Library, type Outfit, type Piece, type Mood, type OutfitComposition } from './model'
import { Choices, Modal, Photo } from './components'
import { optimizeImage } from './images'
import { saveOutfit, savePiece } from './storage'
import { createComposition, syncComposition } from './composition'
import { OutfitComposer } from './OutfitComposer'

export type Editing = { kind: 'piece'; entry?: Piece } | { kind: 'outfit'; entry?: Outfit }
export function Editor({ editing, library, revision, onClose, onSaved }: { editing: Editing; library: Library; revision: number; onClose: () => void; onSaved: (library: Library) => void }) {
  const entry = editing.entry
  const [name, setName] = useState(entry?.name || '')
  const [category, setCategory] = useState(editing.kind === 'piece' ? editing.entry?.category || '' : '')
  const [notes, setNotes] = useState(entry?.notes || '')
  const [labels, setLabels] = useState<Classification>({ colors: entry?.colors || [], seasons: entry?.seasons || [], occasions: entry?.occasions || [], tags: entry?.tags || [], moods: entry?.moods || [] })
  const [tagText, setTagText] = useState(entry?.tags.join(', ') || '')
  const [pieceIds, setPieceIds] = useState(editing.kind === 'outfit' ? editing.entry?.pieceIds || [] : [])
  const [composition, setComposition] = useState<OutfitComposition>(() => syncComposition(editing.kind === 'outfit' ? editing.entry?.composition : undefined, editing.kind === 'outfit' ? editing.entry?.pieceIds || [] : []))
  const [compositionTouched, setCompositionTouched] = useState(editing.kind === 'outfit' && !!editing.entry?.composition)
  const [image, setImage] = useState<Blob>()
  const [remove, setRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const change = (key: keyof Classification, values: string[]) => setLabels(previous => ({ ...previous, [key]: values }))
  function togglePiece(id: string) {
    const next = pieceIds.includes(id) ? pieceIds.filter(pieceId => pieceId !== id) : [...pieceIds, id]
    setPieceIds(next)
    setComposition(previous => compositionTouched ? syncComposition(previous, next) : createComposition(next))
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true)
    try {
      const tags = splitTags(tagText)
      if (tags.length > 100 || tags.some(tag => tag.length > 60)) throw new Error('Usa até 100 etiquetas com 60 caracteres cada.')
      const now = new Date().toISOString()
      const common = { id: entry?.id || crypto.randomUUID(), name, notes, ...labels, tags, createdAt: entry?.createdAt || now, updatedAt: now }
      const result = editing.kind === 'piece'
        ? await savePiece({ ...common, category, imageId: editing.entry?.imageId }, image, remove)
        : await saveOutfit({ ...common, pieceIds, composition: syncComposition(composition, pieceIds), favorite: editing.entry?.favorite || false })
      onSaved(result)
    } catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível guardar. Verifica o espaço disponível no browser.') }
    finally { setBusy(false) }
  }
  return <Modal title={`${entry ? 'Editar' : editing.kind === 'piece' ? 'Adicionar' : 'Criar'} ${editing.kind === 'piece' ? 'peça' : 'outfit'}`} onClose={onClose} busy={busy || processing} className={editing.kind === 'outfit' ? 'outfit-editor-modal' : ''}>
    <form onSubmit={submit}>
      <fieldset disabled={busy || processing} className="editor-fields">
        {editing.kind === 'piece' ? <div className="upload-row"><div className="upload-preview"><Photo id={remove ? undefined : editing.entry?.imageId} blob={image} name="Pré-visualização da peça" revision={revision} /></div><div><label className="button secondary file-button">Escolher fotografia<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = ''
          if (!file) return
          setProcessing(true); setError('')
          try { setImage(await optimizeImage(file)); setRemove(false) } catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível abrir a imagem.') } finally { setProcessing(false) }
        }} /></label><p className="hint">JPG, PNG ou WebP · até 15 MiB<br />As imagens são otimizadas ao guardar.</p>{image || (!remove && editing.entry?.imageId) ? <button type="button" className="text-button danger" onClick={() => { setImage(undefined); setRemove(true) }}>Remover fotografia</button> : null}</div></div> : null}
        <div className="form-row"><label>Nome<input required autoFocus maxLength={150} value={name} onChange={event => setName(event.target.value)} placeholder={editing.kind === 'piece' ? 'Ex.: Camisa de linho' : 'Ex.: Um sábado ao sol'} /></label>{editing.kind === 'piece' ? <label>Categoria<select aria-label="Categoria" required value={category} onChange={event => setCategory(event.target.value)}><option value="">Escolhe uma categoria</option>{categories.map(option => <option key={option}>{option}</option>)}</select></label> : null}</div>
        {editing.kind === 'outfit' ? <section className="piece-picker"><div className="section-heading"><h3>Escolher peças</h3><span>{pieceIds.length} selecionadas</span></div><label className="sr-only" htmlFor="piece-search">Pesquisar peças para outfit</label><input id="piece-search" type="search" placeholder="Procurar no armário…" value={search} onChange={event => setSearch(event.target.value)} /><div className="picker-grid">{library.pieces.filter(piece => piece.name.toLocaleLowerCase('pt').includes(search.toLocaleLowerCase('pt'))).map(piece => <label key={piece.id} className={`picker-card ${pieceIds.includes(piece.id) ? 'selected' : ''}`}><input type="checkbox" aria-label={piece.name} checked={pieceIds.includes(piece.id)} onChange={() => togglePiece(piece.id)} /><Photo id={piece.imageId} name={piece.name} revision={revision} /><span>{piece.name}</span></label>)}</div>{library.pieces.length === 0 ? <p>Adiciona peças ao armário para começar um outfit.</p> : null}</section> : null}
        {editing.kind === 'outfit' ? <OutfitComposer value={composition} pieces={library.pieces.filter(piece => pieceIds.includes(piece.id))} revision={revision} onChange={value => { setComposition(value); setCompositionTouched(true) }} disabled={busy || processing} /> : null}
        {editing.kind === 'piece' ? <Choices label="Cores" options={colors} selected={labels.colors} onChange={values => change('colors', values)} /> : null}
        <Choices label="Estações · sem seleção: todas" options={seasons} selected={labels.seasons} onChange={values => change('seasons', values)} />
        <Choices label="Ocasiões" options={occasions} selected={labels.occasions} onChange={values => change('occasions', values)} />
        <Choices label="Mood / estilo" options={moods} selected={labels.moods || []} onChange={values => setLabels(previous => ({ ...previous, moods: values as Mood[] }))} />
        <label>Etiquetas<input maxLength={6000} value={tagText} onChange={event => setTagText(event.target.value)} placeholder="Ex.: favorito, confortável, vintage" /><span className="hint">Separa as etiquetas por vírgulas.</span></label>
        {library.tags.length ? <div className="chip-list">{library.tags.map(tag => <button type="button" className="tag-suggestion" key={tag} onClick={() => setTagText(previous => [...new Set([...splitTags(previous), tag])].join(', '))}>+ {tag}</button>)}</div> : null}
        <label>Notas<textarea maxLength={5000} rows={3} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Detalhes que queres recordar…" /></label>
      </fieldset>
      {error ? <p className="error" role="alert">{error}</p> : null}
      {processing ? <p role="status">A preparar fotografia…</p> : null}
      <footer className="modal-footer"><button type="button" className="button secondary" disabled={busy || processing} onClick={onClose}>Cancelar</button><button className="button" disabled={busy || processing}>{busy ? 'A guardar…' : editing.kind === 'piece' ? 'Guardar peça' : 'Guardar outfit'}</button></footer>
    </form>
  </Modal>
}

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { defaultFilters, emptyLibrary, filterEntries, readFilters, saveFilters, categories, colors, seasons, occasions, type Filters, type Library, type Piece, type Outfit } from './model'
import { changeTag, deleteOutfit, deletePiece, loadLibrary, saveOutfit } from './storage'
import { exportBackup, prepareImport, restoreBackup } from './backup'
import { Editor, type Editing } from './Editor'
import { Hanger, Modal, Photo } from './components'
import { Suggestions } from './OutfitSuggestions'
import { CompositionPreview } from './OutfitComposer'

function currentTab(): 'pieces' | 'outfits' { return location.hash === '#outfits' ? 'outfits' : 'pieces' }
export default function App() {
  const [library, setLibrary] = useState<Library>(emptyLibrary)
  const [loading, setLoading] = useState(true)
  const [available, setAvailable] = useState(false)
  const [tab, setTab] = useState(currentTab)
  const [filters, setFilters] = useState<Filters>(readFilters)
  const deferredFilters = useDeferredValue(filters)
  const [editing, setEditing] = useState<Editing>()
  const [settings, setSettings] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [tagName, setTagName] = useState('')
  const [storageInfo, setStorageInfo] = useState('')
  const channel = useRef<BroadcastChannel | null>(null)
  const importRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    const reload = () => { void loadLibrary().then(data => { if (active) { setLibrary(data); setRevision(n => n + 1); setAvailable(true) } }).catch(() => { if (active) setError('Não foi possível abrir o armazenamento. Permite dados do site neste browser e recarrega a página.') }).finally(() => { if (active) setLoading(false) }) }
    reload()
    if ('BroadcastChannel' in window) { channel.current = new BroadcastChannel('closet.updates.v1'); channel.current.onmessage = reload }
    const onHash = () => { setTab(currentTab()); setFilters(previous => ({ ...previous, category: '', color: '' })) }
    const onFocus = () => reload()
    window.addEventListener('hashchange', onHash); window.addEventListener('focus', onFocus)
    return () => { active = false; channel.current?.close(); channel.current = null; window.removeEventListener('hashchange', onHash); window.removeEventListener('focus', onFocus) }
  }, [])
  useEffect(() => { saveFilters(filters) }, [filters])
  function saved(data: Library) {
    setLibrary(data); setRevision(value => value + 1); channel.current?.postMessage('updated')
  }
  async function run(action: () => Promise<Library | void>, message: string) {
    setBusy(true); setError(''); setNotice('')
    try { const result = await action(); if (result) saved(result); setNotice(message) }
    catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível concluir. Verifica o espaço disponível e tenta novamente.') }
    finally { setBusy(false) }
  }
  const pieces = useMemo(() => filterEntries(library.pieces, deferredFilters), [library.pieces, deferredFilters])
  const outfits = useMemo(() => filterEntries(library.outfits, { ...deferredFilters, category: '', color: '' }), [library.outfits, deferredFilters])
  const pieceMap = useMemo(() => new Map(library.pieces.map(piece => [piece.id, piece])), [library.pieces])
  const updateFilter = (key: keyof Filters, value: string) => setFilters(previous => ({ ...previous, [key]: value }))
  async function removePiece(piece: Piece) {
    const count = library.outfits.filter(outfit => outfit.pieceIds.includes(piece.id)).length
    if (confirm(`Apagar “${piece.name}”?${count ? ` Será removida de ${count} outfit(s), que serão preservados.` : ''}`)) await run(() => deletePiece(piece.id), 'Peça apagada.')
  }
  async function removeOutfit(outfit: Outfit) {
    if (confirm(`Apagar o outfit “${outfit.name}”? As peças permanecem no armário.`)) await run(() => deleteOutfit(outfit.id), 'Outfit apagado.')
  }
  const filterSelect = (key: keyof Filters, label: string, options: readonly string[]) => <label className="filter-label">{label}<select aria-label={label} value={filters[key]} onChange={event => updateFilter(key, event.target.value)}><option value="">Todas</option>{options.map(option => <option key={option}>{option}</option>)}</select></label>
  const total = tab === 'pieces' ? library.pieces.length : library.outfits.length
  const shown = tab === 'pieces' ? pieces.length : outfits.length
  return <div className="app-shell">
    <aside className="sidebar"><a href="#pieces" className="brand" aria-label="Closet, o meu armário"><span className="brand-mark"><Hanger /></span>closet<span className="brand-period">.</span></a><p className="sidebar-caption">MENOS PROCURA.<br />MAIS COMBINAÇÕES.</p>
      <nav aria-label="Navegação principal"><a className={tab === 'pieces' ? 'active' : ''} href="#pieces"><Hanger />O meu armário<span>{library.pieces.length}</span></a><a className={tab === 'outfits' ? 'active' : ''} href="#outfits"><span className="nav-symbol" aria-hidden="true">▦</span>Outfits<span>{library.outfits.length}</span></a></nav>
      <div className="sidebar-bottom"><div className="local-note"><span className="local-dot" /><strong>O teu espaço pessoal</strong><p>Guardado neste browser.<br />Sem contas, só tu e o teu estilo.</p></div><button className="settings-button" onClick={() => { setSettings(true); setStorageInfo(''); void navigator.storage?.estimate().then(estimate => setStorageInfo(`${((estimate.usage || 0) / 1024 / 1024).toFixed(1)} MiB utilizados nesta origem${estimate.quota ? ` · quota estimada ${(estimate.quota / 1024 / 1024).toFixed(0)} MiB` : ''}`)).catch(() => {}) }}>Dados e etiquetas <span aria-hidden="true">⚙</span></button></div>
    </aside>
    <main className="main-content"><div className="top-line"><span>UM POUCO MAIS DE TI, TODOS OS DIAS</span><button type="button" className="local-badge" aria-label="Dados e etiquetas" onClick={() => setSettings(true)}>Armazenamento local</button></div>
      <header className="page-header"><div><p className="eyebrow">A TUA COLEÇÃO PESSOAL</p><h1>{tab === 'pieces' ? 'O meu armário' : 'Os meus outfits'}<span>.</span></h1><p className="subtitle">{tab === 'pieces' ? 'Tudo o que vestes. Todas as possibilidades.' : 'Peças que já adoras. Combinações para repetir.'}</p></div><div className="header-actions"><button className="button secondary" disabled={loading || busy || !available} onClick={() => setSuggestionsOpen(true)}>Sugerir outfits</button><button className="button" disabled={loading || busy || !available} onClick={() => { setError(''); setEditing({ kind: tab === 'pieces' ? 'piece' : 'outfit' }) }}><span aria-hidden="true">＋</span>{tab === 'pieces' ? 'Adicionar peça' : 'Criar outfit'}</button></div></header>
      <section className="collection-bar" aria-label="Resumo da coleção"><div><strong>{total.toString().padStart(2, '0')}</strong><span>{tab === 'pieces' ? 'peças no teu armário' : 'outfits guardados'}</span></div><p>{tab === 'pieces' ? 'O teu próximo look começa aqui.' : 'Um look para cada versão de ti.'}</p></section>
      {error ? <div className="error" role="alert">{error}<button className="text-button" onClick={() => setError('')}>Fechar aviso</button></div> : null}
      {notice ? <p className="notice" role="status">{notice}</p> : null}
      <section className="toolbar" aria-label="Pesquisar e filtrar"><label className="search"><span aria-hidden="true">⌕</span><span className="sr-only">Pesquisar {tab === 'pieces' ? 'peças' : 'outfits'}</span><input type="search" placeholder={tab === 'pieces' ? 'Encontra aquela peça…' : 'Procura um outfit…'} value={filters.query} onChange={event => updateFilter('query', event.target.value)} /></label><label className="sort-label"><span className="sr-only">Ordenar</span><select aria-label="Ordenar" value={filters.sort} onChange={event => updateFilter('sort', event.target.value)}><option value="recent">Mais recentes</option><option value="name">Nome: A–Z</option></select></label></section>
      <section className="filters" aria-label="Filtros da coleção">{tab === 'pieces' ? <>{filterSelect('category', 'Categoria', categories)}{filterSelect('color', 'Cor', colors)}</> : null}{filterSelect('season', 'Estação', seasons)}{filterSelect('occasion', 'Ocasião', occasions)}{filterSelect('tag', 'Etiqueta', library.tags)}<button type="button" className="text-button clear-filters" onClick={() => setFilters({ ...defaultFilters })}>Limpar filtros</button></section>
      <div className="results-line"><span>{shown} {tab === 'pieces' ? 'peças' : 'outfits'}{shown !== total ? ` de ${total}` : ''}</span><span>Feito de escolhas tuas</span></div>
      {loading ? <section className="empty-state" role="status"><Hanger /><h2>A abrir o teu armário…</h2></section> : !available ? <section className="empty-state"><h2>O armazenamento não está disponível</h2><p>Permite dados do site nas definições do browser e recarrega.</p><button className="button secondary" onClick={() => location.reload()}>Tentar novamente</button></section> : shown === 0 ? <section className="empty-state"><div className="empty-icon"><Hanger /></div><p className="eyebrow">ESPAÇO PARA O TEU ESTILO</p><h2>{total ? 'Ainda não encontrámos essa combinação.' : tab === 'pieces' ? 'Um armário cheio de possibilidades.' : 'As melhores peças ficam ainda melhor juntas.'}</h2><p>{total ? 'Experimenta outra pesquisa ou limpa os filtros.' : tab === 'pieces' ? 'Adiciona a primeira peça. O resto do teu estilo vem a seguir.' : 'Escolhe peças do teu armário e guarda o teu primeiro outfit.'}</p><button className="button secondary" disabled={busy} onClick={() => total ? setFilters({ ...defaultFilters }) : setEditing({ kind: tab === 'pieces' ? 'piece' : 'outfit' })}>{total ? 'Limpar filtros' : tab === 'pieces' ? 'Adicionar a primeira peça' : 'Montar um outfit'}</button></section> : <section className="card-grid" aria-label={tab === 'pieces' ? 'Peças do armário' : 'Outfits guardados'}>{tab === 'pieces' ? pieces.map(piece => <article className="piece-card" key={piece.id}><button className="card-photo" aria-label={`Ver ${piece.name}`} onClick={() => setEditing({ kind: 'piece', entry: piece })}><Photo id={piece.imageId} name={piece.name} revision={revision} /><span className="photo-category">{piece.category}</span></button><div className="card-body"><p className="card-kicker">{piece.seasons.join(' · ') || 'Todas as estações'}</p><h2>{piece.name}</h2><p className="card-description">{piece.colors.join(' · ') || 'Cor livre'}{piece.occasions.length ? ` / ${piece.occasions.join(', ')}` : ''}</p>{piece.tags.length ? <div className="tags">{piece.tags.map(tag => <span key={tag}>{tag}</span>)}</div> : null}{piece.notes ? <p className="card-notes">{piece.notes}</p> : null}<div className="card-actions"><button disabled={busy} onClick={() => setEditing({ kind: 'piece', entry: piece })}>Editar peça</button><button disabled={busy} aria-label={`Apagar ${piece.name}`} onClick={() => void removePiece(piece)}>Apagar</button></div></div></article>) : outfits.map(outfit => <article className="piece-card" key={outfit.id}><button className={outfit.composition ? 'outfit-preview-button' : 'outfit-collage'} aria-label={`Ver ${outfit.name}`} onClick={() => setEditing({ kind: 'outfit', entry: outfit })}>{outfit.composition ? <CompositionPreview composition={outfit.composition} pieces={pieceMap} revision={revision} /> : <>{outfit.pieceIds.slice(0, 4).map(id => <Photo key={id} id={pieceMap.get(id)?.imageId} name={pieceMap.get(id)?.name || 'Peça'} revision={revision} />)}{!outfit.pieceIds.length ? <div className="outfit-empty"><Hanger /><span>Precisa de revisão</span></div> : null}</>}</button><div className="card-body"><p className="card-kicker">{outfit.pieceIds.length} peças · {outfit.seasons.join(', ') || 'Todas as estações'}</p><h2>{outfit.name}</h2><p className="card-description">{outfit.pieceIds.map(id => pieceMap.get(id)?.name).join(' + ') || 'Adiciona novas peças a este outfit.'}</p><div className="tags">{[...outfit.occasions, ...outfit.tags].map(tag => <span key={tag}>{tag}</span>)}</div>{outfit.notes ? <p className="card-notes">{outfit.notes}</p> : null}<div className="card-actions"><button disabled={busy || !outfit.pieceIds.length} aria-label={`Favoritar outfit ${outfit.name}`} aria-pressed={!!outfit.favorite} onClick={() => void run(() => saveOutfit({ ...outfit, favorite: !outfit.favorite, updatedAt: new Date().toISOString() }), outfit.favorite ? 'Favorito removido.' : 'Outfit marcado como favorito.')}>{outfit.favorite ? '★ Favorito' : '☆ Favoritar'}</button><button disabled={busy} onClick={() => setEditing({ kind: 'outfit', entry: outfit })}>Editar outfit</button><button disabled={busy} aria-label={`Apagar ${outfit.name}`} onClick={() => void removeOutfit(outfit)}>Apagar</button></div></div></article>)}</section>}
      <footer className="page-footer"><span>closet. <span>Um lugar para o teu estilo.</span></span><button className="text-button" onClick={() => setSettings(true)}>Fazer uma cópia de segurança</button></footer>
    </main>
    {editing ? <Editor key={`${editing.kind}-${editing.entry?.id || 'new'}`} editing={editing} library={library} revision={revision} onClose={() => setEditing(undefined)} onSaved={data => { saved(data); setEditing(undefined); setNotice('Guardado no teu armário.'); setError('') }} /> : null}
    {suggestionsOpen ? <Suggestions library={library} revision={revision} onClose={() => setSuggestionsOpen(false)} onSaved={saved} onEdit={outfit => { setSuggestionsOpen(false); setEditing({ kind: 'outfit', entry: outfit }) }} /> : null}
    {settings ? <Modal title="Dados e etiquetas" onClose={() => setSettings(false)} busy={busy}><div className="settings-content"><section><h3>O armário fica neste browser</h3><p>Outros visitantes não veem as tuas peças. Quem usar este perfil de browser poderá vê-las. Não existe conta nem sincronização automática entre dispositivos.</p><p>Limpar dados do site pode apagar o armário. Guarda um backup para o recuperares ou transferires para outro browser.</p>{storageInfo ? <p className="hint">{storageInfo}</p> : null}<div className="settings-actions"><button className="button" disabled={busy || !available} onClick={() => void run(async () => {
      const blob = await exportBackup(), url = URL.createObjectURL(blob), anchor = document.createElement('a')
      anchor.href = url; anchor.download = `closet-backup-${new Date().toISOString().slice(0, 10)}.json`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 10000)
    }, 'Backup preparado para descarregar.')}>Exportar backup</button><button className="button secondary" disabled={busy || !available} onClick={() => importRef.current?.click()}>Importar backup</button><input ref={importRef} className="sr-only" type="file" accept="application/json,.json" aria-label="Ficheiro de backup" onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (file) void run(async () => {
        const prepared = await prepareImport(file)
        if (!confirm(`Substituir todo o armário por ${prepared.library.pieces.length} peças e ${prepared.library.outfits.length} outfits do backup? Exporta primeiro o armário atual se o quiseres manter.`)) return
        setFilters({ ...defaultFilters }); return restoreBackup(prepared)
      }, 'Leitura do backup concluída.')
    }} /></div><p className="hint">Backup JSON completo, com fotografias · até 100 MiB</p><button className="text-button" disabled={busy} onClick={() => void run(async () => {
      const granted = await navigator.storage?.persist?.()
      setStorageInfo(granted ? 'Armazenamento persistente autorizado. Mantém os teus backups.' : 'O browser não autorizou armazenamento persistente. Continua a guardar backups.')
    }, 'Pedido de armazenamento concluído.')}>Pedir ao browser para conservar os dados</button></section><section><h3>As tuas etiquetas</h3><form className="tag-form" onSubmit={event => { event.preventDefault(); if (tagName.trim()) void run(async () => { const data = await changeTag('', tagName); setTagName(''); return data }, 'Etiqueta criada.') }}><label className="sr-only" htmlFor="new-tag">Nova etiqueta</label><input id="new-tag" placeholder="Nova etiqueta" maxLength={60} value={tagName} onChange={event => setTagName(event.target.value)} /><button className="button secondary" disabled={busy || !available}>Adicionar</button></form><div className="tag-manager">{library.tags.map(tag => <div key={tag}><span>{tag}</span><button className="text-button" disabled={busy} onClick={() => {
      const renamed = prompt('Novo nome da etiqueta:', tag)
      if (renamed?.trim()) void run(() => changeTag(tag, renamed), 'Etiqueta atualizada.')
    }}>Renomear</button><button className="text-button danger" disabled={busy} onClick={() => { if (confirm(`Remover a etiqueta “${tag}” de todas as peças e outfits?`)) void run(() => changeTag(tag, ''), 'Etiqueta removida.') }}>Remover</button></div>)}{!library.tags.length ? <p className="hint">As etiquetas que adicionares às peças também aparecem aqui.</p> : null}</div></section>{busy ? <p role="status">A processar…</p> : null}{error ? <p className="error" role="alert">{error}</p> : null}{notice ? <p className="notice" role="status">{notice}</p> : null}</div></Modal> : null}
  </div>
}

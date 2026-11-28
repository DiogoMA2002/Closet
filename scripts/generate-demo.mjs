// Synthetic clothing illustrations and a portable demo backup. No external assets or personal data.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const width = 360, height = 440
const rgb = hex => hex.match(/[a-f\d]{2}/gi).map(part => parseInt(part, 16))
function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const name = Buffer.from(type), length = Buffer.alloc(4), crc = Buffer.alloc(4)
  length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, crc])
}
function illustration(kind, color) {
  const pixels = Buffer.alloc(width * height * 3)
  const background = rgb('eef0e9')
  for (let i = 0; i < pixels.length; i++) pixels[i] = background[i % 3]
  function polygon(points, shade) {
    const fill = rgb(shade)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let inside = false
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j]
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
      }
      if (inside) for (let channel = 0; channel < 3; channel++) pixels[(y * width + x) * 3 + channel] = fill[channel]
    }
  }
  const rect = (x, y, w, h, shade) => polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]], shade)
  const shirt = [[137,103],[98,117],[57,190],[100,211],[121,175],[119,335],[241,335],[239,175],[260,211],[303,190],[262,117],[223,103],[205,126],[155,126]]
  const sweater = [[137,103],[99,120],[48,300],[90,315],[119,203],[119,335],[241,335],[241,203],[270,315],[312,300],[261,120],[223,103],[207,123],[153,123]]
  if (kind === 'tee' || kind === 'shirt' || kind === 'blazer' || kind === 'sweater') {
    const shape = kind === 'tee' || kind === 'shirt' ? shirt : sweater
    polygon(shape.map(([x,y]) => [x+6,y+8]), 'dce1d5')
    polygon(shape, color)
    if (kind === 'shirt' || kind === 'blazer') {
      polygon([[137,103],[158,126],[180,151],[161,180],[137,127]], 'd8d6cc')
      polygon([[223,103],[202,126],[180,151],[199,180],[223,127]], 'd8d6cc')
      rect(179,151,2,182,'c8c7bc')
      for (let y=180;y<325;y+=30) rect(184,y,4,4,'8e9085')
    } else { rect(147,119,66,8,kind === 'tee' ? 'dadbd4' : '6d7a5a'); rect(125,326,110,6,kind === 'tee' ? 'dadbd4' : '6d7a5a') }
  } else if (kind === 'trousers') {
    const shape = [[111,94],[249,94],[253,196],[233,363],[189,363],[180,214],[171,363],[127,363],[107,196]]
    polygon(shape.map(([x,y])=>[x+6,y+7]),'dce1d5'); polygon(shape,color)
    rect(112,101,136,9,'737c7a'); rect(177,110,2,75,'8e9995')
    polygon([[117,121],[140,121],[117,150]],'8e9995'); polygon([[243,121],[220,121],[243,150]],'8e9995')
  } else if (kind === 'skirt') {
    polygon([[136,116],[224,116],[270,341],[90,341]],color); rect(136,116,88,14,'676a69')
    for(let x=120;x<250;x+=25) polygon([[177+(x-177)*.45,135],[x,331],[x+2,331]],'64696a')
  } else if (kind === 'dress') {
    polygon([[142,91],[158,91],[162,133],[198,133],[202,91],[218,91],[227,184],[211,214],[276,357],[84,357],[149,214],[133,184]],color)
    rect(149,209,62,8,'938372')
  } else if (kind === 'shoes') {
    for (const shift of [-8,115]) {
      polygon([[65+shift,195],[87+shift,167],[117+shift,177],[130+shift,236],[158+shift,255],[159+shift,276],[60+shift,276],[54+shift,258]],color)
      rect(57+shift,270,103,10,'c4c9be')
      for(let y=206;y<248;y+=10) rect(90+shift,y,30,3,'a5ad9c')
    }
  } else if (kind === 'bag') {
    polygon([[131,167],[137,114],[223,114],[229,167],[214,167],[208,131],[152,131],[146,167]],'7c5b43')
    polygon([[105,160],[255,160],[269,318],[91,318]],color)
    rect(171,197,18,22,'c5a267'); rect(177,202,6,12,'896b43')
  }
  const raw = Buffer.alloc((width*3+1)*height)
  for(let y=0;y<height;y++) pixels.copy(raw,y*(width*3+1)+1,y*width*3,(y+1)*width*3)
  const header=Buffer.alloc(13); header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]).toString('base64')
}
const rows = [
  ['tshirt','T-shirt branca','Tops','tee','f9faf7',['Branco'],['Primavera','Verão'],['Dia a dia'],['básico']],
  ['shirt','Camisa azul','Tops','shirt','8faab7',['Azul'],['Primavera','Verão'],['Trabalho','Dia a dia'],['linho']],
  ['knit','Camisola verde','Camisolas','sweater','84916d',['Verde'],['Outono','Inverno'],['Dia a dia'],['confortável']],
  ['blazer','Blazer bege','Casacos','blazer','baa98c',['Bege'],['Primavera','Outono'],['Trabalho'],['clássico']],
  ['jeans','Jeans azuis','Calças','trousers','648499',['Azul'],[],['Dia a dia','Viagem'],['básico']],
  ['trousers','Calças creme','Calças','trousers','d7cfb9',['Bege'],['Primavera','Verão'],['Trabalho'],['linho']],
  ['skirt','Saia preta','Saias','skirt','424849',['Preto'],['Outono','Inverno'],['Trabalho','Festa'],['clássico']],
  ['dress','Vestido terracota','Vestidos','dress','b47761',['Castanho','Laranja'],['Primavera','Verão'],['Festa','Viagem'],['favorito']],
  ['sneakers','Sapatilhas brancas','Calçado','shoes','fafbf7',['Branco'],[],['Dia a dia','Viagem'],['confortável']],
  ['bag','Mala castanha','Acessórios','bag','a07c5c',['Castanho'],[],['Dia a dia','Trabalho','Festa'],['favorito']],
]
const createdAt = '2026-11-28T12:00:00.000Z'
const pieces=rows.map(([key,name,category,kind,shade,colors,seasons,occasions,tags])=>({id:`demo-${key}`,name,category,colors,seasons,occasions,tags,notes:'Peça fictícia para experimentar o Closet. Imagem ilustrativa.',imageId:`demo-image-${key}`,createdAt,updatedAt:createdAt}))
const styles = { tshirt:['Descontraído','Confortável'], shirt:['Elegante','Descontraído'], knit:['Confortável'], blazer:['Elegante'], jeans:['Descontraído'], trousers:['Elegante','Confortável'], skirt:['Elegante'], dress:['Criativo','Descontraído'], sneakers:['Confortável','Descontraído'], bag:['Elegante','Descontraído'] }
pieces.forEach(piece => { piece.moods = styles[piece.id.replace('demo-', '')] })
const makeOutfit=(key,name,keys,seasons,occasions,tags,notes)=>({id:`demo-outfit-${key}`,name,pieceIds:keys.map(key=>`demo-${key}`),colors:[],seasons,occasions,tags,notes,createdAt,updatedAt:createdAt})
const outfits=[
  makeOutfit('weekend','Fim de semana descontraído',['tshirt','jeans','sneakers','bag'],['Primavera','Verão'],['Dia a dia'],['confortável'],'Uma base simples para passear pela cidade.'),
  makeOutfit('work','Um dia no escritório',['shirt','trousers','blazer','bag'],['Primavera','Outono'],['Trabalho'],['clássico'],'Camadas neutras com um toque de azul.'),
  makeOutfit('sunset','Fim de tarde ao sol',['dress','sneakers','bag'],['Verão'],['Festa','Viagem'],['favorito'],'Vestido leve com acessórios para um jantar informal.'),
]
outfits[0].moods = ['Descontraído', 'Confortável']
outfits[1].moods = ['Elegante']
outfits[2].moods = ['Criativo']
const images=Object.fromEntries(rows.map(([key,,,kind,shade])=>[`demo-image-${key}`,{type:'image/png',data:illustration(kind,shade)}]))
const tags=[...new Set(pieces.flatMap(piece=>piece.tags))]
const destination=fileURLToPath(new URL('../examples/closet-demo.json',import.meta.url))
mkdirSync(fileURLToPath(new URL('../examples/',import.meta.url)),{recursive:true})
writeFileSync(destination,JSON.stringify({app:'closet',version:1,exportedAt:createdAt,library:{pieces,outfits,tags},images},null,2))
console.log(`Criado ${destination}: ${pieces.length} peças, ${outfits.length} outfits e ${Object.keys(images).length} imagens.`)

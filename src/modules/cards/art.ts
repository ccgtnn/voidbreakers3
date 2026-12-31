import type { ArtId } from '../../shared/contracts/cards.ts'

// Static URL literals let Vite emit separate, cacheable assets; no eager image downloads.
const urls: Readonly<Record<ArtId,string>>=Object.freeze({
  'vb2-002': new URL('./art/vb2-002.webp',import.meta.url).href,
  'vb2-004': new URL('./art/vb2-004.webp',import.meta.url).href,
  'vb2-006': new URL('./art/vb2-006.webp',import.meta.url).href,
  'vb2-013': new URL('./art/vb2-013.webp',import.meta.url).href,
  'vb2-015': new URL('./art/vb2-015.webp',import.meta.url).href,
  'vb2-067': new URL('./art/vb2-067.webp',import.meta.url).href,
  'vb2-068': new URL('./art/vb2-068.webp',import.meta.url).href,
  'vb2-069': new URL('./art/vb2-069.webp',import.meta.url).href,
  'vb2-071': new URL('./art/vb2-071.webp',import.meta.url).href,
  'vb2-075': new URL('./art/vb2-075.webp',import.meta.url).href,
  'vb2-076': new URL('./art/vb2-076.webp',import.meta.url).href,
  'vb2-077': new URL('./art/vb2-077.webp',import.meta.url).href,
  'vb2-085': new URL('./art/vb2-085.webp',import.meta.url).href,
  'vb2-087': new URL('./art/vb2-087.webp',import.meta.url).href,
  '06': new URL('./art/06.webp',import.meta.url).href,
})
export function cardArtUrl(id:ArtId):string|undefined { return Object.hasOwn(urls,id)?urls[id]:undefined }

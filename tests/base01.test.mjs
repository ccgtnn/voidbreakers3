import test from 'node:test'
import assert from 'node:assert/strict'
import {positions} from './fixtures/base01/scene.mjs'

test('Base 01: Sun vs College plays six lines across three positions',async()=>{
 assert.equal(positions.length,3)
 for(const {lines} of positions)assert.equal(lines.length,2)
 await import('./fixtures/base01/check.mjs')
})
